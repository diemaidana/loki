import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, map, Observable, tap } from 'rxjs';
import { User } from '../../model/user';
import { LoginRequest } from '../model/login-request';
import { LoginResponse } from '../model/login-response';
import { RegisterRequest } from '../model/register-request';
import { EmailRequest } from '../model/email-request';
import { ResetPasswordRequest } from '../model/reset-password-request';
import { ChangePasswordRequest } from '../model/change-password-request';

const TOKEN_KEY = 'auth_token';
const EXPIRES_AT_KEY = 'auth_expires_at';
const USER_KEY = 'user_data';

@Injectable({
  providedIn: 'root',
})
export class AuthService {

  private readonly http = inject(HttpClient);

  private readonly userSubject = new BehaviorSubject<User | null>(null);
  public readonly userState$ = this.userSubject.asObservable();

  constructor() {
    if(this.hasValidToken()) {
      this.userSubject.next(
        this.readStoredUserData()
      );
    }
    else {
      this.clearSession();
    }
  }

  init(): void {
    if(this.hasValidToken()) {
      this.fetchCurrentUser().subscribe({
        error: () => {}
      });
    }
  }
  get currentUser(): User | null {
    return this.userSubject.value;
  }

  isLoggedIn(): boolean {
    return this.hasValidToken();
  }

  getToken(): string | null {
    return this.hasValidToken() ? localStorage.getItem(TOKEN_KEY) : null;
  }

  /* ---------- Sesión ---------- */

  login(email: string, password: string): Observable<User> {
    const body: LoginRequest = { email, password };
    return this.http.post<LoginResponse>('/auth/login', body).pipe(
      tap(response => this.saveSession(response)),
      map(response => response.account),
    );
  }

  logout(): void {
    this.clearSession();
  }

  fetchCurrentUser(): Observable<User> {
    return this.http.get<User>('/auth/me').pipe(
      tap(user => this.updateCurrentUser(user)),
    );
  }

  updateCurrentUser(user: User): void {
    this.userSubject.next(user);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  /* ---------- Registro y verificación ---------- */

  register(body: RegisterRequest): Observable<void> {
    return this.http.post<void>('/auth/register', body);
  }

  verifyEmail(token: string): Observable<void> {
    return this.http.post<void>('/auth/email/verify', { token });
  }

  resendVerification(email: string): Observable<void> {
    const body: EmailRequest = { email };
    return this.http.post<void>('/auth/email/verify/request', body);
  }

  /* ---------- Contraseña ---------- */

  forgotPassword(email: string): Observable<void> {
    const body: EmailRequest = { email };
    return this.http.post<void>('/auth/password/forgot', body);
  }

  resetPassword(body: ResetPasswordRequest): Observable<void> {
    return this.http.post<void>('/auth/password/reset', body);
  }

  // El back invalida todos los tokens al cambiar la contraseña,
  // así que la sesión actual también se cierra.
  changePassword(body: ChangePasswordRequest): Observable<void> {
    return this.http.post<void>('/auth/password/change', body).pipe(
      tap(() => this.clearSession()),
    );
  }
  /* ---------- Privadas ---------- */

  private saveSession(response: LoginResponse): void {
    localStorage.setItem(TOKEN_KEY, response.token);
    localStorage.setItem(EXPIRES_AT_KEY, response.expiresAt);
    this.updateCurrentUser(response.account);
  }

  private clearSession(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EXPIRES_AT_KEY);
    localStorage.removeItem(USER_KEY);
    this.userSubject.next(null);
  }

  private hasValidToken(): boolean {
    const token = localStorage.getItem(TOKEN_KEY);
    const expiresAt = localStorage.getItem(EXPIRES_AT_KEY);
    return !!token && !!expiresAt && new Date(expiresAt).getTime() > Date.now();
  }

  private readStoredUserData(): User | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  }
}
