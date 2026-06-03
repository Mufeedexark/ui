import { CommonModule } from '@angular/common';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { debounceTime, distinctUntilChanged, finalize } from 'rxjs';

import { APP_PERMISSIONS } from '../../../../core/auth/app-permissions';
import { SessionService } from '../../../../core/auth/session.service';
import {
  cloneScreenPreference,
  mapApiScreenPreference,
  toUpdateScreenPreferenceRequest
} from '../../../../core/screen-preferences/screen-grid-preference.utils';
import { ScreenColumnPreference } from '../../../../core/screen-preferences/screen-grid-preference.models';
import {
  GridSortDirection,
  getColumnSortKey,
  getNextGridSortDirection,
  isGridColumnSorted
} from '../../../../core/screen-preferences/screen-grid-sort.utils';
import { getPageRangeLabel } from '../../../../core/pagination/pagination.utils';
import { ConfirmationDialogService } from '../../../../core/services/confirmation-dialog.service';
import { GridExportService } from '../../../../core/services/grid-export.service';
import { UIScreenPreferenceApiService } from '../../../../core/services/ui-screen-preference-api.service';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { SearchableSelectComponent } from '../../../../shared/ui/searchable-select/searchable-select.component';
import {
  createPageSizeOptions,
  mapSortOptionsToSearchableSelectOptions
} from '../../../../shared/ui/searchable-select/searchable-select.utils';
import {
  ScreenGridPreferenceFormValue,
} from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import { ScreenGridPreferencesDialogComponent } from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import {
  PRODUCT_SORT_OPTIONS,
  PRODUCTS_SCREEN_KEY,
  Product,
  ProductColumnKey,
  ProductFormValue,
  ProductGridPreference,
  ProductSortOption,
  createDefaultProductGridPreference
} from '../../data-access/product.models';
import { ProductFormDrawerComponent } from '../../ui/product-form-drawer.component';
import { ProductsFacade } from '../../data-access/products.facade';

