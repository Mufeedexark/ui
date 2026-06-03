import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, finalize, forkJoin, map, tap } from 'rxjs';

import { readApiErrorMessage } from '../../../core/http/api-error.utils';
import { getTotalPages } from '../../../core/pagination/pagination.utils';
import { PlanCatalogService, PlanLookupItem } from '../../../core/services/plan-catalog.service';
import { ProductCatalogService, ProductLookupItem } from '../../../core/services/product-catalog.service';
import { TenantDirectoryService, TenantLookupItem } from '../../../core/services/tenant-directory.service';
import { SubscriptionApiService } from './subscription-api.service';
import {
  ActivateTrialRequest,
  IssueSubscriptionSecretResponse,
  Subscription,
  SubscriptionClientSecretResponse,
  SubscriptionConfiguration,
  SubscriptionConfigurationFormValue,
  SubscriptionEditorState,
  SubscriptionFormValue,
  SubscriptionSupportCoverageQuickFilter,
  SubscriptionStatusOption,
  SUBSCRIPTION_STATUS_OPTIONS,
  toUpsertSubscriptionConfigurationRequest,
  toCreateSubscriptionRequest,
  toUpdateSubscriptionRequest
} from './subscription.models';

export type SubscriptionSaveResult =
  | { mode: 'create'; data: IssueSubscriptionSecretResponse }
  | { mode: 'edit'; data: Subscription };

@Injectable()
export class SubscriptionsFacade {
  private readonly subscriptionApi = inject(SubscriptionApiService);
  private readonly tenantDirectory = inject(TenantDirectoryService);
  private readonly productCatalog = inject(ProductCatalogService);
  private readonly planCatalog = inject(PlanCatalogService);

  readonly subscriptions = signal<Subscription[]>([]);
  readonly tenants = signal<TenantLookupItem[]>([]);
  readonly products = signal<ProductLookupItem[]>([]);
  readonly plans = signal<PlanLookupItem[]>([]);
  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  readonly errorMessage = signal('');
  readonly pageNumber = signal(1);
  readonly pageSize = signal(10);
  readonly totalCount = signal(0);
  readonly searchTerm = signal('');
  readonly supportCoverageStatusFilter = signal<SubscriptionSupportCoverageQuickFilter>('all');
  readonly sortBy = signal<string | undefined>(undefined);
  readonly sortDirection = signal<'asc' | 'desc'>('asc');
  readonly drawerMode = signal<'create' | 'edit' | 'configuration' | null>(null);
  readonly editorState = signal<SubscriptionEditorState>({ mode: 'create', subscription: null });
  readonly issuedSecret = signal<IssueSubscriptionSecretResponse | null>(null);
  readonly configurationTarget = signal<Subscription | null>(null);
  readonly configuration = signal<SubscriptionConfiguration | null>(null);
  readonly isConfigurationLoading = signal(false);
  readonly isConfigurationSaving = signal(false);
  readonly storedSecret = signal<string | null>(null);
  readonly isStoredSecretLoading = signal(false);

  readonly isDrawerOpen = computed(() => this.drawerMode() !== null);

  readonly totalPages = computed(() => getTotalPages(this.totalCount(), this.pageSize()));
  readonly activeCount = computed(() =>
    this.subscriptions().filter((subscription) => subscription.status === 'Active').length
  );
  readonly trialCount = computed(() =>
    this.subscriptions().filter((subscription) => subscription.status === 'Trial').length
  );
  readonly paymentPendingCount = computed(() =>
    this.subscriptions().filter((subscription) =>
      ['WaitingForPayment', 'PaymentDue'].includes(subscription.status)
    ).length
  );

  initialize() {
    return forkJoin([this.loadLookups(), this.loadSubscriptions()]);
  }

  loadLookups() {
    return forkJoin({
      tenants: this.tenantDirectory.getTenants(),
      products: this.productCatalog.getActiveProducts(),
      plans: this.planCatalog.getActivePlans()
    }).pipe(
      tap(({ tenants, products, plans }) => {
        this.tenants.set(tenants);
        this.products.set(products);
        this.plans.set(plans);
      })
    );
  }

