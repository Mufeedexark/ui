import { Injectable, computed, inject, signal } from '@angular/core';
import { finalize, forkJoin, map, tap } from 'rxjs';

import { SessionService } from '../../../core/auth/session.service';
import { readApiErrorMessage } from '../../../core/http/api-error.utils';
import { getTotalPages } from '../../../core/pagination/pagination.utils';
import {
  SubscriptionCatalogService,
  SubscriptionLookupItem
} from '../../../core/services/subscription-catalog.service';
import { ProductCatalogService, ProductLookupItem } from '../../../core/services/product-catalog.service';
import { TenantDirectoryService, TenantLookupItem } from '../../../core/services/tenant-directory.service';
import { PaymentApiService } from './payment-api.service';
import {
  PAYMENT_STATUS_OPTIONS,
  Payment,
  PaymentFormValue,
  PaymentStatusOption,
  toRecordPaymentFormData
} from './payment.models';

@Injectable()
export class PaymentsFacade {
  private readonly paymentApi = inject(PaymentApiService);
  private readonly subscriptionCatalog = inject(SubscriptionCatalogService);
  private readonly productCatalog = inject(ProductCatalogService);
  private readonly tenantDirectory = inject(TenantDirectoryService);
  private readonly sessionService = inject(SessionService);

  readonly payments = signal<Payment[]>([]);
  readonly subscriptions = signal<SubscriptionLookupItem[]>([]);
  readonly tenants = signal<TenantLookupItem[]>([]);
  readonly products = signal<ProductLookupItem[]>([]);
  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  readonly errorMessage = signal('');
  readonly pageNumber = signal(1);
  readonly pageSize = signal(10);
  readonly totalCount = signal(0);
  readonly searchTerm = signal('');
  readonly sortBy = signal<string | undefined>(undefined);
  readonly sortDirection = signal<'asc' | 'desc'>('desc');
  readonly isDrawerOpen = signal(false);
  readonly drawerSubscriptionId = signal<number | null>(null);

  readonly totalPages = computed(() => getTotalPages(this.totalCount(), this.pageSize()));
  readonly confirmedCount = computed(() =>
    this.payments().filter((payment) => payment.status === 'Confirmed').length
  );
  readonly renewalCount = computed(() => this.payments().filter((payment) => payment.isRenewalPayment).length);
  readonly pageAmountTotal = computed(() =>
    this.payments().reduce((total, payment) => total + payment.amount, 0)
  );
  readonly defaultCollector = computed(() => this.sessionService.user()?.userName ?? '');

  initialize() {
    return forkJoin([this.loadTenants(), this.loadProducts(), this.loadSubscriptions(), this.loadPayments()]);
  }

  loadTenants() {
    return this.tenantDirectory.getTenants().pipe(
      tap((tenants) => this.tenants.set(tenants))
    );
  }

  loadProducts() {
    return this.productCatalog.getActiveProducts().pipe(
      tap((products) => this.products.set(products))
    );
  }

  loadSubscriptions() {
    return this.subscriptionCatalog.getCollectableSubscriptions().pipe(
      tap((subscriptions) => this.subscriptions.set(subscriptions))
    );
  }

  loadPayments() {
    this.isLoading.set(true);
    this.errorMessage.set('');

    return this.paymentApi
      .getPaged({
        pageNumber: this.pageNumber(),
        pageSize: this.pageSize(),
        searchTerm: this.searchTerm(),
        sortBy: this.sortBy(),
        sortDirection: this.sortDirection()
      })
      .pipe(
        tap((response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load payments.');
          }

          this.payments.set(response.data.items);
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

  setSortBy(sortBy?: string) {
    this.setSort(sortBy, sortBy === 'paymentDateUtc' || !sortBy ? 'desc' : 'asc');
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

  openRecordDrawer(subscriptionId?: number | null) {
    this.drawerSubscriptionId.set(subscriptionId && subscriptionId > 0 ? subscriptionId : null);
    this.isDrawerOpen.set(true);
  }

  closeDrawer() {
    this.isDrawerOpen.set(false);
    this.drawerSubscriptionId.set(null);
  }

  recordPayment(formValue: PaymentFormValue) {
    this.isSaving.set(true);
    this.errorMessage.set('');

    return this.paymentApi.record(toRecordPaymentFormData(formValue)).pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to record payment.');
        }

        return response.data;
      }),
      tap(() => this.closeDrawer()),
      finalize(() => this.isSaving.set(false))
    );
  }

  getSubscriptionById(subscriptionId: number) {
    return this.subscriptions().find((subscription) => subscription.id === subscriptionId) ?? null;
  }

  getStatusOption(status: string): PaymentStatusOption | undefined {
    return PAYMENT_STATUS_OPTIONS.find((item) => item.value === status);
  }

  resolveError(error: unknown, fallback: string) {
    return readApiErrorMessage(error, fallback);
  }
}
