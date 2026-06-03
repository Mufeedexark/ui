import { Routes } from '@angular/router';
import { APP_PERMISSIONS } from '../../core/auth/app-permissions';
import { permissionGuard } from '../../core/guards/permission.guard';

export const SUBSCRIPTION_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/subscription-list-page/subscription-list-page.component').then(
        (m) => m.SubscriptionListPageComponent
      ),
    data: {
      eyebrow: 'Lifecycle control',
      title: 'Subscriptions',
      description: 'Manage plan instance subscriptions, trial windows, status transitions, and validation readiness.'
    }
  },
  {
    path: 'analysis',
    canActivate: [permissionGuard],
    data: {
      permissions: [APP_PERMISSIONS.subscriptions.analysisView],
      eyebrow: 'Subscription 360',
      title: 'Subscription Analysis',
      description: 'Inspect one subscription across payments, support usage, operational risk, and the complete event timeline.'
    },
    loadComponent: () =>
      import('./pages/subscription-analysis-page/subscription-analysis-page.component').then(
        (m) => m.SubscriptionAnalysisPageComponent
      )
  },
  {
    path: 'client-settings',
    canActivate: [permissionGuard],
    data: {
      permissions: [APP_PERMISSIONS.subscriptions.manageConfiguration],
      eyebrow: 'Validation setup',
      title: 'Client AppSettings Generator',
      description: 'Prepare encrypted subscription validation settings for external client applications.'
    },
    loadComponent: () =>
      import('./pages/subscription-client-settings-page/subscription-client-settings-page.component').then(
        (m) => m.SubscriptionClientSettingsPageComponent
      )
  }
];
