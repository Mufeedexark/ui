import { CommonModule } from '@angular/common';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { APP_PERMISSIONS } from '../../../../core/auth/app-permissions';
import { SessionService } from '../../../../core/auth/session.service';
import { NavigationApiService } from '../../../../core/services/navigation-api.service';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';

interface ReportTrackMetadata {
  menuKey: string;
  eyebrow: string;
  title: string;
  description: string;
  route: string;
  cta: string;
  permission: string;
  points: readonly string[];
}

interface ReportTrackViewModel {
  menuKey: string;
  eyebrow: string;
  title: string;
  description: string;
  route: string;
  cta: string;
  points: readonly string[];
}

@Component({
  selector: 'app-reports-home-page',
  standalone: true,
  imports: [
    CommonModule,
    DragDropModule,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatProgressBarModule,
    MatSnackBarModule,
    PageHeaderComponent
  ],
  templateUrl: './reports-home-page.component.html',
  styleUrl: './reports-home-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReportsHomePageComponent {
  private readonly sessionService = inject(SessionService);
  private readonly navigationApi = inject(NavigationApiService);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly isSavingOrder = signal(false);

  private readonly reportTrackMetadata: readonly ReportTrackMetadata[] = [
    {
      menuKey: 'report-payment-due',
      eyebrow: 'Subscriptions',
      title: 'Payment due',
      description:
        'Review subscriptions awaiting first payment, renewal collection, and overdue follow-up in one finance-ready queue.',
      route: '/reports/subscriptions/payment-due',
      cta: 'Open report',
      permission: APP_PERMISSIONS.reports.subscriptions.paymentDue.view,
      points: [
        'Switch between all due subscriptions and overdue-only.',
        'Search by tenant, product, plan, or instance key.',
        'Export the current working view to CSV.'
      ]
    },
    {
      menuKey: 'report-trial-ending',
      eyebrow: 'Subscriptions',
      title: 'Trial ending',
      description:
        'Stay ahead of trial conversion work by tracking subscriptions whose trial window is close to ending.',
      route: '/reports/subscriptions/trial-ending',
      cta: 'Open report',
      permission: APP_PERMISSIONS.reports.subscriptions.trialEnding.view,
      points: [
        'Focus on the next 7, 14, or 30 days.',
        'Spot urgent trials ending in the next 3 days.',
        'Export a clean conversion follow-up list.'
      ]
    },
    {
      menuKey: 'report-near-expiry',
      eyebrow: 'Subscriptions',
      title: 'Near expiry',
      description:
        'Track active, trial, and grace-window subscriptions that are approaching expiry before service is interrupted.',
      route: '/reports/subscriptions/near-expiry',
      cta: 'Open report',
      permission: APP_PERMISSIONS.reports.subscriptions.nearExpiry.view,
      points: [
        'Jump between 7, 15, and 30 day horizons.',
        'See trial, paid-period, and grace-window context.',
        'Export the visible list for commercial follow-up.'
      ]
    },
    {
      menuKey: 'report-renewal-due',
      eyebrow: 'Subscriptions',
      title: 'Renewal due',
      description:
        'Track subscriptions that are approaching renewal or already moving through grace and payment-due states.',
      route: '/reports/subscriptions/renewal-due',
      cta: 'Open report',
      permission: APP_PERMISSIONS.reports.subscriptions.renewalDue.view,
      points: [
        'Jump between 7, 15, and 30 day renewal horizons.',
        'Separate active renewals from payment-due renewals.',
        'Export a targeted renewal collection queue.'
      ]
    },
    {
      menuKey: 'report-amc-expiry',
      eyebrow: 'Subscriptions',
      title: 'AMC expiry',
      description:
        'Track AMC contracts that are approaching expiry so support entitlement and renewal follow-up stay under control.',
      route: '/reports/subscriptions/amc-expiry',
      cta: 'Open report',
      permission: APP_PERMISSIONS.reports.subscriptions.amcExpiry.view,
      points: [
        'Focus on AMC contracts expiring in the next 7, 15, or 30 days.',
        'See tenant, product, plan, and billing-cycle context in one queue.',
        'Export a clean AMC renewal working list.'
      ]
    },
    {
      menuKey: 'report-server-cost-due',
      eyebrow: 'Subscriptions',
      title: 'Server cost due',
      description:
        'Review subscriptions with recurring server or hosting costs coming due across cloud and standalone deployments.',
      route: '/reports/subscriptions/server-cost-due',
      cta: 'Open report',
      permission: APP_PERMISSIONS.reports.subscriptions.serverCostDue.view,
      points: [
        'Track next due dates for optional server billing.',
        'Separate cloud and on-premise hosting lines clearly.',
        'Export a focused infrastructure billing queue.'
      ]
    },
    {
      menuKey: 'report-financial-summary',
      eyebrow: 'Finance',
      title: 'Financial summary',
      description:
        'Give management a compact view of collection performance, outstanding receivables, and payment mix across a date range.',
      route: '/reports/finance/summary',
      cta: 'Open report',
      permission: APP_PERMISSIONS.reports.finance.summary.view,
      points: [
        'Highlights first payments versus renewals.',
        'Includes payment mode and status breakdowns.',
        'Useful for finance reviews and management updates.'
      ]
    },
    {
      menuKey: 'report-collections',
      eyebrow: 'Finance',
      title: 'Collections',
      description:
        'Review payment activity by period, payment mode, and collection status for finance and operational review.',
      route: '/reports/finance/collections',
      cta: 'Open report',
      permission: APP_PERMISSIONS.reports.finance.collections.view,
      points: [
        'Filter by date range, mode, and payment status.',
        'Distinguish first payments from renewals.',
        'Export the current finance working set.'
      ]
    },
    {
      menuKey: 'report-support-charge-pending',
      eyebrow: 'Finance',
      title: 'Support charge pending',
      description:
        'Review incident and chargeable support tickets still waiting for collection before work can move ahead.',
      route: '/reports/finance/support-charge-pending',
      cta: 'Open report',
      permission: APP_PERMISSIONS.reports.finance.supportChargePending.view,
      points: [
        'See pending charge rows ticket by ticket.',
        'Track assigned engineer, reason, and waiting age together.',
        'Export a support-collection follow-up queue.'
      ]
    },
    {
      menuKey: 'report-receivables-aging',
      eyebrow: 'Finance',
      title: 'Receivables aging',
      description:
        'Understand outstanding balances by aging bucket so collection work can be prioritized by risk.',
      route: '/reports/finance/receivables-aging',
      cta: 'Open report',
      permission: APP_PERMISSIONS.reports.finance.receivablesAging.view,
      points: [
        'See current, 0-30, 31-60, 61-90, and 90+ day buckets.',
        'Identify tenants with the highest outstanding exposure.',
        'Export aging snapshots for management review.'
      ]
    },
    {
      menuKey: 'report-tenant-list',
      eyebrow: 'Tenants',
      title: 'Tenant list',
      description:
        'Review tenant master data with subscription footprint, pending-payment exposure, and latest payment activity.',
      route: '/reports/tenants/list',
      cta: 'Open report',
      permission: APP_PERMISSIONS.reports.tenants.list.view,
      points: [
        'Filter by tenant status and commercial health.',
        'See outstanding exposure by tenant at a glance.',
        'Export operational contact and lifecycle context.'
      ]
    },
    {
      menuKey: 'report-audit-log',
      eyebrow: 'System',
      title: 'Audit log',
      description:
        'Review who changed what, when it happened, and the related entity details across the platform audit trail.',
      route: '/reports/system/audit-log',
      cta: 'Open report',
      permission: APP_PERMISSIONS.reports.system.auditLog.view,
      points: [
        'Filter by entity, action, actor, and date range.',
        'Inspect change payloads and metadata without leaving the report.',
        'Export the current visible audit slice for investigation or review.'
      ]
    }
  ] as const;

  private readonly metadataByMenuKey = new Map(this.reportTrackMetadata.map((track) => [track.menuKey, track]));

  constructor() {
    this.navigationApi.load().subscribe({
      error: () => void 0
    });
  }

  protected readonly reportTracks = computed<ReportTrackViewModel[]>(() => {
    const reportModule = this.navigationApi.modules().find((module) => module.moduleKey === 'reports');
    if (reportModule) {
      return reportModule.menus
        .filter((menu) => menu.menuKey !== 'report-center')
        .map((menu) => {
          const metadata = this.metadataByMenuKey.get(menu.menuKey);
          return {
            menuKey: menu.menuKey,
            eyebrow: metadata?.eyebrow ?? 'Reports',
            title: metadata?.title ?? menu.menuName,
            description: metadata?.description ?? menu.description,
            route: menu.route,
            cta: metadata?.cta ?? 'Open report',
            points: metadata?.points ?? []
          };
        });
    }

    return this.reportTrackMetadata
      .filter((track) => this.sessionService.hasPermission(track.permission))
      .map((track) => ({
        menuKey: track.menuKey,
        eyebrow: track.eyebrow,
        title: track.title,
        description: track.description,
        route: track.route,
        cta: track.cta,
        points: track.points
      }));
  });

  protected readonly canOpenReceivablesAging = computed(() =>
    this.reportTracks().some((track) => track.menuKey === 'report-receivables-aging')
  );

  protected readonly nextWave = [
    'Stored procedure-backed report grids that can return your legacy paged JSON envelope where that fits best.',
    'Saved filters, report presets, and role-aware distribution for finance and subscription admins.',
    'Executive trend views for renewals due, payment lag, trial conversions, churn, and tenant growth.',
    'Excel-ready exports, scheduled report distribution, and richer management dashboards.'
  ] as const;

  protected reorderReportTracks(event: CdkDragDrop<ReportTrackViewModel[]>) {
    if (event.previousIndex === event.currentIndex) {
      return;
    }

    const reorderedTracks = [...this.reportTracks()];
    moveItemInArray(reorderedTracks, event.previousIndex, event.currentIndex);

    this.isSavingOrder.set(true);
    this.navigationApi
      .updateModuleOrder('reports', ['report-center', ...reorderedTracks.map((track) => track.menuKey)])
      .pipe(finalize(() => this.isSavingOrder.set(false)))
      .subscribe({
        next: () => {
          this.snackBar.open('Report order updated.', 'Close', { duration: 2400 });
        },
        error: () => {
          this.snackBar.open('Unable to update the report order right now.', 'Close', { duration: 3200 });
        }
      });
  }
}
