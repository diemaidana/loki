import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { AuthService } from '../../auth/service/auth-service';

import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { FloatLabelModule } from 'primeng/floatlabel';
import { MessageModule } from 'primeng/message';

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink, CardModule, ButtonModule, InputText, FloatLabelModule, MessageModule],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.css',
})
export class ForgotPassword {
  private readonly authService = inject(AuthService);
  private readonly formBuilder = inject(FormBuilder);

  protected readonly isLoading = signal(false);
  protected readonly sent = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  submit(): void {
    if (this.form.invalid || this.isLoading()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.authService.forgotPassword(this.form.getRawValue().email.trim())
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: () => this.sent.set(true),
        error: (err: HttpErrorResponse) => this.errorMessage.set(
          err.status === 0
            ? 'No se pudo conectar con el servidor. Intentá de nuevo en unos minutos.'
            : 'No pudimos enviar el email. Intentá de nuevo.',
        ),
      });
  }
}