import { Injectable, computed, inject, signal } from '@angular/core';
import { concatMap, finalize, forkJoin, map, of, tap } from 'rxjs';

import { ProductCatalogService, ProductLookupItem } from '../../../core/services/product-catalog.service';
import { Country, CountryApiService } from '../../../core/services/country-api.service';
import { readApiErrorMessage } from '../../../core/http/api-error.utils';
import { getTotalPages } from '../../../core/pagination/pagination.utils';
import { PlanApiService } from './plan-api.service';
import {
  Plan,
  PlanEditorState,
  PlanFormValue,
  PlanPricingFormValue,
  toCountryPricingRequest,
  toCreatePlanRequest,
  toUpdatePlanRequest
} from './plan.models';

@Injectable()
export class PlansFacade {
  private readonly planApi = inject(PlanApiService);
  private readonly productCatalog = inject(ProductCatalogService);
  private readonly countryApi = inject(CountryApiService);

  readonly plans = signal<Plan[]>([]);
  readonly products = signal<ProductLookupItem[]>([]);
  readonly countries = signal<Country[]>([]);
  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  readonly errorMessage = signal('');
  readonly pageNumber = signal(1);
  readonly pageSize = signal(10);
  readonly totalCount = signal(0);
  readonly searchTerm = signal('');
  readonly sortBy = signal<string | undefined>(undefined);
  readonly sortDirection = signal<'asc' | 'desc'>('asc');
  readonly drawerState = signal<PlanEditorState>({ mode: 'create', plan: null });
  readonly isDrawerOpen = signal(false);

  readonly totalPages = computed(() => getTotalPages(this.totalCount(), this.pageSize()));
  readonly activeCount = computed(() => this.plans().filter((plan) => plan.isActive).length);

  initialize() {
    return forkJoin([this.loadLookups(), this.loadPlans()]);
  }

  loadLookups() {
    return forkJoin({
      products: this.productCatalog.getActiveProducts(),
      countries: this.countryApi.getActive()
    }).pipe(
      tap(({ products, countries }) => {
        this.products.set(products);
        this.countries.set(countries);
      })
    );
  }

  loadPlans() {
    this.isLoading.set(true);
    this.errorMessage.set('');

    return this.planApi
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
            throw new Error(response.message || response.errors[0] || 'Unable to load plans.');
          }

          this.plans.set(response.data.items);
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
    this.drawerState.set({ mode: 'create', plan: null });
    this.isDrawerOpen.set(true);
  }

  openEditDrawer(plan: Plan) {
    this.drawerState.set({ mode: 'edit', plan });
    this.isDrawerOpen.set(true);
  }

  closeDrawer() {
    this.isDrawerOpen.set(false);
  }

  savePlan(formValue: PlanFormValue, confirmLinkedSubscriptionImpact = false) {
    const currentEditor = this.drawerState();
    const currentPlan = currentEditor.plan;
    const isEdit = currentEditor.mode === 'edit' && !!currentPlan;
    const pricingItems = this.normalizePricing(formValue.countryPrices);
    const planRequest$ = isEdit
      ? this.planApi.update(currentPlan.id, {
          ...toUpdatePlanRequest(formValue),
          confirmLinkedSubscriptionImpact
        })
      : this.planApi.create(toCreatePlanRequest(formValue));

    this.isSaving.set(true);
    this.errorMessage.set('');

    return planRequest$.pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to save plan.');
        }

        return response.data;
      }),
      concatMap((savedPlan) => {
        if (!pricingItems.length) {
          return of(savedPlan);
        }

        return this.planApi
          .upsertCountryPricing(savedPlan.id, toCountryPricingRequest(pricingItems))
          .pipe(
            map((response) => {
              if (!response.success || !response.data) {
                throw new Error(
                  response.message || response.errors[0] || 'Unable to update plan country pricing.'
                );
              }

              return response.data;
            })
          );
      }),
      tap(() => this.closeDrawer()),
      finalize(() => this.isSaving.set(false))
    );
  }

  toggleActive(plan: Plan, confirmLinkedSubscriptionImpact = false) {
    this.isLoading.set(true);
    this.errorMessage.set('');

    return this.planApi
      .update(plan.id, {
        planName: plan.planName,
        planCode: plan.planCode,
        description: plan.description ?? null,
        billingCycle: plan.billingCycle,
        billingCycleInMonths: plan.billingCycleInMonths ?? null,
        defaultPrice: plan.defaultPrice,
        defaultCurrency: plan.defaultCurrency,
        gracePeriodDays: plan.gracePeriodDays,
        isActive: !plan.isActive,
        confirmLinkedSubscriptionImpact
      })
      .pipe(
        map((response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to update plan.');
          }

          return response.data;
        }),
        finalize(() => this.isLoading.set(false))
      );
  }

  resolveError(error: unknown, fallback: string) {
    return readApiErrorMessage(error, fallback);
  }

  private normalizePricing(prices: PlanPricingFormValue[]) {
    return prices
      .filter((item) => item.countryId > 0 && item.currency.trim() && item.price >= 0)
      .reduce<PlanPricingFormValue[]>((unique, item) => {
        if (unique.some((existing) => existing.countryId === item.countryId)) {
          return unique;
        }

        unique.push(item);
        return unique;
      }, []);
  }
}
