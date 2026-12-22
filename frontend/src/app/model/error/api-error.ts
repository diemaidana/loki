import { FieldError } from "./field-error";
import { GlobalError } from "./global-error";

export interface ApiError {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  errors?: FieldError[];
  globalErrors?: GlobalError[];
}