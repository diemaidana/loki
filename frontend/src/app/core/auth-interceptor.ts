import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL } from './api.config';
import { AuthService } from '../auth/service/auth-service';
import { isOnProtectedRoute } from '../auth/guards/auth-guard';


const PUBLIC_AUTH_PATHS = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/email/verify',
  '/auth/email/verify/request',
  '/auth/password/forgot',
  '/auth/password/reset',
]);

function isApiRequest(url: string): boolean {
  return url.startsWith('/') && !url.startsWith('/assets');
}

function isPublicAuthPath(url: string): boolean {
  const path = url.split('?')[0];
  return PUBLIC_AUTH_PATHS.has(path);
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiRequest(req.url)) {
    return next(req);
  }

  const apiBaseUrl = inject(API_BASE_URL);
  const authService = inject(AuthService);
  const router = inject(Router);

  const isPublicAuth = isPublicAuthPath(req.url);

  // getToken() devuelve null si el token expiro: un token viejo no se manda nunca.
  const token = isPublicAuth ? null : authService.getToken();

  const apiReq = req.clone({
    url: `${apiBaseUrl}${req.url}`,
    setHeaders: token ? { Authorization: `Bearer ${token}` } : {},
  });

  return next(apiReq).pipe(
    catchError((err: HttpErrorResponse) => {
      // Un 401 en una ruta protegida = la sesión ya no sirve (vencida, invalidada o borrada).
      // En las públicas, un 401 es otra cosa (ej: credenciales incorrectas en el login).
      if (err.status === 401 && !isPublicAuth) {
        authService.logout();

        if (isOnProtectedRoute(router)) {
          router.navigate(['/sign-in'], { queryParams: { returnUrl: router.url } });
        }
        }
      return throwError(() => err);
    }),
  );
};