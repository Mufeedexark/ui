import { Routes } from '@angular/router';

import { APP_PERMISSIONS } from '../../core/auth/app-permissions';
import { permissionGuard } from '../../core/guards/permission.guard';

export const REPORT_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [permissionGuard],
    data: { permissions: [APP_PERMISSIONS.reports.view] },
    loadComponent: () =>
      import('./pages/reports-home-page/reports-home-page.component').then((m) => m.ReportsHomePageComponent)
  },
  {
    path: 'subscriptions/payment-due',
    canActivate: [permissionGuard],
    data: { permissions: [APP_PERMISSIONS.reports.subscriptions.paymentDue.view] },
    loadComponent: () =>
      import('./pages/payment-due-report-page/payment-due-report-page.component').then(
        (m) => m.PaymentDueReportPageComponent
      )
  },
  {
    path: 'subscriptions/near-expiry',
    canActivate: [permissionGuard],
    data: { permissions: [APP_PERMISSIONS.reports.subscriptions.nearExpiry.view] },
    loadComponent: () =>
      import('./pages/near-expiry-report-page/near-expiry-report-page.component').then(
        (m) => m.NearExpiryReportPageComponent
      )
  },
  {
    path: 'subscriptions/trial-ending',
    canActivate: [permissionGuard],
    data: { permissions: [APP_PERMISSIONS.reports.subscriptions.trialEnding.view] },
    loadComponent: () =>
      import('./pages/trial-ending-report-page/trial-ending-report-page.component').then(
        (m) => m.TrialEndingReportPageComponent
      )
  },
  {
    path: 'subscriptions/renewal-due',
    canActivate: [permissionGuard],
    data: { permissions: [APP_PERMISSIONS.reports.subscriptions.renewalDue.view] },
    loadComponent: () =>
      import('./pages/renewal-due-report-page/renewal-due-report-page.component').then(
        (m) => m.RenewalDueReportPageComponent
      )
  },
  {
    path: 'subscriptions/amc-expiry',
    canActivate: [permissionGuard],
    data: { permissions: [APP_PERMISSIONS.reports.subscriptions.amcExpiry.view] },
    loadComponent: () =>
      import('./pages/amc-expiry-report-page/amc-expiry-report-page.component').then(
        (m) => m.AmcExpiryReportPageComponent
      )
  },
  {
    path: 'subscriptions/server-cost-due',
    canActivate: [permissionGuard],
    data: { permissions: [APP_PERMISSIONS.reports.subscriptions.serverCostDue.view] },
    loadComponent: () =>
      import('./pages/server-cost-due-report-page/server-cost-due-report-page.component').then(
        (m) => m.ServerCostDueReportPageComponent
      )
  },
  {
    path: 'finance/summary',
    canActivate: [permissionGuard],
    data: { permissions: [APP_PERMISSIONS.reports.finance.summary.view] },
    loadComponent: () =>
      import('./pages/financial-summary-report-page/financial-summary-report-page.component').then(
        (m) => m.FinancialSummaryReportPageComponent
      )
  },
  {
    path: 'finance/collections',
    canActivate: [permissionGuard],
    data: { permissions: [APP_PERMISSIONS.reports.finance.collections.view] },
    loadComponent: () =>
      import('./pages/collections-report-page/collections-report-page.component').then(
        (m) => m.CollectionsReportPageComponent
      )
  },
  {
    path: 'finance/receivables-aging',
    canActivate: [permissionGuard],
    data: { permissions: [APP_PERMISSIONS.reports.finance.receivablesAging.view] },
    loadComponent: () =>
      import('./pages/receivables-aging-report-page/receivables-aging-report-page.component').then(
        (m) => m.ReceivablesAgingReportPageComponent
      )
  },
  {
    path: 'finance/support-charge-pending',
    canActivate: [permissionGuard],
    data: { permissions: [APP_PERMISSIONS.reports.finance.supportChargePending.view] },
    loadComponent: () =>
      import('./pages/support-charge-pending-report-page/support-charge-pending-report-page.component').then(
        (m) => m.SupportChargePendingReportPageComponent
      )
  },
  {
    path: 'tenants/list',
    canActivate: [permissionGuard],
    data: { permissions: [APP_PERMISSIONS.reports.tenants.list.view] },
    loadComponent: () =>
      import('./pages/tenant-list-report-page/tenant-list-report-page.component').then(
        (m) => m.TenantListReportPageComponent
      )
  },
  {
    path: 'system/audit-log',
    canActivate: [permissionGuard],
    data: { permissions: [APP_PERMISSIONS.reports.system.auditLog.view] },
    loadComponent: () =>
      import('./pages/audit-log-report-page/audit-log-report-page.component').then(
        (m) => m.AuditLogReportPageComponent
      )
  }
];
