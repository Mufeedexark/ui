import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { debounceTime, distinctUntilChanged, finalize, forkJoin } from 'rxjs';

import { readApiErrorMessage } from '../../../../core/http/api-error.utils';
import { PlanCatalogService, PlanLookupItem } from '../../../../core/services/plan-catalog.service';
import { ProductCatalogService, ProductLookupItem } from '../../../../core/services/product-catalog.service';
import { TenantDirectoryService, TenantLookupItem } from '../../../../core/services/tenant-directory.service';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { SearchableSelectComponent } from '../../../../shared/ui/searchable-select/searchable-select.component';
import { toSearchableSelectOptions } from '../../../../shared/ui/searchable-select/searchable-select.utils';
import {
  SubscriptionAnalysis,
  SubscriptionAnalysisInsight,
  SubscriptionAnalysisLookupItem,
  SubscriptionAnalysisMonthlyActivity,
  SubscriptionAnalysisPayment,
  SubscriptionAnalysisPurposeAmount,
  SubscriptionAnalysisSupportTicket
} from '../../data-access/subscription.models';
import { SubscriptionApiService } from '../../data-access/subscription-api.service';

@Component({
  selector: 'app-subscription-analysis-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatSnackBarModule,
    MatTooltipModule,
    PageHeaderComponent,
    SearchableSelectComponent
  ],
  templateUrl: './subscription-analysis-page.component.html',
  styleUrl: './subscription-analysis-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubscriptionAnalysisPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  private readonly subscriptionApi = inject(SubscriptionApiService);
  private readonly tenantDirectory = inject(TenantDirectoryService);
  private readonly productCatalog = inject(ProductCatalogService);
  private readonly planCatalog = inject(PlanCatalogService);

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly tenantIdControl = new FormControl<number | null>(null);
  protected readonly productIdControl = new FormControl<number | null>(null);
  protected readonly planIdControl = new FormControl<number | null>(null);

  protected readonly tenants = signal<TenantLookupItem[]>([]);
  protected readonly products = signal<ProductLookupItem[]>([]);
  protected readonly plans = signal<PlanLookupItem[]>([]);
  protected readonly candidates = signal<SubscriptionAnalysisLookupItem[]>([]);
  protected readonly candidateTotalCount = signal(0);
  protected readonly selectedSubscriptionId = signal<number | null>(null);
  protected readonly analysis = signal<SubscriptionAnalysis | null>(null);
  protected readonly isLookupLoading = signal(false);
  protected readonly isSelectorLoading = signal(false);
  protected readonly isAnalysisLoading = signal(false);
  protected readonly selectorErrorMessage = signal('');
  protected readonly analysisErrorMessage = signal('');

  protected readonly filteredPlans = computed(() => {
    const productId = this.productIdControl.value;
    return productId
      ? this.plans().filter((plan) => plan.productId === productId)
      : this.plans();
  });

  protected readonly tenantOptions = computed(() =>
    toSearchableSelectOptions([
      { value: null, label: 'All tenants', searchText: 'all tenants' },
      ...this.tenants().map((tenant) => ({
        value: tenant.id,
        label: tenant.tenantName,
        hint: tenant.countryName || undefined,
        searchText: `${tenant.tenantName} ${tenant.legalName} ${tenant.contactPerson} ${tenant.email}`.trim()
      }))
    ])
  );

  protected readonly productOptions = computed(() =>
    toSearchableSelectOptions([
      { value: null, label: 'All products', searchText: 'all products' },
      ...this.products().map((product) => ({
        value: product.id,
        label: product.productName,
        hint: product.productCode || undefined,
        searchText: `${product.productName} ${product.productCode}`.trim()
      }))
    ])
  );

  protected readonly planOptions = computed(() =>
    toSearchableSelectOptions([
      { value: null, label: 'All plans', searchText: 'all plans' },
      ...this.filteredPlans().map((plan) => ({
        value: plan.id,
        label: plan.planName,
        hint: `${plan.planCode} • ${this.formatBillingCycle(plan.billingCycle, plan.billingCycleInMonths)}`,
        searchText: `${plan.planName} ${plan.planCode} ${plan.productName}`.trim()
      }))
    ])
  );

  protected readonly selectedCandidate = computed(() =>
    this.candidates().find((candidate) => candidate.id === this.selectedSubscriptionId()) ?? null
  );
  protected readonly hasSelection = computed(() => !!this.selectedSubscriptionId());
  protected readonly purposeTotalAmount = computed(() =>
    this.analysis()?.paymentPurposeBreakdown.reduce((total, item) => total + item.amount, 0) ?? 0
  );
  protected readonly purposeMaxAmount = computed(() =>
    Math.max(...(this.analysis()?.paymentPurposeBreakdown.map((item) => item.amount) ?? [0]), 0)
  );
  protected readonly activityMaxCount = computed(() =>
    Math.max(...(this.analysis()?.monthlyActivity.flatMap((item) => [item.paymentCount, item.supportTicketCount]) ?? [0]), 0)
  );
  protected readonly incidentComparison = computed(() => {
    const currentAnalysis = this.analysis();
    if (!currentAnalysis || currentAnalysis.subscription.supportCoverageMode !== 'Incident') {
      return null;
    }

    return {
      amcAmount: currentAnalysis.subscription.amcAmount ?? 0,
      incidentExposure: currentAnalysis.support.incidentChargesCollectedAmount + currentAnalysis.support.incidentChargesPendingAmount,
      currency: currentAnalysis.subscription.currency
    };
  });

  constructor() {
    this.initializeFromRoute();
    this.loadLookups();
    this.loadCandidates(true);

    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.handleFiltersChanged());

    this.tenantIdControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.handleFiltersChanged());

    this.productIdControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((productId) => {
        const currentPlanId = this.planIdControl.value;
        if (currentPlanId && !this.plans().some((plan) => plan.id === currentPlanId && (!productId || plan.productId === productId))) {
          this.planIdControl.setValue(null, { emitEvent: false });
        }

        this.handleFiltersChanged();
      });

    this.planIdControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.handleFiltersChanged());
  }

  protected refresh() {
    this.loadCandidates(true, true);
    const selectedId = this.selectedSubscriptionId();
    if (selectedId) {
      this.loadAnalysis(selectedId, true);
    }
  }

  protected selectCandidate(candidate: SubscriptionAnalysisLookupItem) {
    if (this.selectedSubscriptionId() === candidate.id && this.analysis()) {
      return;
    }

    this.selectedSubscriptionId.set(candidate.id);
    this.persistQueryParams();
    this.loadAnalysis(candidate.id);
  }

  protected clearFilters() {
    this.searchControl.setValue('', { emitEvent: false });
    this.tenantIdControl.setValue(null, { emitEvent: false });
    this.productIdControl.setValue(null, { emitEvent: false });
    this.planIdControl.setValue(null, { emitEvent: false });
    this.handleFiltersChanged();
  }

  protected formatAmount(value: number | null | undefined, currency?: string | null) {
    if (value === null || value === undefined) {
      return '0';
    }

    const formatted = new Intl.NumberFormat(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);

    return currency ? `${formatted} ${currency}` : formatted;
  }

  protected formatCompactAmount(value: number | null | undefined, currency?: string | null) {
    if (value === null || value === undefined) {
      return currency ? `0 ${currency}` : '0';
    }

    const formatted = new Intl.NumberFormat(undefined, {
      maximumFractionDigits: 2
    }).format(value);

    return currency ? `${formatted} ${currency}` : formatted;
  }

  protected formatCurrencySummary(items: readonly { currencyCode: string; amount: number }[]) {
    if (!items.length) {
      return '0';
    }

    return items.map((item) => this.formatCompactAmount(item.amount, item.currencyCode)).join(' | ');
  }

  protected formatDateOnly(value?: string | null) {
    if (!value) {
      return 'Not set';
    }

    return value;
  }

  protected formatDateTime(value?: string | null) {
    if (!value) {
      return 'Not recorded';
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
  }

  protected formatCommercialModel(value: string) {
    return value === 'OneTime' ? 'One-time' : 'Recurring subscription';
  }

  protected formatCodeLabel(value: string) {
    return value
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/[-_]+/g, ' ')
      .trim();
  }

  protected resolveToneClass(tone: string | null | undefined) {
    return `analysis-pill--${tone || 'neutral'}`;
  }

  protected getSubscriptionStatusHint(status: string) {
    switch (status) {
      case 'Active':
        return 'The subscription is currently active and usable.';
      case 'Trial':
        return 'The subscription is running under a trial window.';
      case 'WaitingForPayment':
        return 'Activation is waiting for payment confirmation.';
      case 'PaymentDue':
        return 'A renewal or scheduled payment is currently due.';
      case 'Suspended':
        return 'Access is suspended until the required action is completed.';
      case 'Cancelled':
        return 'The subscription has been cancelled.';
      case 'Expired':
        return 'The subscription period has ended.';
      default:
        return 'Current lifecycle status of this subscription.';
    }
  }

  protected getCommercialModelHint(model: string) {
    return model === 'OneTime'
      ? 'This is a one-time commercial sale. Ongoing follow-up comes from AMC, support, or server billing if configured.'
      : 'This subscription is billed periodically and can affect license access if dues are not settled.';
  }

  protected getSupportBadgeLabel(status: string, mode: string) {
    switch (status) {
      case 'Subscription Included':
        return 'Included Support';
      case 'AMC Active':
        return 'AMC Active';
      case 'AMC Expired':
        return 'AMC Expired';
      case 'AMC Not Configured':
        return 'AMC Setup Required';
      case 'Incident Based':
        return 'Incident Support';
      default:
        return mode === 'AMC'
          ? 'AMC Support'
          : mode === 'Incident'
            ? 'Incident Support'
            : 'Included Support';
    }
  }

  protected getSupportBadgeHint(status: string, mode: string) {
    switch (status) {
      case 'Subscription Included':
        return 'Support is covered through the recurring subscription entitlement.';
      case 'AMC Active':
        return 'AMC is currently valid, so support can proceed under AMC coverage.';
      case 'AMC Expired':
        return 'AMC has expired. New support work should be restricted or charged until AMC is renewed.';
      case 'AMC Not Configured':
        return 'AMC support mode is selected, but the AMC validity period is not yet established.';
      case 'Incident Based':
        return 'Support is not covered in advance and should be handled as chargeable incident support.';
      default:
        return mode === 'AMC'
          ? 'Support is expected to be covered through AMC.'
          : mode === 'Incident'
            ? 'Support is handled incident by incident.'
            : 'Support is included through the subscription entitlement.';
    }
  }

  protected getSupportBadgeTone(status: string, mode: string) {
    switch (status) {
      case 'AMC Expired':
        return 'danger';
      case 'AMC Not Configured':
        return 'warning';
      case 'Subscription Included':
      case 'AMC Active':
        return 'success';
      case 'Incident Based':
        return 'info';
      default:
        return mode === 'AMC'
          ? 'warning'
          : mode === 'Incident'
            ? 'info'
            : 'success';
    }
  }

  protected getPurposeWidth(item: SubscriptionAnalysisPurposeAmount) {
    const max = this.purposeMaxAmount();
    if (!max) {
      return '0%';
    }

    return `${Math.max(8, (item.amount / max) * 100)}%`;
  }

  protected getPurposeShare(item: SubscriptionAnalysisPurposeAmount) {
    const total = this.purposeTotalAmount();
    if (!total) {
      return 0;
    }

    return Math.round((item.amount / total) * 100);
  }

  protected getActivityHeight(value: number) {
    const max = this.activityMaxCount();
    if (!max) {
      return '0.35rem';
    }

    return `${Math.max(0.35, (value / max) * 5.6)}rem`;
  }

  protected openSubscriptionWorkspace() {
    const selectedId = this.selectedSubscriptionId();
    if (!selectedId) {
      return;
    }

    void this.router.navigate(['/subscriptions'], { queryParams: { subscriptionId: selectedId } });
  }

  private initializeFromRoute() {
    const query = this.route.snapshot.queryParamMap;
    const subscriptionId = this.parseNumber(query.get('subscriptionId'));
    const tenantId = this.parseNumber(query.get('tenantId'));
    const productId = this.parseNumber(query.get('productId'));
    const planId = this.parseNumber(query.get('planId'));
    const searchTerm = query.get('searchTerm')?.trim() ?? '';

    this.selectedSubscriptionId.set(subscriptionId);
    this.searchControl.setValue(searchTerm, { emitEvent: false });
    this.tenantIdControl.setValue(tenantId, { emitEvent: false });
    this.productIdControl.setValue(productId, { emitEvent: false });
    this.planIdControl.setValue(planId, { emitEvent: false });

    if (subscriptionId) {
      this.loadAnalysis(subscriptionId);
    }
  }

  private loadLookups() {
    this.isLookupLoading.set(true);

    forkJoin({
      tenants: this.tenantDirectory.getTenants(),
      products: this.productCatalog.getActiveProducts(),
      plans: this.planCatalog.getActivePlans()
    })
      .pipe(finalize(() => this.isLookupLoading.set(false)))
      .subscribe({
        next: ({ tenants, products, plans }) => {
          this.tenants.set(tenants);
          this.products.set(products);
          this.plans.set(plans);
        },
        error: () => {
          this.tenants.set([]);
          this.products.set([]);
          this.plans.set([]);
        }
      });
  }

  private handleFiltersChanged() {
    this.persistQueryParams();
    this.loadCandidates(true);
  }

  private loadCandidates(selectFallback = true, showToast = false) {
    this.isSelectorLoading.set(true);
    this.selectorErrorMessage.set('');

    this.subscriptionApi
      .searchForAnalysis({
        pageNumber: 1,
        pageSize: 24,
        searchTerm: this.searchControl.value,
        tenantId: this.tenantIdControl.value,
        productId: this.productIdControl.value,
        planId: this.planIdControl.value
      })
      .pipe(finalize(() => this.isSelectorLoading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load subscription candidates.');
          }

          const items = response.data.items;
          this.candidates.set(items);
          this.candidateTotalCount.set(response.data.totalCount);

          const currentSelection = this.selectedSubscriptionId();
          const selectedExists = !!currentSelection && items.some((item) => item.id === currentSelection);

          if (selectedExists) {
            if (!this.analysis() || this.analysis()?.subscription.id !== currentSelection) {
              this.loadAnalysis(currentSelection!);
            }
            return;
          }

          if (!items.length) {
            this.selectedSubscriptionId.set(null);
            this.analysis.set(null);
            this.persistQueryParams();
            return;
          }

          if (selectFallback) {
            this.selectedSubscriptionId.set(items[0].id);
            this.persistQueryParams();
            this.loadAnalysis(items[0].id);
          }
        },
        error: (error: unknown) => {
          const message = readApiErrorMessage(error, 'Unable to load subscription candidates.');
          this.selectorErrorMessage.set(message);
          if (showToast) {
            this.snackBar.open(message, 'Dismiss', { duration: 5000 });
          }
        }
      });
  }

  private loadAnalysis(id: number, showToast = false) {
    this.isAnalysisLoading.set(true);
    this.analysisErrorMessage.set('');

    this.subscriptionApi
      .getAnalysis(id)
      .pipe(finalize(() => this.isAnalysisLoading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load subscription analysis.');
          }

          this.analysis.set(response.data);
        },
        error: (error: unknown) => {
          const message = readApiErrorMessage(error, 'Unable to load subscription analysis.');
          this.analysisErrorMessage.set(message);
          if (showToast) {
            this.snackBar.open(message, 'Dismiss', { duration: 5000 });
          }
        }
      });
  }

  private persistQueryParams() {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        searchTerm: this.searchControl.value.trim() || null,
        tenantId: this.tenantIdControl.value ?? null,
        productId: this.productIdControl.value ?? null,
        planId: this.planIdControl.value ?? null,
        subscriptionId: this.selectedSubscriptionId() ?? null
      },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  private formatBillingCycle(value: string, months?: number | null) {
    if (value === 'Custom' && months && months > 0) {
      return `Custom (${months} months)`;
    }

    return this.formatCodeLabel(value);
  }

  private parseNumber(value: string | null) {
    if (!value) {
      return null;
    }

    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }
}
