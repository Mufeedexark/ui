import { Routes } from '@angular/router';

export const SUPPORT_TICKET_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/support-ticket-list-page/support-ticket-list-page.component').then(
        (m) => m.SupportTicketListPageComponent
      ),
    data: {
      eyebrow: 'Support operations',
      title: 'Support Tickets',
      description: 'Create, assign, charge, and resolve tenant support requests with AMC and incident payment rules.'
    }
  }
];
