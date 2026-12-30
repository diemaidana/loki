import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink  } from '@angular/router';
import { finalize, merge } from 'rxjs';

import { AuthService } from '../../auth/service/auth-service';
import { UserService } from '../../service/user-service';
import { User } from '../../model/user';
import { UpdateUserRequest } from '../../model/update-user-request';
import { ApiError } from '../../model/error/api-error';
import { Province, PROVINCE_LABELS, PROVINCE_OPTIONS } from '../../model/province';

import { ConfirmationService, MessageService } from 'primeng/api';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { FloatLabelModule } from 'primeng/floatlabel';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { Toast } from 'primeng/toast';

// Mismas reglas que el back (UserUpdateDTO y AddressDTO).
const PHONE_PATTERN = /^\+?[0-9 \-]{6,20}$/;
const POSTAL_CODE_PATTERN = /^\d{4}$|^[A-Z]\d{4}[A-Z]{3}$/;

const FIELDS = [
  'firstName', 'lastName', 'phoneNumber',
  'address.street', 'address.streetNumber', 'address.floor', 'address.apartment',
  'address.city', 'address.province', 'address.postalCode',
] as const;
type FieldPath = (typeof FIELDS)[number];

const PATTERN_MESSAGES: Partial<Record<FieldPath, string>> = {
  phoneNumber: 'Solo números, espacios, guiones y un + al inicio.',
  'address.postalCode': '4 dígitos (7600) o formato CPA (B7600ABC).',
};