  loadSubscriptions() {
    this.isLoading.set(true);
    this.errorMessage.set('');
    const supportCoverageStatusFilter = this.supportCoverageStatusFilter();

    return this.subscriptionApi
      .getPaged({
        pageNumber: this.pageNumber(),
        pageSize: this.pageSize(),
        searchTerm: this.searchTerm(),
        supportCoverageStatusFilter: supportCoverageStatusFilter === 'all'
          ? undefined
          : supportCoverageStatusFilter,
        sortBy: this.sortBy(),
        sortDirection: this.sortDirection()
      })
      .pipe(
        tap((response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load subscriptions.');
          }

          this.subscriptions.set(response.data.items);
          this.totalCount.set(response.data.totalCount);
          this.pageNumber.set(response.data.pageNumber);
          this.pageSize.set(response.data.pageSize);
        }),
        map((response) => response.data?.items ?? []),
        finalize(() => this.isLoading.set(false))
      );
  }

  setSearchTerm(searchTerm: string) {
    this.searchTerm.set(searchTerm);
    this.pageNumber.set(1);
  }

  setSupportCoverageStatusFilter(value: SubscriptionSupportCoverageQuickFilter) {
    this.supportCoverageStatusFilter.set(value);
    this.pageNumber.set(1);
  }

  setSortBy(sortBy?: string) {
    this.setSort(sortBy);
  }

  setSort(sortBy?: string, sortDirection: 'asc' | 'desc' = 'asc') {
    this.sortBy.set(sortBy);
    this.sortDirection.set(sortDirection);
    this.pageNumber.set(1);
  }

  setPage(pageNumber: number) {
    this.pageNumber.set(pageNumber);
  }

  setPageSize(pageSize: number) {
    this.pageSize.set(pageSize);
    this.pageNumber.set(1);
  }

  openCreateDrawer() {
    this.issuedSecret.set(null);
    this.storedSecret.set(null);
    this.editorState.set({ mode: 'create', subscription: null });
    this.configurationTarget.set(null);
    this.configuration.set(null);
    this.drawerMode.set('create');
  }

  openEditDrawer(subscription: Subscription) {
    this.issuedSecret.set(null);
    this.storedSecret.set(null);
    this.editorState.set({ mode: 'edit', subscription });
    this.configurationTarget.set(null);
    this.configuration.set(null);
    this.drawerMode.set('edit');
  }

  openConfigurationDrawer(subscription: Subscription) {
    this.issuedSecret.set(null);
    this.storedSecret.set(null);
    this.editorState.set({ mode: 'create', subscription: null });
    this.configurationTarget.set(subscription);
    this.drawerMode.set('configuration');
    return this.loadConfiguration(subscription.id);
  }

  closeDrawer() {
    this.drawerMode.set(null);
    this.editorState.set({ mode: 'create', subscription: null });
    this.configurationTarget.set(null);
    this.configuration.set(null);
    this.storedSecret.set(null);
    this.isStoredSecretLoading.set(false);
  }

  clearIssuedSecret() {
    this.issuedSecret.set(null);
  }

  loadStoredSecret(subscriptionId: number) {
    this.isStoredSecretLoading.set(true);
    this.storedSecret.set(null);

    return this.subscriptionApi.getStoredClientSecret(subscriptionId).pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to load subscription secret.');
        }

        return response.data;
      }),
      tap((response: SubscriptionClientSecretResponse) => {
        this.storedSecret.set(response.hasStoredSecret ? response.subscriptionSecret?.trim() ?? null : null);
      }),
      finalize(() => this.isStoredSecretLoading.set(false))
    );
  }

  loadConfiguration(subscriptionId: number) {
    this.isConfigurationLoading.set(true);
    this.errorMessage.set('');

    return this.subscriptionApi.getConfiguration(subscriptionId).pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to load subscription configuration.');
        }

        return response.data;
      }),
      tap((configuration) => {
        this.configuration.set(configuration);
      }),
      finalize(() => this.isConfigurationLoading.set(false))
    );
  }

  saveConfiguration(subscriptionId: number, formValue: SubscriptionConfigurationFormValue) {
    this.isConfigurationSaving.set(true);
    this.errorMessage.set('');

    return this.subscriptionApi
      .upsertConfiguration(subscriptionId, toUpsertSubscriptionConfigurationRequest(formValue))
      .pipe(
        map((response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to save subscription configuration.');
          }

          return response.data;
        }),
        tap((configuration) => {
          this.configuration.set(configuration);
          this.subscriptions.update((items) =>
            items.map((item) =>
              item.id === subscriptionId
                ? {
                    ...item,
                    hasConfiguration: !!(
                      configuration.apiBaseUrl
                      || configuration.supportUserName
                      || configuration.supportPassword
                      || configuration.metadata.length
                    )
                  }
                : item
            )
          );
        }),
        finalize(() => this.isConfigurationSaving.set(false))
      );
  }

  getPlansForProduct(productId: number) {
    return this.plans().filter((plan) => plan.productId === productId);
  }

  getProductById(productId: number) {
    return this.products().find((product) => product.id === productId) ?? null;
  }

  getPlanById(planId: number) {
    return this.plans().find((plan) => plan.id === planId) ?? null;
  }

  getStatusOption(status: string): SubscriptionStatusOption | undefined {
    return SUBSCRIPTION_STATUS_OPTIONS.find((item) => item.value === status);
  }

  saveSubscription(formValue: SubscriptionFormValue): Observable<SubscriptionSaveResult> {
    this.isSaving.set(true);
    this.errorMessage.set('');
    const currentEditor = this.editorState();
    const currentSubscription = currentEditor.subscription;
    const isEdit = currentEditor.mode === 'edit' && !!currentSubscription;

    if (isEdit) {
      return this.subscriptionApi.update(currentSubscription.id, toUpdateSubscriptionRequest(formValue)).pipe(
        map((response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to update subscription.');
          }

          return {
            mode: 'edit' as const,
            data: response.data
          };
        }),
        tap(() => {
          this.closeDrawer();
        }),
        finalize(() => this.isSaving.set(false))
      );
    }

    return this.subscriptionApi.create(toCreateSubscriptionRequest(formValue)).pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to create subscription.');
        }

        return {
          mode: 'create' as const,
          data: response.data
        };
      }),
      tap((result) => {
        this.issuedSecret.set(result.data);
        this.closeDrawer();
      }),
      finalize(() => this.isSaving.set(false))
    );
  }

  activateTrial(id: number, payload: ActivateTrialRequest) {
    this.isLoading.set(true);
    this.errorMessage.set('');

    return this.subscriptionApi.activateTrial(id, payload).pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to activate trial.');
        }

        return response.data;
      }),
      finalize(() => this.isLoading.set(false))
    );
  }

  reissueSecret(id: number) {
    this.isLoading.set(true);
    this.errorMessage.set('');

    return this.subscriptionApi.reissueSecret(id).pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to reissue subscription secret.');
        }

        return response.data;
      }),
      tap((issuedSecret) => {
        this.issuedSecret.set(issuedSecret);
        this.storedSecret.set(issuedSecret.subscriptionSecret);
      }),
      finalize(() => this.isLoading.set(false))
    );
  }

  cancelSubscription(id: number, remarks?: string) {
    this.isLoading.set(true);
    this.errorMessage.set('');

    return this.subscriptionApi
      .cancel(id, { endImmediately: true, remarks: remarks?.trim() || null })
      .pipe(
        map((response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to cancel subscription.');
          }

          return response.data;
        }),
        finalize(() => this.isLoading.set(false))
      );
  }

  resolveError(error: unknown, fallback: string) {
    return readApiErrorMessage(error, fallback);
  }
}
