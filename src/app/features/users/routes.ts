import { Routes } from '@angular/router';

export const USER_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/user-account-page/user-account-page.component').then(
        (m) => m.UserAccountPageComponent
      ),
    data: {
      eyebrow: 'Identity and access',
      title: 'Account and users',
      description: 'Manage your admin identity, password security, and internal user creation where allowed.'
    }
  }
];