@Component({
  selector: 'app-user-profile',
  imports: [
    ReactiveFormsModule,
    CardModule,
    ButtonModule,
    InputText,
    FloatLabelModule,
    MessageModule,
    SelectModule,
    CheckboxModule,
    ConfirmDialog,
    Toast,
    RouterLink,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './user-profile.html',
  styleUrl: './user-profile.css',
})
export class UserProfile {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly userService = inject(UserService);
  private readonly router = inject(Router);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);

  protected readonly isSaving = signal(false);
  protected readonly provinces = PROVINCE_OPTIONS;
  protected readonly provinceLabels = PROVINCE_LABELS;

  // El usuario de la sesión. Se actualiza solo después de guardar (updateMe → updateCurrentUser).
  protected readonly user = toSignal(this.authService.userState$, { initialValue: this.authService.currentUser });

  // El back ignora address: null, así que una dirección guardada no se puede sacar.
  protected readonly hasSavedAddress = computed(() => this.user()?.address != null);

  protected readonly form = this.formBuilder.nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(50)]],
    lastName: ['', [Validators.required, Validators.maxLength(50)]],
    phoneNumber: ['', [Validators.pattern(PHONE_PATTERN)]],
    includeAddress: [false],
    address: this.formBuilder.nonNullable.group({
      street: ['', [Validators.required, Validators.maxLength(100)]],
      streetNumber: ['', [Validators.maxLength(20)]],
      floor: ['', [Validators.maxLength(10)]],
      apartment: ['', [Validators.maxLength(10)]],
      city: ['', [Validators.required, Validators.maxLength(100)]],
      province: this.formBuilder.control<Province | null>(null, Validators.required),
      postalCode: ['', [Validators.required, Validators.pattern(POSTAL_CODE_PATTERN)]],
    }),
  });

  private readonly formChanged = toSignal(
    merge(this.form.events, ...FIELDS.map(path => this.form.get(path)!.events)),
  );

  protected readonly errors = computed(() => {
    this.formChanged();
    return Object.fromEntries(FIELDS.map(path => [path, this.messageFor(path)])) as Record<FieldPath, string | null>;
  });

  private readonly includeAddress = toSignal(this.form.controls.includeAddress.valueChanges, { initialValue: false });

  // La dirección se edita si ya hay una guardada, o si el usuario marca el checkbox.
  protected readonly showAddress = computed(() => this.hasSavedAddress() || this.includeAddress());

  constructor() {
    // Completa el formulario con el usuario, salvo que el usuario ya esté editando.
    effect(() => {
      const user = this.user();
      if (user && this.form.pristine) {
        this.patchForm(user);
      }
    });

    effect(() => {
      const address = this.form.controls.address;
      this.showAddress() ? address.enable() : address.disable();
    });
  }

  save(): void {
    if (this.form.invalid || this.isSaving()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSaving.set(true);

    this.userService.updateMe(this.toRequest())
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: user => {
          this.patchForm(user);
          this.form.markAsPristine();
          this.messageService.add({ severity: 'success', summary: 'Listo', detail: 'Tus datos se actualizaron.' });
        },
        error: (err: HttpErrorResponse) => this.handleError(err),
      });
  }

  // Descarta los cambios y vuelve a los datos guardados.
  discard(): void {
    const user = this.user();
    if (user) {
      this.patchForm(user);
      this.form.markAsPristine();
      this.form.markAsUntouched();
    }
  }

  confirmDelete(): void {
    this.confirmationService.confirm({
      header: 'Eliminar cuenta',
      message: 'Tu cuenta se va a desactivar y se cerrará la sesión. ¿Querés continuar?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Eliminar',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.deleteAccount(),
    });
  }

  private deleteAccount(): void {
    // deleteMe ya hace logout en el tap.
    this.userService.deleteMe().subscribe({
      next: () => this.router.navigateByUrl('/'),
      error: () => this.messageService.add({
        severity: 'error', summary: 'No pudimos eliminar la cuenta', detail: 'Intentá de nuevo en unos minutos.',
      }),
    });
  }

  private patchForm(user: User): void {
    this.form.patchValue({
      firstName: user.firstName,
      lastName: user.lastName,
      phoneNumber: user.phoneNumber ?? '',
      includeAddress: user.address != null,
      address: {
        street: user.address?.street ?? '',
        streetNumber: user.address?.streetNumber ?? '',
        floor: user.address?.floor ?? '',
        apartment: user.address?.apartment ?? '',
        city: user.address?.city ?? '',
        province: user.address?.province ?? null,
        postalCode: user.address?.postalCode ?? '',
      },
    });
  }

  // Body de PATCH /users/me. El back ignora los null, así que se mandan siempre los editables.
  private toRequest(): UpdateUserRequest {
    const value = this.form.getRawValue();

    const request: UpdateUserRequest = {
      firstName: value.firstName.trim(),
      lastName: value.lastName.trim(),
      phoneNumber: value.phoneNumber.trim(), // "" borra el teléfono (el back acepta vacío)
    };

    if (this.showAddress()) {
      const address = value.address;
      request.address = {
        street: address.street.trim(),
        streetNumber: address.streetNumber.trim() || null,
        floor: address.floor.trim() || null,
        apartment: address.apartment.trim() || null,
        city: address.city.trim(),
        province: address.province!,
        postalCode: address.postalCode.trim().toUpperCase(),
      };
    }

    return request;
  }

  private messageFor(path: FieldPath): string | null {
    const control = this.form.get(path);
    if (!control || control.disabled || !control.touched || !control.errors) {
      return null;
    }

    const errors = control.errors;
    if (errors['server']) return errors['server'];
    if (errors['required']) return 'Este campo es obligatorio.';
    if (errors['maxlength']) return `No puede superar los ${errors['maxlength'].requiredLength} caracteres.`;
    if (errors['pattern']) return PATTERN_MESSAGES[path] ?? 'El formato no es válido.';
    return 'El valor no es válido.';
  }

  private handleError(err: HttpErrorResponse): void {
    const apiError = err.error as ApiError | null;

    if (err.status === 400 && apiError?.errors?.length) {
      for (const fieldError of apiError.errors) {
        const control = this.form.get(fieldError.field);
        control?.setErrors({ server: fieldError.message });
        control?.markAsTouched();
      }
      this.messageService.add({ severity: 'error', summary: 'Revisá los datos', detail: 'Hay campos con errores.' });
      return;
    }

    // 401 lo maneja el interceptor (logout + sign-in con returnUrl).
    if (err.status === 401) return;

    const detail = err.status === 0
      ? 'No se pudo conectar con el servidor. Intentá de nuevo en unos minutos.'
      : 'Ocurrió un error inesperado. Intentá de nuevo.';
    this.messageService.add({ severity: 'error', summary: 'No pudimos guardar', detail });
  }
}