import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { User } from '../model/user';
import { UpdateUserRequest } from '../model/update-user-request';
import { AuthService } from '../auth/service/auth-service';

@Injectable({
  providedIn: 'root',
})
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);

  // PATCH /api/users/me: edita el perfil del usuario logueado.
  // El back devuelve la cuenta actualizada; se actualiza la sesión para que el header y el resto se enteren.
  updateMe(body: UpdateUserRequest): Observable<User> {
    return this.http.patch<User>('/users/me', body).pipe(
      tap(user => this.authService.updateCurrentUser(user)),
    );
  }

  // DELETE /api/users/me: baja lógica.
  // El back invalida todos los tokens, así que se cierra la sesión en el front.
  deleteMe(): Observable<void> {
    return this.http.delete<void>('/users/me').pipe(
      tap(() => this.authService.logout()),
    );
  }
}