import { Routes } from '@angular/router';

export const ROLE_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/role-management-page/role-management-page.component').then(
        (m) => m.RoleManagementPageComponent
      ),
    data: {
      eyebrow: 'Authorization',
      title: 'Roles and permissions',
      description: 'Manage reusable access bundles, permission assignment, and lifecycle operations for custom roles.'
    }
  }
];
