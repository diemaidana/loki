import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../auth/service/auth-service';
import { ApiError } from '../../model/error/api-error';

import { CardModule } from 'primeng/card';
import { DividerModule } from 'primeng/divider';
import { FloatLabelModule } from 'primeng/floatlabel';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { Dialog } from 'primeng/dialog';

@Component({
  selector: 'app-sign-in',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    CardModule,
    DividerModule,
    FloatLabelModule,
    InputTextModule,
    PasswordModule,
    ButtonModule,
    MessageModule,
    Dialog,
  ],
  templateUrl: './sign-in.html',
  styleUrl: './sign-in.css',
})
export class SignIn {
  private readonly auth = inject(AuthService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly errorVisible = signal(false);
  protected readonly needsVerification = signal(false);

  readonly formSignIn = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  get email() {
    return this.formSignIn.controls.email;
  }

  get password() {
    return this.formSignIn.controls.password;
  }

  handleSubmit(): void {
    if (this.formSignIn.invalid || this.isLoading()) {
      this.formSignIn.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorVisible.set(false);
    this.needsVerification.set(false);

    const { email, password } = this.formSignIn.getRawValue();

    // La contraseña se manda tal cual: los espacios pueden ser parte de ella.
    this.auth.login(email.trim(), password)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl(this.safeReturnUrl()),
        error: (err: HttpErrorResponse) => {
          this.errorMessage.set(this.errorMessageFor(err));
          this.needsVerification.set(err.status === 403);
          this.errorVisible.set(true);
        },
      });
  }

  // Traduce la respuesta del back a un mensaje para el usuario.
  private errorMessageFor(err: HttpErrorResponse): string {
    const apiError = err.error as ApiError | null;

    switch (err.status) {
      case 0:
        return 'No se pudo conectar con el servidor. Intentá de nuevo en unos minutos.';
      case 400:
        return 'Revisá el email y la contraseña.';
      case 401:
        return 'Email o contraseña incorrectos.';
      case 403:
        return 'Tenés que verificar tu email antes de iniciar sesión.';
      case 423:
        // El back informa cuánto dura el bloqueo.
        return apiError?.detail ?? 'Tu cuenta está bloqueada temporalmente.';
      default:
        return 'Ocurrió un error inesperado. Intentá de nuevo.';
    }
  }

  // Solo se aceptan rutas internas, para evitar que un link armado
  // (/sign-in?returnUrl=https://sitio-falso.com) te saque de la app después del login.
  private safeReturnUrl(): string {
    const url = this.route.snapshot.queryParamMap.get('returnUrl');
    return url && url.startsWith('/') && !url.startsWith('//') ? url : '/';
  }
}