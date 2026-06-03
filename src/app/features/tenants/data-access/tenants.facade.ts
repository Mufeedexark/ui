import { Injectable, computed, inject, signal } from '@angular/core';
import { finalize, forkJoin, map, tap } from 'rxjs';

import { Country, CountryApiService } from '../../../core/services/country-api.service';
import { readApiErrorMessage } from '../../../core/http/api-error.utils';
import { getTotalPages } from '../../../core/pagination/pagination.utils';
import { TenantApiService } from './tenant-api.service';
import {
  ChangeTenantStatusRequest,
  Tenant,
  TenantAssignmentUser,
  TenantEditorState,
  TenantFormValue,
  TENANT_STATUS_OPTIONS,
  toTenantRequest
} from './tenant.models';

@Injectable()
export class TenantsFacade {
  private readonly tenantApi = inject(TenantApiService);
  private readonly countryApi = inject(CountryApiService);

  readonly tenants = signal<Tenant[]>([]);
  readonly countries = signal<Country[]>([]);
  readonly assignmentUsers = signal<TenantAssignmentUser[]>([]);
  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  readonly errorMessage = signal('');
  readonly pageNumber = signal(1);
  readonly pageSize = signal(10);
  readonly totalCount = signal(0);
  readonly searchTerm = signal('');
  readonly sortBy = signal<string | undefined>(undefined);
  readonly sortDirection = signal<'asc' | 'desc'>('asc');
  readonly drawerState = signal<TenantEditorState>({ mode: 'create', tenant: null });
  readonly isDrawerOpen = signal(false);

  readonly totalPages = computed(() => getTotalPages(this.totalCount(), this.pageSize()));

  readonly statusSummary = computed(() => {
    const counts = this.tenants().reduce<Record<string, number>>((summary, tenant) => {
      summary[tenant.status] = (summary[tenant.status] ?? 0) + 1;
      return summary;
    }, {});

    return TENANT_STATUS_OPTIONS.map((option) => ({
      ...option,
      count: counts[option.value] ?? 0
    }));
  });

  initialize() {
    return forkJoin([this.loadCountries(), this.loadAssignmentUsers(), this.loadTenants()]);
  }

  loadCountries() {
    return this.countryApi.getActive().pipe(
      tap((countries) => {
        this.countries.set(countries);
      })
    );
  }

  loadAssignmentUsers() {
    return this.tenantApi.getAssignmentUsers().pipe(
      tap((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to load assignable users.');
        }

        this.assignmentUsers.set(response.data);
      }),
      map((response) => response.data ?? [])
    );
  }

  loadTenants() {
    this.isLoading.set(true);
    this.errorMessage.set('');

    return this.tenantApi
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
            throw new Error(response.message || response.errors[0] || 'Unable to load tenants.');
          }

          this.tenants.set(response.data.items);
          this.totalCount.set(response.data.totalCount);
          this.pageNumber.set(response.data.pageNumber);
          this.pageSize.set(response.data.pageSize);
        }),
        map((response) => response.data?.items ?? []),
        finalize(() => {
          this.isLoading.set(false);
        })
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
    this.drawerState.set({ mode: 'create', tenant: null });
    this.isDrawerOpen.set(true);
  }

  openEditDrawer(id: number) {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.tenantApi
      .getById(id)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.errorMessage.set(response.message || response.errors[0] || 'Unable to load tenant details.');
            return;
          }

          this.drawerState.set({ mode: 'edit', tenant: response.data });
          this.isDrawerOpen.set(true);
        },
        error: (error: unknown) => {
          this.errorMessage.set(readApiErrorMessage(error, 'Unable to load tenant details.'));
        }
      });
  }

  closeDrawer() {
    this.isDrawerOpen.set(false);
  }

  saveTenant(formValue: TenantFormValue) {
    const request = toTenantRequest(formValue);
    const currentEditor = this.drawerState();
    const currentTenant = currentEditor.tenant;
    const isEdit = currentEditor.mode === 'edit' && !!currentTenant;
    const operation$ = isEdit
      ? this.tenantApi.update(currentTenant.id, request)
      : this.tenantApi.create(request);

    this.isSaving.set(true);
    this.errorMessage.set('');

    return operation$.pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to save tenant.');
        }

        return response.data;
      }),
      tap(() => {
        this.closeDrawer();
      }),
      finalize(() => {
        this.isSaving.set(false);
      })
    );
  }

  changeStatus(id: number, payload: ChangeTenantStatusRequest) {
    this.isLoading.set(true);
    this.errorMessage.set('');

    return this.tenantApi.changeStatus(id, payload).pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to change status.');
        }

        return response.data;
      }),
      finalize(() => {
        this.isLoading.set(false);
      })
    );
  }
}
