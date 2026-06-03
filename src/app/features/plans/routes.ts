import { Routes } from '@angular/router';

export const PLAN_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/plan-list-page/plan-list-page.component').then(
        (m) => m.PlanListPageComponent
      ),
    data: {
      eyebrow: 'Commercial setup',
      title: 'Plans',
      description: 'Define billing cycles, default pricing, and country-specific price structures for each product.'
    }
  }
];
