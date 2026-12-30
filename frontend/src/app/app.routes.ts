import { Routes } from '@angular/router';
import { Home } from './pages/home/home';
import { UserForm } from './pages/user-form/user-form';
import { SignIn } from './pages/sign-in/sign-in';
import { ListProducts } from './pages/list-products/list-products';
import { ProductDetails } from './pages/product-details/product-details';
import { authGuard } from './auth/guards/auth-guard';
import { UserProfile } from './pages/user-profile/user-profile';
import { SellerDash } from './pages/seller-dash/seller-dash';
import { Cart } from './pages/cart/cart';
import { VerifyEmail } from './pages/verify-email/verify-email';
import { ForgotPassword } from './pages/forgot-password/forgot-password';
import { ResetPassword } from './pages/reset-password/reset-password';
import { ChangePassword } from './pages/change-password/change-password';

export const routes: Routes = [
    {path: '', component: Home},
    {path: 'sign-up', component: UserForm, title:"Registrarse"},
    {path: 'sign-in', component: SignIn, title:"Acceder"},
    {path: 'list-products', component: ListProducts},
    {path: 'product-detail/:id', component: ProductDetails},
    {path: 'profile', component: UserProfile, canActivate: [authGuard], title: 'Mi Perfil' },
    {path: 'seller-dash', component: SellerDash, canActivate: [authGuard], title: 'Dashboard' },
    {path: 'cart', component: Cart, canActivate: [authGuard], title: 'Carrito' },
    {path: 'verify-email', component: VerifyEmail, title: 'Verificar email' },
    {path: 'forgot-password', component: ForgotPassword, title: 'Recuperar contraseña' },
    {path: 'profile/password', component: ChangePassword, canActivate: [authGuard], title: 'Cambiar contraseña' },
    {path: 'reset-password', component: ResetPassword, title: 'Nueva contraseña' },
    {path: '**', redirectTo: ''}
];
