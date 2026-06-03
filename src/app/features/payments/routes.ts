import { Routes } from '@angular/router';

export const PAYMENT_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/payment-list-page/payment-list-page.component').then(
        (m) => m.PaymentListPageComponent
      ),
    data: {
      eyebrow: 'Finance operations',
      title: 'Payments',
      description: 'Manage offline collection records, references, and subscription renewal activity.'
    }
  }
];
