import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';

import { ToolbarModule } from 'primeng/toolbar';
import { ButtonModule } from 'primeng/button';
import { SplitButtonModule } from 'primeng/splitbutton';
import { BadgeModule } from 'primeng/badge';
import { MenuItem } from 'primeng/api';

import { SearchBar } from '../search-bar/search-bar';
import { AuthService } from '../../auth/service/auth-service';
import { SearchStateService } from '../../service/search-state-service';
import { CartService } from '../../service/cart-service';

@Component({
  selector: 'app-header',
  imports: [RouterLink, SearchBar, ToolbarModule, ButtonModule, SplitButtonModule, BadgeModule],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly searchStateService = inject(SearchStateService);
  protected readonly cartService = inject(CartService);

  // El usuario como signal: el template se actualiza solo en login, logout, PATCH o 401.
  protected readonly currentUser = toSignal(this.authService.userState$, { initialValue: null });
  protected readonly isLoggedIn = computed(() => this.currentUser() !== null);

  // Menú del botón de cuenta. Las rutas ya no dependen del usuario, así que el menú es fijo.
  protected readonly accountMenu: MenuItem[] = [
    { label: 'Dashboard', icon: 'pi pi-fw pi-clipboard', command: () => this.router.navigateByUrl('/seller-dash') },
    { separator: true },
    { label: 'Cerrar sesión', icon: 'pi pi-fw pi-sign-out', command: () => this.logout() },
  ];

  onSearchUpdated(term: string): void {
    this.searchStateService.setSearchTerm(term);

    if (this.router.url.split('?')[0] !== '/list-products') {
      void this.router.navigate(['/list-products']);
    }
  }

  goToProfile(): void {
    this.router.navigateByUrl('/profile');
  }

  goToCart(): void {
    this.router.navigateByUrl('/cart');
  }

  logout(): void {
    this.authService.logout();
    this.router.navigateByUrl('/');
  }
}