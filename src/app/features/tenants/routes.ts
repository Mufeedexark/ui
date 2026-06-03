import { Routes } from '@angular/router';

export const TENANT_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/tenant-list-page/tenant-list-page.component').then(
        (m) => m.TenantListPageComponent
      ),
    data: {
      eyebrow: 'Tenant administration',
      title: 'Tenants',
      description: 'Manage client organizations, operational contacts, country context, and lifecycle activation.'
    }
  }
];
