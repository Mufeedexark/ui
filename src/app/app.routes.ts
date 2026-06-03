import { Routes } from '@angular/router';

import { APP_PERMISSIONS } from './core/auth/app-permissions';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { permissionGuard } from './core/guards/permission.guard';
import { AppShellComponent } from './core/layout/app-shell.component';

export const routes: Routes = [
  {
    path: 'auth',
    canActivate: [guestGuard],
    loadChildren: () => import('./features/auth/routes').then((m) => m.AUTH_ROUTES)
  },
  {
    path: '',
    component: AppShellComponent,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard'
      },
      {
        path: 'dashboard',
        canActivate: [permissionGuard],
        data: { permissions: [APP_PERMISSIONS.dashboard.view] },
        loadChildren: () => import('./features/dashboard/routes').then((m) => m.DASHBOARD_ROUTES)
      },
      {
        path: 'tenants',
        canActivate: [permissionGuard],
        data: { permissions: [APP_PERMISSIONS.tenants.view] },
        loadChildren: () => import('./features/tenants/routes').then((m) => m.TENANT_ROUTES)
      },
      {
        path: 'products',
        canActivate: [permissionGuard],
        data: { permissions: [APP_PERMISSIONS.products.view] },
        loadChildren: () => import('./features/products/routes').then((m) => m.PRODUCT_ROUTES)
      },
      {
        path: 'plans',
        canActivate: [permissionGuard],
        data: { permissions: [APP_PERMISSIONS.plans.view] },
        loadChildren: () => import('./features/plans/routes').then((m) => m.PLAN_ROUTES)
      },
      {
        path: 'subscriptions',
        canActivate: [permissionGuard],
        data: { permissions: [APP_PERMISSIONS.subscriptions.view] },
        loadChildren: () =>
          import('./features/subscriptions/routes').then((m) => m.SUBSCRIPTION_ROUTES)
      },
      {
        path: 'support-tickets',
        canActivate: [permissionGuard],
        data: { permissions: [APP_PERMISSIONS.supportTickets.view] },
        loadChildren: () =>
          import('./features/support-tickets/routes').then((m) => m.SUPPORT_TICKET_ROUTES)
      },
      {
        path: 'payments',
        canActivate: [permissionGuard],
        data: { permissions: [APP_PERMISSIONS.payments.view] },
        loadChildren: () => import('./features/payments/routes').then((m) => m.PAYMENT_ROUTES)
      },
      {
        path: 'notifications',
        canActivate: [permissionGuard],
        data: { permissions: [APP_PERMISSIONS.notifications.view] },
        loadChildren: () => import('./features/notifications/routes').then((m) => m.NOTIFICATION_ROUTES)
      },
      {
        path: 'roles',
        canActivate: [permissionGuard],
        data: { permissions: [APP_PERMISSIONS.roles.view] },
        loadChildren: () => import('./features/roles/routes').then((m) => m.ROLE_ROUTES)
      },
      {
        path: 'users',
        loadChildren: () => import('./features/users/routes').then((m) => m.USER_ROUTES)
      },
      {
        path: 'reports',
        canActivate: [permissionGuard],
        data: { permissions: [APP_PERMISSIONS.reports.view] },
        loadChildren: () => import('./features/reports/routes').then((m) => m.REPORT_ROUTES)
      },
      {
        path: 'documentation',
        data: {
          eyebrow: 'Help center',
          title: 'Documentation',
          description: 'Training guides, workflow references, and operational support documents.'
        },
        loadChildren: () => import('./features/documentation/routes').then((m) => m.DOCUMENTATION_ROUTES)
      }
    ]
  },
  {
    path: '**',
    redirectTo: ''
  }
];
