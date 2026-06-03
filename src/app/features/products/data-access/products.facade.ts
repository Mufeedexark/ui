import { Injectable, computed, inject, signal } from '@angular/core';
import { finalize, map, tap } from 'rxjs';

import { readApiErrorMessage } from '../../../core/http/api-error.utils';
import { getTotalPages } from '../../../core/pagination/pagination.utils';
import { ProductApiService } from './product-api.service';
import { Product, ProductEditorState, ProductFormValue, toProductRequest } from './product.models';

@Injectable()
export class ProductsFacade {
  private readonly productApi = inject(ProductApiService);

  readonly products = signal<Product[]>([]);
  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  readonly errorMessage = signal('');
  readonly pageNumber = signal(1);
  readonly pageSize = signal(10);
  readonly totalCount = signal(0);
  readonly searchTerm = signal('');
  readonly sortBy = signal<string | undefined>(undefined);
  readonly sortDirection = signal<'asc' | 'desc'>('asc');
  readonly drawerState = signal<ProductEditorState>({ mode: 'create', product: null });
  readonly isDrawerOpen = signal(false);

  readonly totalPages = computed(() => getTotalPages(this.totalCount(), this.pageSize()));
  readonly activeCount = computed(() => this.products().filter((product) => product.isActive).length);

  loadProducts() {
    this.isLoading.set(true);
    this.errorMessage.set('');

    return this.productApi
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
            throw new Error(response.message || response.errors[0] || 'Unable to load products.');
          }

          this.products.set(response.data.items);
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
    this.drawerState.set({ mode: 'create', product: null });
    this.isDrawerOpen.set(true);
  }

  openEditDrawer(product: Product) {
    this.drawerState.set({ mode: 'edit', product });
    this.isDrawerOpen.set(true);
  }

  closeDrawer() {
    this.isDrawerOpen.set(false);
  }

  saveProduct(formValue: ProductFormValue, confirmLinkedSubscriptionImpact = false) {
    const request = {
      ...toProductRequest(formValue),
      confirmLinkedSubscriptionImpact
    };
    const currentEditor = this.drawerState();
    const currentProduct = currentEditor.product;
    const isEdit = currentEditor.mode === 'edit' && !!currentProduct;
    const operation$ = isEdit
      ? this.productApi.update(currentProduct.id, request)
      : this.productApi.create(request);

    this.isSaving.set(true);

    return operation$.pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to save product.');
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

  toggleActive(product: Product, confirmLinkedSubscriptionImpact = false) {
    this.isLoading.set(true);

    return this.productApi
      .update(product.id, {
        productName: product.productName,
        productCode: product.productCode,
        description: product.description ?? null,
        defaultCurrency: product.defaultCurrency,
        isActive: !product.isActive,
        confirmLinkedSubscriptionImpact
      })
      .pipe(
        map((response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to update product.');
          }

          return response.data;
        }),
        finalize(() => {
          this.isLoading.set(false);
        })
      );
  }

  resolveError(error: unknown, fallback: string) {
    return readApiErrorMessage(error, fallback);
  }
}
