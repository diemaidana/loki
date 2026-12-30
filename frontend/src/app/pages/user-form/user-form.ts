import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize, merge } from 'rxjs';

import { AuthService } from '../../auth/service/auth-service';
import { RegisterRequest } from '../../auth/model/register-request';
import { ApiError } from '../../model/error/api-error';
import { SocialNumberType } from '../../model/social-number-type';
import { Province, PROVINCE_OPTIONS } from '../../model/province';
import { passwordsMatchValidator } from '../../validator/password-match';
import { documentNumberValidator } from '../../validator/document-number-validator';

import { CardModule } from 'primeng/card';
import { FloatLabelModule } from 'primeng/floatlabel';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';
import { ButtonModule } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { MessageService } from 'primeng/api';
import { Toast } from 'primeng/toast';

// Mismas reglas que el back (RegisterRequestDTO y AddressDTO).
const PASSWORD_PATTERN = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/;
const PHONE_PATTERN = /^\+?[0-9 \-]{6,20}$/;
const POSTAL_CODE_PATTERN = /^\d{4}$|^[A-Z]\d{4}[A-Z]{3}$/;

// Campos que muestran mensaje de error (las rutas de la dirección van con punto).
const FIELDS = [
  'firstName', 'lastName', 'email', 'password', 'repassword', 'documentNumber', 'phoneNumber',
  'address.street', 'address.streetNumber', 'address.floor', 'address.apartment',
  'address.city', 'address.province', 'address.postalCode',
] as const;
type FieldPath = (typeof FIELDS)[number];

// Mensajes de los errores de formato, por campo.
const PATTERN_MESSAGES: Partial<Record<FieldPath, string>> = {
  password: 'Debe tener al menos una mayúscula, un número y un carácter especial.',
  documentNumber: 'Solo puede contener números.',
  phoneNumber: 'Solo números, espacios, guiones y un + al inicio.',
  'address.postalCode': '4 dígitos (7600) o formato CPA (B7600ABC).',
};

// Campos del back cuyo nombre no coincide con el del formulario.
const SERVER_FIELD_ALIASES: Record<string, string> = {
  longDocumentValid: 'documentNumber',
};

@Component({
  selector: 'app-user-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    CardModule,
    FloatLabelModule,
    MessageModule,
    PasswordModule,
    ButtonModule,
    InputText,
    SelectModule,
    CheckboxModule,
    Toast,
  ],
  providers: [MessageService],
  templateUrl: './user-form.html',
  styleUrl: './user-form.css',
})
export class UserForm {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly messageService = inject(MessageService);

  protected readonly isLoading = signal(false);
  protected readonly registered = signal(false);

  protected readonly provinces = PROVINCE_OPTIONS;
  protected readonly documentTypes: { label: string; value: SocialNumberType }[] = [
    { label: 'DNI', value: 'DNI' },
    { label: 'CUIL', value: 'CUIL' },
    { label: 'CUIT', value: 'CUIT' },
  ];

  protected readonly form = this.formBuilder.nonNullable.group(
    {
      firstName: ['', [Validators.required, Validators.maxLength(50)]],
      lastName: ['', [Validators.required, Validators.maxLength(50)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
      password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(64), Validators.pattern(PASSWORD_PATTERN)]],
      repassword: ['', [Validators.required]],
      documentType: this.formBuilder.nonNullable.control<SocialNumberType>('DNI', Validators.required),
      documentNumber: ['', [Validators.required, Validators.pattern(/^\d+$/)]],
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
    },
    { validators: [passwordsMatchValidator, documentNumberValidator] },
  );

  // Eventos del formulario (validadores de grupo, como el largo del documento)
  // y de cada campo (cada uno emite cuando ÉL pasa a touched; el form solo la primera vez).
  private readonly formChanged = toSignal(
    merge(this.form.events, ...FIELDS.map(path => this.form.get(path)!.events)),
  );

