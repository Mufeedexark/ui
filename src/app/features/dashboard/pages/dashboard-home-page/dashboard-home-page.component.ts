import { CommonModule, DatePipe } from '@angular/common';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, DestroyRef, TemplateRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { APP_PERMISSIONS } from '../../../../core/auth/app-permissions';
import { SessionService } from '../../../../core/auth/session.service';
import { AppConfigService } from '../../../../core/config/app-config.service';
import { getPaymentPurposeLabel } from '../../../../core/finance/payment-purpose.utils';
import { readApiErrorMessage } from '../../../../core/http/api-error.utils';
import { AmountByCurrency } from '../../../../core/models/amount-by-currency.model';
import { Country, CountryApiService } from '../../../../core/services/country-api.service';
import { MetricCardComponent } from '../../../../shared/ui/metric-card/metric-card.component';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { SearchableSelectComponent } from '../../../../shared/ui/searchable-select/searchable-select.component';
import { toSearchableSelectOptions } from '../../../../shared/ui/searchable-select/searchable-select.utils';
import { DashboardApiService } from '../../data-access/dashboard-api.service';
import { DashboardSummary } from '../../data-access/dashboard.models';

interface DashboardMetricPreference {
  key: string;
  isVisible: boolean;
  displayOrder: number;
}

interface DashboardMetricItem {
  key: string;
  label: string;
  value: string;
  supportingText: string;
  accent: 'brand' | 'success' | 'warning' | 'info';
  permission: string;
  reportPermission?: string;
  route: string | null;
  queryParams?: Record<string, string | number | boolean | undefined> | null;
}

interface DashboardMetricLayoutOption extends DashboardMetricItem {
  isVisible: boolean;
}

type DashboardSectionKey =
  | 'metric-cards'
  | 'currency-breakdown'
  | 'action-required'
  | 'current-operator'
  | 'operational-posture'
  | 'finance-snapshot'
  | 'recent-payments'
  | 'recent-subscriptions'
  | 'risk-accounts'
  | 'report-shortcuts';

interface DashboardSectionPreference {
  key: DashboardSectionKey;
  isVisible: boolean;
  displayOrder: number;
}

interface DashboardSectionDefinition {
  key: DashboardSectionKey;
  label: string;
  supportingText: string;
  span: 'wide' | 'standard';
  defaultOrder: number;
}

interface DashboardSectionLayoutOption extends DashboardSectionDefinition {
  isVisible: boolean;
}

const DASHBOARD_METRIC_LAYOUT_STORAGE_KEY = 'subscription-manager.dashboard.metric-layout';
const DASHBOARD_SECTION_LAYOUT_STORAGE_KEY = 'subscription-manager.dashboard.section-layout';

const DASHBOARD_SECTION_DEFINITIONS: readonly DashboardSectionDefinition[] = [
  {
    key: 'metric-cards',
    label: 'Headline metrics',
    supportingText: 'Top KPI cards such as payment due, collections, and tenant coverage.',
    span: 'wide',
    defaultOrder: 10
  },
  {
    key: 'currency-breakdown',
    label: 'Currency classification',
    supportingText: 'Currency-wise confirmed collections and outstanding receivables.',
    span: 'wide',
    defaultOrder: 20
  },
  {
    key: 'action-required',
    label: 'Action required',
    supportingText: 'Urgent operational reminders and subscription follow-up cards.',
    span: 'standard',
    defaultOrder: 30
  },
  {
    key: 'current-operator',
    label: 'Current operator',
    supportingText: 'Signed-in user, role, and API base information.',
    span: 'standard',
    defaultOrder: 40
  },
  {
    key: 'operational-posture',
    label: 'Operational posture',
    supportingText: 'High-level operational health summary.',
    span: 'standard',
    defaultOrder: 50
  },
  {
    key: 'finance-snapshot',
    label: 'Finance snapshot',
    supportingText: 'Collections and receivables summary figures.',
    span: 'standard',
    defaultOrder: 60
  },
  {
    key: 'recent-payments',
    label: 'Recent collections',
    supportingText: 'Latest payment activity list.',
    span: 'standard',
    defaultOrder: 70
  },
  {
    key: 'recent-subscriptions',
    label: 'Recent subscriptions',
    supportingText: 'Latest subscription onboarding list.',
    span: 'standard',
    defaultOrder: 80
  },
  {
    key: 'risk-accounts',
    label: 'Risk accounts',
    supportingText: 'Tenants needing follow-up based on overdue and expiry pressure.',
    span: 'standard',
    defaultOrder: 90
  },
  {
    key: 'report-shortcuts',
    label: 'Report shortcuts',
    supportingText: 'Quick navigation to permitted reports.',
    span: 'standard',
    defaultOrder: 100
  }
];

