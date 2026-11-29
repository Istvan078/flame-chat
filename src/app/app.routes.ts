import { Routes } from '@angular/router';
import { UsersComponent } from './features/admin/users/users.component';
import { isAdminGuard } from './features/admin/is-admin.guard';
import { loggedInRedirectGuard } from './guards/logged-in-redirect.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'auth/login',
    pathMatch: 'full',
  },
  {
    path: 'auth',
    loadComponent: () =>
      import('./shell/guest-tabs/guest-tabs.component').then(
        mod => mod.GuestTabsComponent,
      ),
    children: [
      {
        path: '',
        redirectTo: 'login',
        pathMatch: 'full',
      },
      {
        path: 'signup',
        canMatch: [loggedInRedirectGuard],
        loadComponent: () =>
          import('./features/auth/signup/signup.component').then(
            mod => mod.SignupComponent,
          ),
      },
      {
        path: 'login',
        canMatch: [loggedInRedirectGuard],
        loadComponent: () =>
          import('./features/auth/login/login.component').then(
            mod => mod.LoginComponent,
          ),
      },
    ],
  },
  { path: 'users', component: UsersComponent, canActivate: [isAdminGuard] },
  {
    path: 'profile/:uid',
    canMatch: [loggedInRedirectGuard],
    loadComponent: () =>
      import('./features/people/user-profile/user-profile.component').then(
        mod => mod.UserProfileComponent,
      ),
  },
  {
    path: 'admin',
    loadComponent: () =>
      import('./features/admin/admin/admin.component').then(
        mod => mod.AdminComponent,
      ),
    canActivate: [isAdminGuard],
  },
  {
    path: '',
    canMatch: [loggedInRedirectGuard],
    loadChildren: () =>
      import('./features/home/signed-in.module').then(m => m.ChatModule),
  },
  {
    path: '**',
    redirectTo: 'login',
  },
];