@Component({
  selector: 'app-product-list-page',
  standalone: true,
  imports: [
    CommonModule,
    DragDropModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    MatSidenavModule,
    MatSnackBarModule,
    MatTooltipModule,
    PageHeaderComponent,
    SearchableSelectComponent,
    ScreenGridPreferencesDialogComponent,
    ProductFormDrawerComponent
  ],
  providers: [ProductsFacade],
  templateUrl: './product-list-page.component.html',
  styleUrl: './product-list-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProductListPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly snackBar = inject(MatSnackBar);
  private readonly sessionService = inject(SessionService);
  private readonly confirmationDialog = inject(ConfirmationDialogService);
  private readonly gridExportService = inject(GridExportService);
  private readonly screenPreferenceApi = inject(UIScreenPreferenceApiService);

  protected readonly facade = inject(ProductsFacade);
  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly sortControl = new FormControl<'recent' | 'productname' | 'productcode'>('recent', {
    nonNullable: true
  });
  protected readonly pageSizeControl = new FormControl(10, { nonNullable: true });
  protected readonly sortOptions = PRODUCT_SORT_OPTIONS;
  protected readonly sortSelectOptions = mapSortOptionsToSearchableSelectOptions(this.sortOptions);
  protected readonly pageSizeOptions = createPageSizeOptions([10, 20, 50, 100, 0]);
  protected readonly defaultScreenPreference = createDefaultProductGridPreference();
  protected readonly sortDirection = signal<GridSortDirection>('asc');
  protected readonly canManageProducts = this.sessionService.hasPermission(
    APP_PERMISSIONS.products.create,
    APP_PERMISSIONS.products.edit
  );
  protected readonly canPersonalizeView = this.sessionService.isAuthenticated();

  protected readonly isPreferenceDialogOpen = signal(false);
  protected readonly isPreferenceSaving = signal(false);
  protected readonly resizingColumnKey = signal<ProductColumnKey | null>(null);
  protected readonly screenPreference = signal<ProductGridPreference>(createDefaultProductGridPreference());
  protected readonly hasResults = computed(() => this.facade.products().length > 0);
  protected readonly visibleColumns = computed(() =>
    this.screenPreference().columns
      .filter((column) => column.isVisible)
      .sort((left, right) => left.displayOrder - right.displayOrder)
  );
  protected readonly exportColumns = computed(() =>
    this.screenPreference().columns
      .filter((column) => column.isExportable && column.isExportEnabled)
      .sort((left, right) => left.displayOrder - right.displayOrder)
  );
  protected readonly tableTemplateColumns = computed(() => {
    const dataColumns = this.visibleColumns().length
      ? this.visibleColumns().map((column) => `minmax(${column.width ?? 140}px, ${column.width ?? 140}px)`).join(' ')
      : 'minmax(12rem, 1fr)';
    const actionColumn = 'max-content';
    return `${dataColumns} ${actionColumn}`;
  });
  protected readonly pageRangeLabel = computed(() => {
    return getPageRangeLabel(
      this.facade.totalCount(),
      this.facade.pageNumber(),
      this.facade.pageSize(),
      '0 products',
      'All {count} products'
    );
  });

  constructor() {
    this.initializePage();

    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.facade.setSearchTerm(value);
        this.reloadProducts();
      });

    this.sortControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.sortDirection.set('asc');
      this.facade.setSort(value === 'recent' ? undefined : value, this.sortDirection());
      this.reloadProducts();
    });

    this.pageSizeControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.facade.setPageSize(value);
      this.reloadProducts();
    });
  }

  @HostListener('document:pointermove', ['$event'])
  protected handleDocumentPointerMove(event: PointerEvent) {
    if (!this.resizeState) {
      return;
    }

    const nextWidth = Math.max(
      90,
      Math.min(420, this.resizeState.startWidth + (event.clientX - this.resizeState.startX))
    );

    this.updateColumnWidth(this.resizeState.columnKey, nextWidth);
  }

  @HostListener('document:pointerup')
  protected handleDocumentPointerUp() {
    if (!this.resizeState) {
      return;
    }

    this.resizeState = null;
    this.resizingColumnKey.set(null);
    this.persistGridLayoutSilently('Unable to save column width.');
  }

  protected trackByProduct = (_index: number, product: Product) => product.id;
  protected trackByColumn = (_index: number, column: { columnKey: ProductColumnKey }) => column.columnKey;

  protected refresh() {
    this.reloadProducts(true);
  }

  protected togglePreferenceDialog() {
    this.isPreferenceDialogOpen.update((value) => !value);
  }

  protected closePreferenceDialog() {
    this.isPreferenceDialogOpen.set(false);
  }

  protected reorderVisibleColumns(event: CdkDragDrop<ScreenColumnPreference<ProductColumnKey>[]>) {
    if (event.previousIndex === event.currentIndex) {
      return;
    }

    const reordered = [...this.visibleColumns()];
    moveItemInArray(reordered, event.previousIndex, event.currentIndex);
    const hiddenColumns = this.screenPreference().columns
      .filter((column) => !column.isVisible)
      .sort((left, right) => left.displayOrder - right.displayOrder);

    this.applyColumnCollection([...reordered, ...hiddenColumns]);
    this.persistGridLayoutSilently('Unable to save column order.');
  }

  protected startColumnResize(
    event: PointerEvent,
    columnKey: ProductColumnKey,
    width: number | null | undefined
  ) {
    event.preventDefault();
    event.stopPropagation();

    this.resizeState = {
      columnKey,
      startX: event.clientX,
      startWidth: width ?? 140
    };
    this.resizingColumnKey.set(columnKey);
  }

  protected sortByColumn(column: ScreenColumnPreference<ProductColumnKey>, event: MouseEvent) {
    event.stopPropagation();
    const sortKey = getColumnSortKey<ProductSortOption>(column);

    if (!sortKey) {
      return;
    }

    const nextDirection = getNextGridSortDirection(this.sortControl.value, sortKey, this.sortDirection());
    this.sortDirection.set(nextDirection);
    this.sortControl.setValue(sortKey, { emitEvent: false });
    this.facade.setSort(sortKey === 'recent' ? undefined : sortKey, nextDirection);
    this.reloadProducts();
  }

  protected isSortedColumn(column: ScreenColumnPreference<ProductColumnKey>) {
    return isGridColumnSorted(column, this.sortControl.value);
  }

  protected savePreferences(
    value: ScreenGridPreferenceFormValue<ProductColumnKey, 'recent' | 'productname' | 'productcode'>
  ) {
    this.isPreferenceSaving.set(true);
    this.screenPreferenceApi
      .updatePreference(PRODUCTS_SCREEN_KEY, toUpdateScreenPreferenceRequest(value))
      .pipe(finalize(() => this.isPreferenceSaving.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to save product view settings.');
          }

          this.applyPreference(this.toScreenPreference(response.data), true);
          this.isPreferenceDialogOpen.set(false);
          this.snackBar.open('Product grid updated.', 'Close', { duration: 3000 });
        },
        error: (error: unknown) => {
          this.snackBar.open(this.facade.resolveError(error, 'Unable to save product view settings.'), 'Dismiss', {
            duration: 5000
          });
        }
      });
  }

  protected resetPreferencesToDefault() {
    this.savePreferences(cloneScreenPreference(createDefaultProductGridPreference()));
  }

  protected exportProducts() {
    const count = this.gridExportService.exportCsv({
      fileName: 'products',
      rows: this.facade.products(),
      columns: this.exportColumns().map((column) => ({
        header: column.label,
        value: (product: Product) => this.getColumnExportValue(product, column.columnKey)
      }))
    });

    this.snackBar.open(
      count ? `Exported ${count} product row(s).` : 'No product rows available to export.',
      'Close',
      { duration: 3000 }
    );
  }

  protected openCreate() {
    if (!this.canManageProducts) {
      return;
    }

    this.facade.openCreateDrawer();
  }

  protected openEdit(product: Product) {
    if (!this.canManageProducts) {
      return;
    }

    this.facade.openEditDrawer(product);
  }

  protected previousPage() {
    if (this.facade.pageNumber() <= 1 || this.facade.isLoading()) {
      return;
    }

    this.facade.setPage(this.facade.pageNumber() - 1);
    this.reloadProducts();
  }

  protected nextPage() {
    if (this.facade.pageNumber() >= this.facade.totalPages() || this.facade.isLoading()) {
      return;
    }

    this.facade.setPage(this.facade.pageNumber() + 1);
    this.reloadProducts();
  }

  protected saveProduct(value: ProductFormValue) {
    if (!this.canManageProducts) {
      return;
    }

    const currentProduct = this.facade.drawerState().product;
    const requiresDeactivationConfirmation =
      this.facade.drawerState().mode === 'edit' &&
      !!currentProduct &&
      currentProduct.isActive &&
      !value.isActive;

    if (requiresDeactivationConfirmation) {
      this.confirmationDialog.confirm({
        title: 'Deactivate product?',
        message: `Deactivating ${currentProduct.productName} will block validation for linked subscriptions that still rely on this product. Continue?`,
        confirmLabel: 'Deactivate product',
        tone: 'danger'
      }).subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }

        this.submitProductSave(value, true);
      });
      return;
    }

    this.submitProductSave(value);
  }

  protected toggleActive(product: Product) {
    if (!this.canManageProducts) {
      return;
    }

    if (product.isActive) {
      this.confirmationDialog.confirm({
        title: 'Deactivate product?',
        message: `Deactivating ${product.productName} will block validation for linked subscriptions that still rely on this product. Continue?`,
        confirmLabel: 'Deactivate product',
        tone: 'danger'
      }).subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }

        this.submitProductToggle(product, true);
      });
      return;
    }

    this.submitProductToggle(product);
  }

  private submitProductSave(value: ProductFormValue, confirmLinkedSubscriptionImpact = false) {
    this.facade.saveProduct(value, confirmLinkedSubscriptionImpact).subscribe({
      next: (product) => {
        this.snackBar.open(
          `${product.productName} has been ${this.facade.drawerState().mode === 'create' ? 'created' : 'updated'}.`,
          'Close',
          { duration: 3500 }
        );
        this.reloadProducts();
      },
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to save product.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  private submitProductToggle(product: Product, confirmLinkedSubscriptionImpact = false) {
    this.facade.toggleActive(product, confirmLinkedSubscriptionImpact).subscribe({
      next: (updated) => {
        this.snackBar.open(
          `${updated.productName} is now ${updated.isActive ? 'active' : 'inactive'}.`,
          'Close',
          { duration: 3000 }
        );
        this.reloadProducts();
      },
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to update product status.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  protected getColumnText(product: Product, columnKey: ProductColumnKey) {
    switch (columnKey) {
      case 'productName':
        return product.productName;
      case 'productCode':
        return product.productCode;
      case 'description':
        return product.description?.trim() || 'No description added yet.';
      case 'defaultCurrency':
        return product.defaultCurrency;
      case 'isActive':
        return product.isActive ? 'Active' : 'Inactive';
      default:
        return '';
    }
  }

  protected isStatusColumn(columnKey: ProductColumnKey) {
    return columnKey === 'isActive';
  }

  protected closeDrawer() {
    this.facade.closeDrawer();
  }

  private initializePage() {
    this.screenPreferenceApi.getPreference(PRODUCTS_SCREEN_KEY).subscribe({
      next: (response) => {
        const preference = response.success && response.data
          ? this.toScreenPreference(response.data)
          : cloneScreenPreference(createDefaultProductGridPreference());
        this.applyPreference(preference);
        this.reloadProducts(true);
      },
      error: () => {
        this.applyPreference(cloneScreenPreference(createDefaultProductGridPreference()));
        this.reloadProducts(true);
      }
    });
  }

  private applyPreference(preference: ProductGridPreference, reload = false) {
    this.screenPreference.set(preference);
    this.pageSizeControl.setValue(preference.pageSize, { emitEvent: false });
    this.sortControl.setValue(preference.defaultSortBy, { emitEvent: false });
    this.facade.setPageSize(preference.pageSize);
    this.sortDirection.set('asc');
    this.facade.setSort(preference.defaultSortBy === 'recent' ? undefined : preference.defaultSortBy, this.sortDirection());

    if (reload) {
      this.reloadProducts();
    }
  }

  private toScreenPreference(preference: Parameters<typeof mapApiScreenPreference>[0]) {
    return mapApiScreenPreference(preference, createDefaultProductGridPreference(), PRODUCT_SORT_OPTIONS);
  }

  private applyColumnCollection(columns: ScreenColumnPreference<ProductColumnKey>[]) {
    this.screenPreference.update((preference) => ({
      ...preference,
      columns: columns.map((column, index) => ({
        ...column,
        displayOrder: (index + 1) * 10
      }))
    }));
  }

  private updateColumnWidth(columnKey: ProductColumnKey, width: number) {
    this.screenPreference.update((preference) => ({
      ...preference,
      columns: preference.columns.map((column) =>
        column.columnKey === columnKey
          ? {
              ...column,
              width
            }
          : column
      )
    }));
  }

  private persistGridLayoutSilently(fallbackMessage: string) {
    const preference = this.screenPreference();
    this.screenPreferenceApi
      .updatePreference(
        PRODUCTS_SCREEN_KEY,
        toUpdateScreenPreferenceRequest({
          pageSize: preference.pageSize,
          defaultSortBy: preference.defaultSortBy,
          columns: preference.columns
        })
      )
      .subscribe({
        error: (error: unknown) => {
          this.snackBar.open(this.facade.resolveError(error, fallbackMessage), 'Dismiss', { duration: 4000 });
        }
      });
  }

  private getColumnExportValue(product: Product, columnKey: ProductColumnKey) {
    switch (columnKey) {
      case 'isActive':
        return product.isActive;
      default:
        return this.getColumnText(product, columnKey);
    }
  }

  private reloadProducts(showErrorToast = false) {
    this.facade.loadProducts().subscribe({
      error: (error: unknown) => {
        if (showErrorToast) {
          this.snackBar.open(this.facade.resolveError(error, 'Unable to load products.'), 'Dismiss', {
            duration: 5000
          });
        }
      }
    });
  }

  private resizeState: {
    columnKey: ProductColumnKey;
    startX: number;
    startWidth: number;
  } | null = null;
}
