export interface FieldError {
  field: string;
  rejectedValue: unknown;
  code: string;
  message: string;
}