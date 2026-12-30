import { Component, inject, OnInit, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { AuthService } from '../../auth/service/auth-service';

import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { FloatLabelModule } from 'primeng/floatlabel';
import { MessageModule } from 'primeng/message';
import { ProgressSpinner } from 'primeng/progressspinner';

type VerifyStatus =
  | 'verifying'      // esperando la respuesta del back
  | 'verified'       // 204
  | 'already-used'   // 409
  | 'expired'        // 410
  | 'invalid'        // 404 / 400, o la página se abrió sin token
  | 'network-error'; // 0

@Component({
  selector: 'app-verify-email',
  imports: [
    ReactiveFormsModule, RouterLink,
    CardModule, ButtonModule, InputText, FloatLabelModule, MessageModule, ProgressSpinner,
  ],
  templateUrl: './verify-email.html',
  styleUrl: './verify-email.css',
})
export class VerifyEmail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly formBuilder = inject(FormBuilder);

  protected readonly status = signal<VerifyStatus>('verifying');
  protected readonly hasToken = signal(false);

  // Reenvío del email de verificación.
  protected readonly isResending = signal(false);
  protected readonly resent = signal(false);
  protected readonly resendError = signal<string | null>(null);
  protected readonly resendForm = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  private token: string | null = null;

  ngOnInit(): void {
    this.token = this.route.snapshot.queryParamMap.get('token');
    this.hasToken.set(!!this.token);

    if (!this.token) {
      // Sin token (por ejemplo, viene del sign-in con un 403): directo al reenvío.
      this.status.set('invalid');
      return;
    }

    // Saca el token de la URL para que no quede en el historial.
    void this.router.navigate([], { queryParams: {}, replaceUrl: true });
    this.verify();
  }

  // También se usa desde el botón "Reintentar" cuando el back no respondió.
  protected verify(): void {
    if (!this.token) return;

    this.status.set('verifying');
    this.authService.verifyEmail(this.token).subscribe({
      next: () => this.status.set('verified'),
      error: (err: HttpErrorResponse) => this.status.set(this.statusFor(err)),
    });
  }

  protected resend(): void {
    if (this.resendForm.invalid || this.isResending()) {
      this.resendForm.markAllAsTouched();
      return;
    }

    this.isResending.set(true);
    this.resendError.set(null);

    this.authService.resendVerification(this.resendForm.getRawValue().email.trim())
      .pipe(finalize(() => this.isResending.set(false)))
      .subscribe({
        next: () => this.resent.set(true),
        error: (err: HttpErrorResponse) => this.resendError.set(
          err.status === 0
            ? 'No se pudo conectar con el servidor. Intentá de nuevo en unos minutos.'
            : 'No pudimos enviar el email. Intentá de nuevo.',
        ),
      });
  }

  private statusFor(err: HttpErrorResponse): VerifyStatus {
    switch (err.status) {
      case 409: return 'already-used';
      case 410: return 'expired';
      case 0:   return 'network-error';
      default:  return 'invalid';
    }
  }
}