import { Validators } from '@angular/forms';

// Mismas reglas que el back (RegisterRequestDTO, ResetPasswordRequestDTO, ChangePasswordRequestDTO).
export const PASSWORD_PATTERN = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/;

export const PASSWORD_VALIDATORS = [
  Validators.required,
  Validators.minLength(8),
  Validators.maxLength(64),
  Validators.pattern(PASSWORD_PATTERN),
];

export const PASSWORD_HINT = 'Entre 8 y 64 caracteres, con una mayúscula, un número y un carácter especial.';
export const PASSWORD_PATTERN_MESSAGE = 'Debe tener al menos una mayúscula, un número y un carácter especial.';