import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { AuthService } from '../../auth/service/auth-service';
import { ApiError } from '../../model/error/api-error';
import { passwordsMatchValidator } from '../../validator/password-match';
import { PASSWORD_HINT, PASSWORD_PATTERN_MESSAGE, PASSWORD_VALIDATORS } from '../../validator/password-rules';
import { applyServerErrors, controlErrorMessage, formChanges } from '../../util/form-errors';

import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { PasswordModule } from 'primeng/password';
import { FloatLabelModule } from 'primeng/floatlabel';
import { MessageModule } from 'primeng/message';

type ResetStatus =
  | 'form'      // esperando la contraseña nueva
  | 'done'      // 204
  | 'used'      // 409
  | 'expired'   // 410
  | 'invalid';  // 404, o la página se abrió sin token

const FIELDS = ['password', 'repassword'] as const;

// Campos del back → campos del formulario.
const SERVER_FIELD_ALIASES: Record<string, string> = {
  newPassword: 'password',
  confirmPassword: 'repassword',
  passwordsMatch: 'repassword',
};

@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, RouterLink, CardModule, ButtonModule, PasswordModule, FloatLabelModule, MessageModule],
  templateUrl: './reset-password.html',
  styleUrl: './reset-password.css',
})
export class ResetPassword implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly formBuilder = inject(FormBuilder);

  protected readonly passwordHint = PASSWORD_HINT;
  protected readonly status = signal<ResetStatus>('form');
  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.formBuilder.nonNullable.group(
    {
      password: ['', PASSWORD_VALIDATORS],
      repassword: [''],
    },
    { validators: [passwordsMatchValidator] },
  );

  private readonly formChanged = toSignal(formChanges(this.form, FIELDS));

  protected readonly errors = computed(() => {
    this.formChanged();
    return {
      password: controlErrorMessage(this.form.controls.password, PASSWORD_PATTERN_MESSAGE),
      repassword: controlErrorMessage(this.form.controls.repassword),
    };
  });

  private token: string | null = null;

  ngOnInit(): void {
    this.token = this.route.snapshot.queryParamMap.get('token');

    if (!this.token) {
      this.status.set('invalid');
      return;
    }

    // Saca el token de la URL para que no quede en el historial.
    void this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }

  submit(): void {
    if (!this.token) return;

    if (this.form.invalid || this.isLoading()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const { password, repassword } = this.form.getRawValue();

    this.authService.resetPassword({ token: this.token, newPassword: password, confirmPassword: repassword })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: () => this.status.set('done'),
        error: (err: HttpErrorResponse) => this.handleError(err),
      });
  }

  private handleError(err: HttpErrorResponse): void {
    switch (err.status) {
      case 409: this.status.set('used'); return;
      case 410: this.status.set('expired'); return;
      case 404: this.status.set('invalid'); return;
      case 400:
        // Errores de la contraseña: debajo de su campo. Si no encontró campo (por ejemplo, el token), el link no sirve.
        if (!applyServerErrors(this.form, err.error as ApiError | null, SERVER_FIELD_ALIASES)) {
          this.status.set('invalid');
        }
        return;
      case 0:
        this.errorMessage.set('No se pudo conectar con el servidor. Intentá de nuevo en unos minutos.');
        return;
      default:
        this.errorMessage.set('Ocurrió un error inesperado. Intentá de nuevo.');
    }
  }
}