@Component({
  selector: 'app-dashboard-home-page',
  standalone: true,
  imports: [
    CommonModule,
    DragDropModule,
    ReactiveFormsModule,
    RouterLink,
    DatePipe,
    MatButtonModule,
    MatCardModule,
    MatDialogModule,
    MatProgressBarModule,
    MetricCardComponent,
    PageHeaderComponent,
    SearchableSelectComponent
  ],
  templateUrl: './dashboard-home-page.component.html',
  styleUrl: './dashboard-home-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DashboardHomePageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dashboardApi = inject(DashboardApiService);
  private readonly countryApi = inject(CountryApiService);
  private readonly filtersDialog = inject(MatDialog);
  protected readonly sessionService = inject(SessionService);
  protected readonly appConfig = inject(AppConfigService);
  protected readonly APP_PERMISSIONS = APP_PERMISSIONS;
  private readonly decimalFormatter = new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0
  });

  protected readonly countryIdControl = new FormControl<number | null>(null);
  protected readonly currencyCodeControl = new FormControl('', { nonNullable: true });
  private readonly filterSelection = signal<{ countryId: number | null; currencyCode: string }>({
    countryId: null,
    currencyCode: ''
  });
  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly summary = signal<DashboardSummary | null>(null);
  protected readonly countries = signal<Country[]>([]);
  protected readonly dashboardMetricLayout = signal<DashboardMetricPreference[]>(this.loadDashboardMetricLayout());
  protected readonly dashboardSectionLayout = signal<DashboardSectionPreference[]>(this.loadDashboardSectionLayout());
  protected readonly currencyOptions = computed(() =>
    Array.from(
      new Set(
        this.countries()
          .map((country) => country.currencyCode)
          .filter((value): value is string => !!value)
      )
    ).sort((left, right) => left.localeCompare(right))
  );
  protected readonly countrySelectOptions = computed(() =>
    toSearchableSelectOptions([
      { value: null, label: 'All countries', searchText: 'all countries' },
      ...this.countries().map((country) => ({
        value: country.id,
        label: country.name,
        hint: country.currencyCode || undefined,
        searchText: `${country.name} ${country.currencyCode ?? ''}`.trim()
      }))
    ])
  );
  protected readonly currencySelectOptions = computed(() =>
    toSearchableSelectOptions([
      { value: '', label: 'All currencies', searchText: 'all currencies' },
      ...this.currencyOptions().map((currency) => ({
        value: currency,
        label: currency,
        searchText: currency
      }))
    ])
  );
  protected readonly selectedCountry = computed(
    () => this.countries().find((country) => country.id === this.filterSelection().countryId) ?? null
  );
  protected readonly selectedCurrencyCode = computed(() => this.filterSelection().currencyCode);
  protected readonly activeFilterCount = computed(() => {
    const selection = this.filterSelection();
    return (selection.countryId !== null ? 1 : 0) + (selection.currencyCode ? 1 : 0);
  });

  protected readonly availableMetrics = computed<DashboardMetricItem[]>(() => {
    const summary = this.summary();

    return [
      {
        key: 'payment-due',
        label: 'Payment due',
        value: `${summary?.paymentPendingCount ?? 0}`,
        supportingText: 'Subscriptions awaiting first payment or renewal collection.',
        accent: 'warning' as const,
        permission: APP_PERMISSIONS.dashboard.paymentDueView,
        reportPermission: APP_PERMISSIONS.reports.subscriptions.paymentDue.view,
        route: '/reports/subscriptions/payment-due'
      },
      {
        key: 'overdue',
        label: 'Overdue subscriptions',
        value: `${summary?.overdueSubscriptionCount ?? 0}`,
        supportingText: 'Subscriptions already past the due date and needing urgent follow-up.',
        accent: 'warning' as const,
        permission: APP_PERMISSIONS.dashboard.overdueView,
        reportPermission: APP_PERMISSIONS.reports.subscriptions.paymentDue.view,
        route: '/reports/subscriptions/payment-due',
        queryParams: { overdueOnly: true }
      },
      {
        key: 'near-expiry',
        label: 'Near expiry (7 days)',
        value: `${summary?.nearExpiryIn7DaysCount ?? 0}`,
        supportingText: 'Subscriptions, trials, or grace windows nearing expiry in the next 7 days.',
        accent: 'brand' as const,
        permission: APP_PERMISSIONS.dashboard.nearExpiryView,
        reportPermission: APP_PERMISSIONS.reports.subscriptions.nearExpiry.view,
        route: '/reports/subscriptions/near-expiry',
        queryParams: { days: 7 }
      },
      {
        key: 'renewal-due',
        label: 'Renewal due (30 days)',
        value: `${summary?.renewalDueIn30DaysCount ?? 0}`,
        supportingText: 'Subscriptions approaching renewal in the next 30 days.',
        accent: 'info' as const,
        permission: APP_PERMISSIONS.dashboard.renewalDueView,
        reportPermission: APP_PERMISSIONS.reports.subscriptions.renewalDue.view,
        route: '/reports/subscriptions/renewal-due',
        queryParams: { days: 30 }
      },
      {
        key: 'amc-expiry',
        label: 'AMC expiry (30 days)',
        value: `${summary?.amcExpiryIn30DaysCount ?? 0}`,
        supportingText: 'AMC coverage windows that need commercial follow-up in the next 30 days.',
        accent: 'info' as const,
        permission: APP_PERMISSIONS.dashboard.amcExpiryView,
        reportPermission: APP_PERMISSIONS.reports.subscriptions.amcExpiry.view,
        route: '/reports/subscriptions/amc-expiry',
        queryParams: { days: 30 }
      },
      {
        key: 'server-cost-due',
        label: 'Server cost due (30 days)',
        value: `${summary?.serverCostDueIn30DaysCount ?? 0}`,
        supportingText: 'Subscriptions with recurring hosting charges due in the next 30 days.',
        accent: 'brand' as const,
        permission: APP_PERMISSIONS.dashboard.serverCostDueView,
        reportPermission: APP_PERMISSIONS.reports.subscriptions.serverCostDue.view,
        route: '/reports/subscriptions/server-cost-due',
        queryParams: { days: 30 }
      },
      {
        key: 'support-charge-pending',
        label: 'Support charges pending',
        value: `${summary?.supportChargePendingCount ?? 0}`,
        supportingText: 'Chargeable support tickets still waiting for collection before work continues.',
        accent: 'warning' as const,
        permission: APP_PERMISSIONS.dashboard.supportChargePendingView,
        reportPermission: APP_PERMISSIONS.reports.finance.supportChargePending.view,
        route: '/reports/finance/support-charge-pending',
        queryParams: null
      },
      {
        key: 'trial-ending',
        label: 'Trials ending soon',
        value: `${summary?.trialEndingIn7DaysCount ?? 0}`,
        supportingText: `${summary?.graceEndingIn3DaysCount ?? 0} payment-due subscriptions have grace periods ending in the next 3 days.`,
        accent: 'warning' as const,
        permission: APP_PERMISSIONS.dashboard.trialEndingView,
        reportPermission: APP_PERMISSIONS.reports.subscriptions.trialEnding.view,
        route: '/reports/subscriptions/trial-ending',
        queryParams: { days: 7 }
      },
      {
        key: 'outstanding-receivables',
        label: 'Outstanding receivables',
        value: this.formatAmount(summary?.outstandingReceivablesAmount ?? 0),
        supportingText: 'Current pending exposure. Currency classification is shown below.',
        accent: 'warning' as const,
        permission: APP_PERMISSIONS.dashboard.outstandingReceivablesView,
        reportPermission: APP_PERMISSIONS.reports.finance.receivablesAging.view,
        route: '/reports/finance/receivables-aging',
        queryParams: null
      },
      {
        key: 'confirmed-collections',
        label: 'Confirmed collections',
        value: this.formatAmount(summary?.confirmedCollectionsAmount ?? 0),
        supportingText: `${summary?.confirmedPaymentCount ?? 0} confirmed collections from ${summary?.paymentRecordCount ?? 0} recorded payments.`,
        accent: 'success' as const,
        permission: APP_PERMISSIONS.dashboard.collectionsView,
        reportPermission: APP_PERMISSIONS.reports.finance.collections.view,
        route: '/reports/finance/collections',
        queryParams: null
      },
      {
        key: 'active-subscriptions',
        label: 'Active subscriptions',
        value: `${summary?.activeSubscriptionCount ?? 0}`,
        supportingText: `${summary?.trialSubscriptionCount ?? 0} trial subscriptions are live right now.`,
        accent: 'brand' as const,
        permission: APP_PERMISSIONS.dashboard.activeSubscriptionsView,
        route: null,
        queryParams: null
      },
      {
        key: 'tenant-coverage',
        label: 'Tenants in service',
        value: `${summary?.activeTenantCount ?? 0}`,
        supportingText: `${summary?.tenantCount ?? 0} total tenants and ${summary?.activeProductCount ?? 0} active products.`,
        accent: 'info' as const,
        permission: APP_PERMISSIONS.dashboard.tenantCoverageView,
        reportPermission: APP_PERMISSIONS.reports.tenants.list.view,
        route: '/reports/tenants/list',
        queryParams: null
      }
    ]
      .filter((metric) => this.sessionService.hasPermission(metric.permission))
      .map((metric) => ({
        ...metric,
        route:
          metric.route && metric.reportPermission && !this.sessionService.hasPermission(metric.reportPermission)
            ? null
            : metric.route
      }));
  });

  protected readonly metrics = computed(() =>
    this.applyDashboardMetricLayout(this.availableMetrics()).filter((metric) =>
      this.isDashboardMetricVisible(metric.key)
    )
  );

  protected readonly dashboardMetricOptions = computed<DashboardMetricLayoutOption[]>(() =>
    this.applyDashboardMetricLayout(this.availableMetrics()).map((metric) => ({
      ...metric,
      isVisible: this.isDashboardMetricVisible(metric.key)
    }))
  );

  protected readonly visibleDashboardMetricCount = computed(
    () => this.dashboardMetricOptions().filter((metric) => metric.isVisible).length
  );

  protected readonly quickActions = computed(() => {
    const actions: Array<{ label: string; route: string }> = [];

    if (this.sessionService.hasPermission(APP_PERMISSIONS.tenants.view)) {
      actions.push({ label: 'Open tenants', route: '/tenants' });
    }

    if (this.sessionService.hasPermission(APP_PERMISSIONS.subscriptions.view)) {
      actions.push({ label: 'Open subscriptions', route: '/subscriptions' });
    }

    if (this.sessionService.hasPermission(APP_PERMISSIONS.plans.view)) {
      actions.push({ label: 'Open plans', route: '/plans' });
    }

    if (this.sessionService.hasPermission(APP_PERMISSIONS.payments.view)) {
      actions.push({ label: 'Open payments', route: '/payments' });
    }

    if (this.sessionService.hasPermission(APP_PERMISSIONS.notifications.view)) {
      actions.push({ label: 'Open reminders', route: '/notifications' });
    }

    if (this.sessionService.isAuthenticated()) {
      actions.push({ label: 'Open account', route: '/users' });
    }

    return actions.slice(0, 4);
  });

  protected readonly attentionItems = computed(() => {
    const summary = this.summary();

    return [
      {
        title: 'Overdue follow-up',
        value: `${summary?.overdueSubscriptionCount ?? 0}`,
        description: 'Subscriptions already past due date and at risk of interruption.',
        permission: APP_PERMISSIONS.dashboard.overdueView,
        reportPermission: APP_PERMISSIONS.reports.subscriptions.paymentDue.view,
        route: '/reports/subscriptions/payment-due',
        queryParams: { overdueOnly: true },
        tone: 'danger' as const
      },
      {
        title: 'Expiring in 7 days',
        value: `${summary?.nearExpiryIn7DaysCount ?? 0}`,
        description: 'Subscriptions, trials, or grace windows ending soon.',
        permission: APP_PERMISSIONS.dashboard.nearExpiryView,
        reportPermission: APP_PERMISSIONS.reports.subscriptions.nearExpiry.view,
        route: '/reports/subscriptions/near-expiry',
        queryParams: { days: 7 },
        tone: 'warning' as const
      },
      {
        title: 'Renewals due in 7 days',
        value: `${summary?.renewalDueIn7DaysCount ?? 0}`,
        description: 'Renewal candidates that need commercial collection work immediately.',
        permission: APP_PERMISSIONS.dashboard.renewalDueView,
        reportPermission: APP_PERMISSIONS.reports.subscriptions.renewalDue.view,
        route: '/reports/subscriptions/renewal-due',
        queryParams: { days: 7 },
        tone: 'warning' as const
      },
      {
        title: 'AMC expiry in 7 days',
        value: `${summary?.amcExpiryIn7DaysCount ?? 0}`,
        description: 'AMC-backed customers nearing support entitlement expiry.',
        permission: APP_PERMISSIONS.dashboard.amcExpiryView,
        reportPermission: APP_PERMISSIONS.reports.subscriptions.amcExpiry.view,
        route: '/reports/subscriptions/amc-expiry',
        queryParams: { days: 7 },
        tone: 'warning' as const
      },
      {
        title: 'Server cost due in 7 days',
        value: `${summary?.serverCostDueIn7DaysCount ?? 0}`,
        description: 'Recurring hosting or infrastructure charges needing near-term billing action.',
        permission: APP_PERMISSIONS.dashboard.serverCostDueView,
        reportPermission: APP_PERMISSIONS.reports.subscriptions.serverCostDue.view,
        route: '/reports/subscriptions/server-cost-due',
        queryParams: { days: 7 },
        tone: 'brand' as const
      },
      {
        title: 'Support charges waiting',
        value: `${summary?.supportChargePendingCount ?? 0}`,
        description: 'Chargeable support tickets blocked until payment is recorded.',
        permission: APP_PERMISSIONS.dashboard.supportChargePendingView,
        reportPermission: APP_PERMISSIONS.reports.finance.supportChargePending.view,
        route: '/reports/finance/support-charge-pending',
        queryParams: null,
        tone: 'danger' as const
      },
      {
        title: 'Trials ending soon',
        value: `${summary?.trialEndingIn7DaysCount ?? 0}`,
        description: 'Trial subscriptions that should be converted or followed up now.',
        permission: APP_PERMISSIONS.dashboard.trialEndingView,
        reportPermission: APP_PERMISSIONS.reports.subscriptions.trialEnding.view,
        route: '/reports/subscriptions/trial-ending',
        queryParams: { days: 7 },
        tone: 'brand' as const
      },
      {
        title: 'Grace ending in 3 days',
        value: `${summary?.graceEndingIn3DaysCount ?? 0}`,
        description: 'Payment-due subscriptions close to their final grace window.',
        permission: APP_PERMISSIONS.dashboard.graceEndingView,
        reportPermission: APP_PERMISSIONS.reports.subscriptions.nearExpiry.view,
        route: '/reports/subscriptions/near-expiry',
        queryParams: { days: 7 },
        tone: 'danger' as const
      }
    ]
      .filter((item) => this.sessionService.hasPermission(item.permission))
      .map((item) => ({
        ...item,
        route: this.sessionService.hasPermission(item.reportPermission) ? item.route : null
      }));
  });

  protected readonly operationalHighlights = computed(() => {
    if (!this.sessionService.hasPermission(APP_PERMISSIONS.dashboard.operationalPostureView)) {
      return [];
    }

    const summary = this.summary();
    return [
      `${summary?.planCount ?? 0} plans configured across ${summary?.productCount ?? 0} products.`,
      `${summary?.subscriptionCount ?? 0} subscriptions are under active lifecycle management.`,
      `${summary?.paymentPendingCount ?? 0} subscriptions still need payment follow-up, including ${summary?.overdueSubscriptionCount ?? 0} already overdue.`,
      `${summary?.renewalDueIn30DaysCount ?? 0} renewals are approaching within 30 days, with ${summary?.renewalDueIn7DaysCount ?? 0} due very soon.`,
      `${summary?.amcExpiryIn30DaysCount ?? 0} AMC contracts and ${summary?.serverCostDueIn30DaysCount ?? 0} server-cost lines need attention within 30 days.`,
      `${summary?.nearExpiryIn30DaysCount ?? 0} subscriptions are approaching expiry in the next 30 days.`,
      `${summary?.userCount ?? 0} internal admin accounts are configured, with ${summary?.activeUserCount ?? 0} currently active.`
    ];
  });

  protected readonly financeHighlights = computed(() => {
    if (!this.sessionService.hasPermission(APP_PERMISSIONS.dashboard.financeSnapshotView)) {
      return [];
    }

    const summary = this.summary();

    return [
      {
        label: 'Confirmed collection value',
        value: this.formatAmount(summary?.confirmedCollectionsAmount ?? 0),
        hint: 'Total confirmed collection value. Currency classification is shown separately.'
      },
      {
        label: 'Outstanding receivables',
        value: this.formatAmount(summary?.outstandingReceivablesAmount ?? 0),
        hint: 'Total pending exposure. Currency classification is shown separately.'
      },
      {
        label: 'Confirmed payments',
        value: `${summary?.confirmedPaymentCount ?? 0}`,
        hint: `${summary?.paymentRecordCount ?? 0} total payment records captured.`
      },
      {
        label: 'Active tenants',
        value: `${summary?.activeTenantCount ?? 0}`,
        hint: 'Commercial coverage currently in service.'
      },
      {
        label: 'Pending support charges',
        value: `${summary?.supportChargePendingCount ?? 0}`,
        hint: 'Chargeable support tickets still waiting for payment confirmation.'
      }
    ];
  });

  protected readonly canViewCollectionBreakdown = computed(() =>
    this.sessionService.hasPermission(
      APP_PERMISSIONS.dashboard.collectionsView,
      APP_PERMISSIONS.dashboard.financeSnapshotView
    )
  );

  protected readonly canViewOutstandingBreakdown = computed(() =>
    this.sessionService.hasPermission(
      APP_PERMISSIONS.dashboard.outstandingReceivablesView,
      APP_PERMISSIONS.dashboard.financeSnapshotView
    )
  );

  protected readonly currencyBreakdownRows = computed(() => {
    const summary = this.summary();
    const rows = new Map<string, { currencyCode: string; confirmedAmount: number; outstandingAmount: number }>();

    if (this.canViewCollectionBreakdown()) {
      this.mergeCurrencyAmounts(rows, summary?.confirmedCollectionsByCurrency ?? [], 'confirmedAmount');
    }

    if (this.canViewOutstandingBreakdown()) {
      this.mergeCurrencyAmounts(rows, summary?.outstandingReceivablesByCurrency ?? [], 'outstandingAmount');
    }

    return Array.from(rows.values()).sort((left, right) => left.currencyCode.localeCompare(right.currencyCode));
  });

  private readonly allReportShortcuts = [
    {
      title: 'Payment due report',
      description: 'Track initial and renewal collections that are still pending.',
      route: '/reports/subscriptions/payment-due',
      permission: APP_PERMISSIONS.reports.subscriptions.paymentDue.view,
      queryParams: null
    },
    {
      title: 'Near expiry report',
      description: 'Prioritize renewals, trial conversion, and grace-window follow-up.',
      route: '/reports/subscriptions/near-expiry',
      permission: APP_PERMISSIONS.reports.subscriptions.nearExpiry.view,
      queryParams: { days: 7 }
    },
    {
      title: 'Trial ending report',
      description: 'Focus on trial conversion work before access windows close.',
      route: '/reports/subscriptions/trial-ending',
      permission: APP_PERMISSIONS.reports.subscriptions.trialEnding.view,
      queryParams: { days: 7 }
    },
    {
      title: 'Renewal due report',
      description: 'Keep upcoming renewals visible for commercial and finance follow-up.',
      route: '/reports/subscriptions/renewal-due',
      permission: APP_PERMISSIONS.reports.subscriptions.renewalDue.view,
      queryParams: { days: 30 }
    },
    {
      title: 'AMC expiry report',
      description: 'Track AMC coverage expiries before support entitlement lapses.',
      route: '/reports/subscriptions/amc-expiry',
      permission: APP_PERMISSIONS.reports.subscriptions.amcExpiry.view,
      queryParams: { days: 30 }
    },
    {
      title: 'Server cost due report',
      description: 'Review upcoming recurring hosting costs by subscription.',
      route: '/reports/subscriptions/server-cost-due',
      permission: APP_PERMISSIONS.reports.subscriptions.serverCostDue.view,
      queryParams: { days: 30 }
    },
    {
      title: 'Collections report',
      description: 'Audit payment activity by date range, mode, and operational status.',
      route: '/reports/finance/collections',
      permission: APP_PERMISSIONS.reports.finance.collections.view,
      queryParams: null
    },
    {
      title: 'Support charge pending',
      description: 'Follow up on incident and chargeable support tickets waiting for collection.',
      route: '/reports/finance/support-charge-pending',
      permission: APP_PERMISSIONS.reports.finance.supportChargePending.view,
      queryParams: null
    },
    {
      title: 'Receivables aging',
      description: 'Review outstanding balances by age to guide collection escalation.',
      route: '/reports/finance/receivables-aging',
      permission: APP_PERMISSIONS.reports.finance.receivablesAging.view,
      queryParams: null
    },
    {
      title: 'Tenant list report',
      description: 'Audit tenant coverage, contacts, and payment exposure by account.',
      route: '/reports/tenants/list',
      permission: APP_PERMISSIONS.reports.tenants.list.view,
      queryParams: null
    }
  ] as const;

  protected readonly reportShortcuts = computed(() =>
    this.allReportShortcuts.filter((item) => this.sessionService.hasPermission(item.permission))
  );

  protected readonly recentPayments = computed(() =>
    this.sessionService.hasPermission(APP_PERMISSIONS.dashboard.recentPaymentsView)
      ? this.summary()?.recentPayments ?? []
      : []
  );
  protected readonly recentSubscriptions = computed(() =>
    this.sessionService.hasPermission(APP_PERMISSIONS.dashboard.recentSubscriptionsView)
      ? this.summary()?.recentSubscriptions ?? []
      : []
  );
  protected readonly topRiskTenants = computed(() =>
    this.sessionService.hasPermission(APP_PERMISSIONS.dashboard.riskTenantsView)
      ? this.summary()?.topRiskTenants ?? []
      : []
  );

  protected readonly dashboardSectionOptions = computed<DashboardSectionLayoutOption[]>(() =>
    this.applyDashboardSectionLayout(
      DASHBOARD_SECTION_DEFINITIONS.filter((section) => this.isDashboardSectionAvailable(section.key))
    ).map((section) => ({
      ...section,
      isVisible: this.isDashboardSectionVisible(section.key)
    }))
  );

  protected readonly dashboardSections = computed(() =>
    this.dashboardSectionOptions().filter((section) => section.isVisible)
  );

  protected readonly visibleDashboardSectionCount = computed(
    () => this.dashboardSectionOptions().filter((section) => section.isVisible).length
  );

  constructor() {
    const countryIdParam = this.route.snapshot.queryParamMap.get('countryId');
    const currencyCodeParam = this.route.snapshot.queryParamMap.get('currencyCode');

    if (countryIdParam && !Number.isNaN(Number(countryIdParam))) {
      this.countryIdControl.setValue(Number(countryIdParam), { emitEvent: false });
    }

    if (currencyCodeParam) {
      this.currencyCodeControl.setValue(currencyCodeParam, { emitEvent: false });
    }

    this.syncFilterSelection();

    this.countryIdControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((countryId) => {
      const country = this.countries().find((candidate) => candidate.id === countryId);
      if (country && !this.currencyCodeControl.value) {
        this.currencyCodeControl.setValue(country.currencyCode, { emitEvent: false });
      }

      this.syncFilterSelection();
    });

    this.currencyCodeControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.syncFilterSelection();
    });

    this.loadCountries();
    this.loadSummary();
  }

  protected trackRecentSubscription = (_index: number, item: NonNullable<DashboardSummary['recentSubscriptions']>[number]) =>
    item.subscriptionId;

  protected trackRiskTenant = (_index: number, item: NonNullable<DashboardSummary['topRiskTenants']>[number]) =>
    item.tenantId;

  protected refresh() {
    this.loadSummary();
  }

  protected openFiltersDialog(template: TemplateRef<unknown>) {
    this.filtersDialog.open(template, {
      width: 'min(34rem, calc(100vw - 2rem))',
      maxWidth: 'calc(100vw - 2rem)',
      panelClass: 'dashboard-filter-dialog-panel',
      autoFocus: 'first-tabbable',
      restoreFocus: true
    });
  }

  protected openDashboardLayoutDialog(template: TemplateRef<unknown>) {
    this.filtersDialog.open(template, {
      width: 'min(62rem, calc(100vw - 2rem))',
      maxWidth: 'calc(100vw - 2rem)',
      panelClass: 'dashboard-layout-dialog-panel',
      autoFocus: 'first-tabbable',
      restoreFocus: true
    });
  }

  protected applyFilters() {
    this.syncFilterSelection();

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        countryId: this.countryIdControl.value ?? null,
        currencyCode: this.currencyCodeControl.value || null
      },
      queryParamsHandling: 'merge'
    });

    this.loadSummary();
    this.filtersDialog.closeAll();
  }

  protected clearFilters() {
    this.countryIdControl.setValue(null, { emitEvent: false });
    this.currencyCodeControl.setValue('', { emitEvent: false });
    this.syncFilterSelection();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        countryId: null,
        currencyCode: null
      },
      queryParamsHandling: 'merge'
    });
    this.loadSummary();
    this.filtersDialog.closeAll();
  }

  protected toggleDashboardMetric(metricKey: string, isVisible: boolean) {
    const preferences = this.buildDashboardMetricPreferences(this.availableMetrics()).map((preference) =>
      preference.key === metricKey
        ? {
            ...preference,
            isVisible
          }
        : preference
    );

    this.setDashboardMetricLayout(preferences);
  }

  protected reorderDashboardMetric(event: CdkDragDrop<DashboardMetricLayoutOption[]>): void;
  protected reorderDashboardMetric(event: CdkDragDrop<DashboardMetricItem[]>): void;
  protected reorderDashboardMetric(event: CdkDragDrop<any[]>) {
    if (event.previousIndex === event.currentIndex) {
      return;
    }

    const reorderedKeys = (event.container.data as Array<Pick<DashboardMetricItem, 'key'>>).map((metric) => metric.key);
    moveItemInArray(reorderedKeys, event.previousIndex, event.currentIndex);

    const currentPreferences = this.buildDashboardMetricPreferences(this.dashboardMetricOptions());
    const preferenceLookup = new Map(currentPreferences.map((preference) => [preference.key, preference]));
    const reorderedKeySet = new Set(reorderedKeys);
    const nextPreferences = [
      ...reorderedKeys.map((key) => preferenceLookup.get(key)).filter((item): item is DashboardMetricPreference => !!item),
      ...currentPreferences.filter((preference) => !reorderedKeySet.has(preference.key))
    ];

    this.setDashboardMetricLayout(
      nextPreferences.map((preference, index) => ({
        ...preference,
        displayOrder: (index + 1) * 10
      }))
    );
  }

  protected toggleDashboardSection(sectionKey: DashboardSectionKey, isVisible: boolean) {
    const preferences = this.buildDashboardSectionPreferences(this.dashboardSectionOptions()).map((preference) =>
      preference.key === sectionKey
        ? {
            ...preference,
            isVisible
          }
        : preference
    );

    this.setDashboardSectionLayout(preferences);
  }

  protected reorderDashboardSection(event: CdkDragDrop<DashboardSectionLayoutOption[]>): void;
  protected reorderDashboardSection(event: CdkDragDrop<DashboardSectionDefinition[]>): void;
  protected reorderDashboardSection(event: CdkDragDrop<any[]>) {
    if (event.previousIndex === event.currentIndex) {
      return;
    }

    const reorderedKeys = (event.container.data as Array<Pick<DashboardSectionDefinition, 'key'>>).map(
      (section) => section.key
    );
    moveItemInArray(reorderedKeys, event.previousIndex, event.currentIndex);

    const currentPreferences = this.buildDashboardSectionPreferences(this.dashboardSectionOptions());
    const preferenceLookup = new Map(currentPreferences.map((preference) => [preference.key, preference]));
    const reorderedKeySet = new Set(reorderedKeys);
    const nextPreferences = [
      ...reorderedKeys.map((key) => preferenceLookup.get(key)).filter((item): item is DashboardSectionPreference => !!item),
      ...currentPreferences.filter((preference) => !reorderedKeySet.has(preference.key))
    ];

    this.setDashboardSectionLayout(
      nextPreferences.map((preference, index) => ({
        ...preference,
        displayOrder: (index + 1) * 10
      }))
    );
  }

  protected resetDashboardLayout() {
    this.setDashboardMetricLayout([]);
    this.setDashboardSectionLayout([]);
  }

  protected closeDashboardDialogs() {
    this.filtersDialog.closeAll();
  }

  private loadCountries() {
    this.countryApi
      .getActive()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (countries) => {
          this.countries.set(countries);
        },
        error: () => {
          this.countries.set([]);
        }
      });
  }

  private loadSummary() {
    this.isLoading.set(true);
    this.errorMessage.set('');
    const selection = this.filterSelection();

    this.dashboardApi
      .getSummary({
        countryId: selection.countryId ?? undefined,
        currencyCode: selection.currencyCode || undefined
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load dashboard summary.');
          }

          this.summary.set(response.data);
        },
        error: (error: unknown) => {
          this.errorMessage.set(readApiErrorMessage(error, 'Unable to load dashboard summary.'));
        }
      });
  }

  protected formatAmount(amount: number) {
    return this.decimalFormatter.format(amount);
  }

  protected getPaymentPurposeLabel(paymentPurpose: string) {
    return getPaymentPurposeLabel(paymentPurpose);
  }

  private syncFilterSelection() {
    this.filterSelection.set({
      countryId: this.countryIdControl.value ?? null,
      currencyCode: this.currencyCodeControl.value || ''
    });
  }

  private mergeCurrencyAmounts(
    rows: Map<string, { currencyCode: string; confirmedAmount: number; outstandingAmount: number }>,
    amounts: AmountByCurrency[],
    field: 'confirmedAmount' | 'outstandingAmount'
  ) {
    amounts.forEach((item) => {
      const currencyCode = item.currencyCode || 'N/A';
      const row = rows.get(currencyCode) ?? {
        currencyCode,
        confirmedAmount: 0,
        outstandingAmount: 0
      };

      row[field] += item.amount;
      rows.set(currencyCode, row);
    });
  }

  private applyDashboardMetricLayout(metrics: DashboardMetricItem[]) {
    const preferences = this.buildDashboardMetricPreferences(metrics);
    const orderLookup = new Map(preferences.map((preference) => [preference.key, preference.displayOrder]));

    return [...metrics].sort(
      (left, right) =>
        (orderLookup.get(left.key) ?? 500) - (orderLookup.get(right.key) ?? 500) ||
        left.label.localeCompare(right.label)
    );
  }

  private buildDashboardMetricPreferences(metrics: DashboardMetricItem[]) {
    const existingPreferences = new Map(this.dashboardMetricLayout().map((preference) => [preference.key, preference]));

    return metrics
      .map((metric, index) => {
        const existing = existingPreferences.get(metric.key);
        return {
          key: metric.key,
          isVisible: existing?.isVisible ?? true,
          displayOrder: existing?.displayOrder ?? (index + 1) * 10
        };
      })
      .sort((left, right) => left.displayOrder - right.displayOrder || left.key.localeCompare(right.key));
  }

  private isDashboardMetricVisible(metricKey: string) {
    return this.dashboardMetricLayout().find((preference) => preference.key === metricKey)?.isVisible ?? true;
  }

  private applyDashboardSectionLayout(sections: readonly DashboardSectionDefinition[]) {
    const preferences = this.buildDashboardSectionPreferences(sections);
    const orderLookup = new Map(preferences.map((preference) => [preference.key, preference.displayOrder]));

    return [...sections].sort(
      (left, right) =>
        (orderLookup.get(left.key) ?? left.defaultOrder) - (orderLookup.get(right.key) ?? right.defaultOrder) ||
        left.defaultOrder - right.defaultOrder
    );
  }

  private buildDashboardSectionPreferences(sections: readonly DashboardSectionDefinition[]) {
    const existingPreferences = new Map(this.dashboardSectionLayout().map((preference) => [preference.key, preference]));

    return sections
      .map((section) => {
        const existing = existingPreferences.get(section.key);
        return {
          key: section.key,
          isVisible: existing?.isVisible ?? true,
          displayOrder: existing?.displayOrder ?? section.defaultOrder
        };
      })
      .sort((left, right) => left.displayOrder - right.displayOrder || left.key.localeCompare(right.key));
  }

  private isDashboardSectionAvailable(sectionKey: DashboardSectionKey) {
    switch (sectionKey) {
      case 'metric-cards':
        return this.availableMetrics().length > 0;
      case 'currency-breakdown':
        return this.currencyBreakdownRows().length > 0;
      case 'action-required':
        return this.attentionItems().length > 0;
      case 'current-operator':
        return this.sessionService.isAuthenticated();
      case 'operational-posture':
        return this.operationalHighlights().length > 0;
      case 'finance-snapshot':
        return this.financeHighlights().length > 0;
      case 'recent-payments':
        return (
          this.recentPayments().length > 0 ||
          this.sessionService.hasPermission(APP_PERMISSIONS.dashboard.recentPaymentsView)
        );
      case 'recent-subscriptions':
        return (
          this.recentSubscriptions().length > 0 ||
          this.sessionService.hasPermission(APP_PERMISSIONS.dashboard.recentSubscriptionsView)
        );
      case 'risk-accounts':
        return (
          this.topRiskTenants().length > 0 ||
          this.sessionService.hasPermission(APP_PERMISSIONS.dashboard.riskTenantsView)
        );
      case 'report-shortcuts':
        return this.reportShortcuts().length > 0;
    }
  }

  private isDashboardSectionVisible(sectionKey: DashboardSectionKey) {
    return this.dashboardSectionLayout().find((preference) => preference.key === sectionKey)?.isVisible ?? true;
  }

  private loadDashboardMetricLayout() {
    if (typeof localStorage === 'undefined') {
      return [];
    }

    try {
      const rawValue = localStorage.getItem(DASHBOARD_METRIC_LAYOUT_STORAGE_KEY);
      if (!rawValue) {
        return [];
      }

      const parsed = JSON.parse(rawValue) as DashboardMetricPreference[];
      return Array.isArray(parsed)
        ? parsed.filter((item) => item.key && Number.isFinite(item.displayOrder))
        : [];
    } catch {
      return [];
    }
  }

  private setDashboardMetricLayout(preferences: DashboardMetricPreference[]) {
    this.dashboardMetricLayout.set(preferences);

    if (typeof localStorage === 'undefined') {
      return;
    }

    if (preferences.length === 0) {
      localStorage.removeItem(DASHBOARD_METRIC_LAYOUT_STORAGE_KEY);
      return;
    }

    localStorage.setItem(DASHBOARD_METRIC_LAYOUT_STORAGE_KEY, JSON.stringify(preferences));
  }

  private loadDashboardSectionLayout() {
    if (typeof localStorage === 'undefined') {
      return [];
    }

    try {
      const rawValue = localStorage.getItem(DASHBOARD_SECTION_LAYOUT_STORAGE_KEY);
      if (!rawValue) {
        return [];
      }

      const parsed = JSON.parse(rawValue) as DashboardSectionPreference[];
      const knownKeys = new Set(DASHBOARD_SECTION_DEFINITIONS.map((section) => section.key));
      return Array.isArray(parsed)
        ? parsed
            .filter((item) => knownKeys.has(item.key) && Number.isFinite(item.displayOrder))
            .map((item) => ({
              key: item.key,
              isVisible: item.isVisible ?? true,
              displayOrder: item.displayOrder
            }))
        : [];
    } catch {
      return [];
    }
  }

  private setDashboardSectionLayout(preferences: DashboardSectionPreference[]) {
    this.dashboardSectionLayout.set(preferences);

    if (typeof localStorage === 'undefined') {
      return;
    }

    if (preferences.length === 0) {
      localStorage.removeItem(DASHBOARD_SECTION_LAYOUT_STORAGE_KEY);
      return;
    }

    localStorage.setItem(DASHBOARD_SECTION_LAYOUT_STORAGE_KEY, JSON.stringify(preferences));
  }
}
