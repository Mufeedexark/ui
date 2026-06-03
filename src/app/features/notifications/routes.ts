import { Routes } from '@angular/router';

export const NOTIFICATION_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/notification-center-page/notification-center-page.component').then(
        (m) => m.NotificationCenterPageComponent
      ),
    data: {
      eyebrow: 'Reminder center',
      title: 'Notifications',
      description: 'Stay ahead of payment risk, trial conversion, renewal pressure, and grace-window follow-up.'
    }
  }
];
