import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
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

const FIELDS = ['currentPassword', 'password', 'repassword'] as const;

const SERVER_FIELD_ALIASES: Record<string, string> = {
  newPassword: 'password',
  confirmPassword: 'repassword',
  passwordsMatch: 'repassword',
  newPasswordDifferent: 'password',
};

@Component({
  selector: 'app-change-password',
  imports: [ReactiveFormsModule, RouterLink, CardModule, ButtonModule, PasswordModule, FloatLabelModule, MessageModule],
  templateUrl: './change-password.html',
  styleUrl: './change-password.css',
})
export class ChangePassword {
  private readonly authService = inject(AuthService);
  private readonly formBuilder = inject(FormBuilder);

  protected readonly passwordHint = PASSWORD_HINT;
  protected readonly isLoading = signal(false);
  protected readonly done = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.formBuilder.nonNullable.group(
    {
      currentPassword: ['', [Validators.required]],
      password: ['', PASSWORD_VALIDATORS],
      repassword: [''],
    },
    { validators: [passwordsMatchValidator] },
  );

  private readonly formChanged = toSignal(formChanges(this.form, FIELDS));

  protected readonly errors = computed(() => {
    this.formChanged();
    return {
      currentPassword: controlErrorMessage(this.form.controls.currentPassword),
      password: controlErrorMessage(this.form.controls.password, PASSWORD_PATTERN_MESSAGE),
      repassword: controlErrorMessage(this.form.controls.repassword),
    };
  });

  submit(): void {
    if (this.form.invalid || this.isLoading()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const { currentPassword, password, repassword } = this.form.getRawValue();

    // changePassword ya limpia la sesión en el tap: el back invalida todos los tokens.
    this.authService.changePassword({ currentPassword, newPassword: password, confirmPassword: repassword })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: () => this.done.set(true),
        error: (err: HttpErrorResponse) => this.handleError(err),
      });
  }

  private handleError(err: HttpErrorResponse): void {
    const apiError = err.error as ApiError | null;

    if (err.status === 400 && applyServerErrors(this.form, apiError, SERVER_FIELD_ALIASES)) {
      return;
    }

    // 401 lo maneja el interceptor (sesión vencida → sign-in).
    if (err.status === 401) return;

    this.errorMessage.set(
      err.status === 429 ? (apiError?.detail ?? 'Hiciste demasiados intentos. Probá más tarde.')
      : err.status === 0 ? 'No se pudo conectar con el servidor. Intentá de nuevo en unos minutos.'
      : 'Ocurrió un error inesperado. Intentá de nuevo.',
    );
  }
}