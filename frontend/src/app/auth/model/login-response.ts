import { User } from '../../model/user';

export interface LoginResponse {
  token: string;
  expiresAt: string; // fecha ISO, ej: "2026-12-22T15:45:00Z"
  account: User;
}