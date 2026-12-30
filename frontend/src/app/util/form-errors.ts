import { AbstractControl } from '@angular/forms';
import { merge } from 'rxjs';
import { ApiError } from '../model/error/api-error';

// Emite cuando cambia el formulario o cualquiera de los campos indicados
// (el form solo avisa la primera vez que pasa a touched; cada campo avisa la suya).
export function formChanges(form: AbstractControl, paths: readonly string[]) {
  return merge(form.events, ...paths.map(path => form.get(path)!.events));
}

// Mensaje del primer error de un control, o null si no hay que mostrar nada.
export function controlErrorMessage(control: AbstractControl | null, patternMessage = 'El formato no es válido.'): string | null {
  if (!control || control.disabled || !control.touched || !control.errors) {
    return null;
  }

  const errors = control.errors;
  if (errors['server']) return errors['server'];
  if (errors['required']) return 'Este campo es obligatorio.';
  if (errors['email']) return 'El formato del email no es válido.';
  if (errors['minlength']) return `Debe tener al menos ${errors['minlength'].requiredLength} caracteres.`;
  if (errors['maxlength']) return `No puede superar los ${errors['maxlength'].requiredLength} caracteres.`;
  if (errors['passwordsDoNotMatch']) return 'Las contraseñas no coinciden.';
  if (errors['pattern']) return patternMessage;
  return 'El valor no es válido.';
}

// Pone los errores 400 del back debajo de su campo.
// Devuelve true si al menos uno encontró su input (si no, conviene mostrar un mensaje general).
export function applyServerErrors(form: AbstractControl, apiError: ApiError | null, aliases: Record<string, string> = {}): boolean {
  let applied = false;

  for (const fieldError of apiError?.errors ?? []) {
    const control = form.get(aliases[fieldError.field] ?? fieldError.field);
    if (control) {
      control.setErrors({ server: fieldError.message });
      control.markAsTouched();
      applied = true;
    }
  }
  return applied;
}