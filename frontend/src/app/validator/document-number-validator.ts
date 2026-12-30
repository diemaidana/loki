import { ValidationErrors, ValidatorFn } from '@angular/forms';

// DNI: 7 u 8 dígitos (si tiene 7, al enviar se completa con un 0 adelante).
// CUIT/CUIL: 11 dígitos.
export const documentNumberValidator: ValidatorFn = (group): ValidationErrors | null => {
  const type = group.get('documentType')?.value;
  const number: string = group.get('documentNumber')?.value ?? '';

  if (!type || !number) {
    return null; // de los vacíos se encarga el required
  }

  const valid = type === 'DNI' ? /^\d{7,8}$/.test(number) : /^\d{11}$/.test(number);
  return valid ? null : { documentNumberLength: true };
};