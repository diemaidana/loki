import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../service/auth-service';

export const authGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.isLoggedIn()) {
    return true;
  }

  // Redirige al sign-in y guarda a dónde quería ir.
  return router.createUrlTree(['/sign-in'], { queryParams: { returnUrl: state.url } });
};

// ¿La pantalla actual (o alguna ruta padre) está protegida por este guard?
// Lo usa el interceptor para decidir si redirigir cuando la sesión deja de servir.
export function isOnProtectedRoute(router: Router): boolean {
  let route: ActivatedRouteSnapshot | null = router.routerState.snapshot.root;

  while (route) {
    if (route.routeConfig?.canActivate?.includes(authGuard)) {
      return true;
    }
    route = route.firstChild;
  }
  return false;
}