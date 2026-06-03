import { Routes } from '@angular/router';

export const DASHBOARD_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/dashboard-home-page/dashboard-home-page.component').then(
        (m) => m.DashboardHomePageComponent
      ),
    data: {
      eyebrow: 'Command center',
      title: 'Dashboard',
      description: 'Track subscription operations, admin readiness, and the rollout pace of phase 1.'
    }
  }
];