  // Mensaje de error de cada campo (null = no mostrar nada).
  // Se recalcula solo cuando el formulario cambia, no en cada ciclo de render.
  protected readonly errors = computed(() => {
    this.formChanged();
    return Object.fromEntries(FIELDS.map(path => [path, this.messageFor(path)])) as Record<FieldPath, string | null>;
  });

  protected readonly includeAddress = toSignal(this.form.controls.includeAddress.valueChanges, { initialValue: false });

  constructor() {
    // La dirección es opcional: con el checkbox apagado, el grupo se deshabilita
    // y Angular no lo valida.
    effect(() => {
      const address = this.form.controls.address;
      this.includeAddress() ? address.enable() : address.disable();
    });
  }

  handleSubmit(): void {
    if (this.form.invalid || this.isLoading()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);

    this.authService.register(this.toRequest())
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: () => this.registered.set(true),
        error: (err: HttpErrorResponse) => this.handleError(err),
      });
  }

  private messageFor(path: FieldPath): string | null {
    const control = this.form.get(path);
    if (!control || control.disabled || !control.touched) {
      return null;
    }

    // El largo del documento se valida a nivel formulario, pero se muestra en el campo del número.
    if (path === 'documentNumber' && !control.errors && this.form.hasError('documentNumberLength')) {
      return this.form.controls.documentType.value === 'DNI'
        ? 'El DNI debe tener 7 u 8 dígitos.'
        : 'El CUIT/CUIL debe tener 11 dígitos.';
    }

    const errors = control.errors;
    if (!errors) return null;
    if (errors['server']) return errors['server'];
    if (errors['required']) return 'Este campo es obligatorio.';
    if (errors['email']) return 'El formato del email no es válido.';
    if (errors['minlength']) return `Debe tener al menos ${errors['minlength'].requiredLength} caracteres.`;
    if (errors['maxlength']) return `No puede superar los ${errors['maxlength'].requiredLength} caracteres.`;
    if (errors['passwordsDoNotMatch']) return 'Las contraseñas no coinciden.';
    if (errors['pattern']) return PATTERN_MESSAGES[path] ?? 'El formato no es válido.';
    return 'El valor no es válido.';
  }

  // Arma el body de POST /auth/register. repassword e includeAddress no se mandan.
  private toRequest(): RegisterRequest {
    const value = this.form.getRawValue();
    const documentNumber = value.documentNumber.trim();

    const request: RegisterRequest = {
      firstName: value.firstName.trim(),
      lastName: value.lastName.trim(),
      email: value.email.trim(),
      password: value.password,
      documentType: value.documentType,
      // DNI de 7 dígitos → se completa con un 0 adelante (igual que en el CUIL).
      documentNumber: value.documentType === 'DNI' ? documentNumber.padStart(8, '0') : documentNumber,
    };

    if (value.phoneNumber.trim()) {
      request.phoneNumber = value.phoneNumber.trim();
    }

    if (value.includeAddress) {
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

  private handleError(err: HttpErrorResponse): void {
    const apiError = err.error as ApiError | null;

    // 400 con detalle por campo: cada error va debajo de su input.
    if (err.status === 400 && apiError?.errors?.length) {
      for (const fieldError of apiError.errors) {
        const path = SERVER_FIELD_ALIASES[fieldError.field] ?? fieldError.field;
        const control = this.form.get(path);
        control?.setErrors({ server: fieldError.message });
        control?.markAsTouched();
      }
      this.messageService.add({ severity: 'error', summary: 'Revisá los datos', detail: 'Hay campos con errores.' });
      return;
    }
    if (err.status === 409) {
      const control = this.form.controls.documentNumber;
      control.setErrors({ server: apiError?.detail ?? 'Ya existe una cuenta con ese documento.' });
      control.markAsTouched();
      return;
    }
    const detail = err.status === 0
      ? 'No se pudo conectar con el servidor. Intentá de nuevo en unos minutos.'
      : 'Ocurrió un error inesperado. Intentá de nuevo.';
    this.messageService.add({ severity: 'error', summary: 'No pudimos registrarte', detail });
  }
}