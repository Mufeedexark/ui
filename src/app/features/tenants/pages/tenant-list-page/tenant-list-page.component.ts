import { CommonModule } from '@angular/common';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { debounceTime, distinctUntilChanged, finalize } from 'rxjs';

import { APP_PERMISSIONS } from '../../../../core/auth/app-permissions';
import { SessionService } from '../../../../core/auth/session.service';
import { getPageRangeLabel } from '../../../../core/pagination/pagination.utils';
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
import { readApiErrorMessage } from '../../../../core/http/api-error.utils';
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
  ScreenGridPreferenceFormValue
} from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import { ScreenGridPreferencesDialogComponent } from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import {
  TENANT_SORT_OPTIONS,
  TENANT_STATUS_OPTIONS,
  TENANTS_SCREEN_KEY,
  Tenant,
  TenantColumnKey,
  TenantFormValue,
  TenantGridPreference,
  TenantSortOption,
  createDefaultTenantGridPreference
} from '../../data-access/tenant.models';
import { TenantFormDrawerComponent } from '../../ui/tenant-form-drawer.component';
import { TenantsFacade } from '../../data-access/tenants.facade';

@Component({
  selector: 'app-tenant-list-page',
  standalone: true,
  imports: [
    CommonModule,
    DragDropModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatMenuModule,
    MatProgressBarModule,
    MatSelectModule,
    MatSidenavModule,
    MatSnackBarModule,
    MatTooltipModule,
    PageHeaderComponent,
    SearchableSelectComponent,
    ScreenGridPreferencesDialogComponent,
    TenantFormDrawerComponent
  ],
  providers: [TenantsFacade],
  templateUrl: './tenant-list-page.component.html',
  styleUrl: './tenant-list-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenantListPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly snackBar = inject(MatSnackBar);
  private readonly sessionService = inject(SessionService);
  private readonly confirmationDialog = inject(ConfirmationDialogService);
  private readonly gridExportService = inject(GridExportService);
  private readonly screenPreferenceApi = inject(UIScreenPreferenceApiService);

  protected readonly facade = inject(TenantsFacade);
  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly sortControl = new FormControl<'recent' | 'tenantname' | 'email' | 'status'>('recent', {
    nonNullable: true
  });
  protected readonly pageSizeControl = new FormControl(10, { nonNullable: true });
  protected readonly statusOptions = TENANT_STATUS_OPTIONS;
  protected readonly sortOptions = TENANT_SORT_OPTIONS;
  protected readonly sortSelectOptions = mapSortOptionsToSearchableSelectOptions(this.sortOptions);
  protected readonly pageSizeOptions = createPageSizeOptions([10, 20, 50, 100, 0]);
  protected readonly defaultScreenPreference = createDefaultTenantGridPreference();
  protected readonly sortDirection = signal<GridSortDirection>('asc');
  protected readonly canManageTenants = this.sessionService.hasPermission(
    APP_PERMISSIONS.tenants.create,
    APP_PERMISSIONS.tenants.edit,
    APP_PERMISSIONS.tenants.manageStatus
  );
  protected readonly canPersonalizeView = this.sessionService.isAuthenticated();

  protected readonly isPreferenceDialogOpen = signal(false);
  protected readonly isPreferenceSaving = signal(false);
  protected readonly resizingColumnKey = signal<TenantColumnKey | null>(null);
  protected readonly screenPreference = signal<TenantGridPreference>(createDefaultTenantGridPreference());
  protected readonly hasResults = computed(() => this.facade.tenants().length > 0);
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
      '0 tenants',
      'All {count} tenants'
    );
  });

  constructor() {
    this.initializePage();

    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.facade.setSearchTerm(value);
        this.reloadTenants();
      });

    this.sortControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.sortDirection.set('asc');
      this.facade.setSort(value === 'recent' ? undefined : value, this.sortDirection());
      this.reloadTenants();
    });

    this.pageSizeControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.facade.setPageSize(value);
      this.reloadTenants();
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

  protected trackByTenant = (_index: number, tenant: Tenant) => tenant.id;
  protected trackByColumn = (_index: number, column: { columnKey: TenantColumnKey }) => column.columnKey;

  protected refresh() {
    this.reloadTenants(true);
  }

  protected togglePreferenceDialog() {
    this.isPreferenceDialogOpen.update((value) => !value);
  }

  protected closePreferenceDialog() {
    this.isPreferenceDialogOpen.set(false);
  }

  protected reorderVisibleColumns(event: CdkDragDrop<ScreenColumnPreference<TenantColumnKey>[]>) {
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
    columnKey: TenantColumnKey,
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

  protected sortByColumn(column: ScreenColumnPreference<TenantColumnKey>, event: MouseEvent) {
    event.stopPropagation();
    const sortKey = getColumnSortKey<TenantSortOption>(column);

    if (!sortKey) {
      return;
    }

    const nextDirection = getNextGridSortDirection(this.sortControl.value, sortKey, this.sortDirection());
    this.sortDirection.set(nextDirection);
    this.sortControl.setValue(sortKey, { emitEvent: false });
    this.facade.setSort(sortKey === 'recent' ? undefined : sortKey, nextDirection);
    this.reloadTenants();
  }

  protected isSortedColumn(column: ScreenColumnPreference<TenantColumnKey>) {
    return isGridColumnSorted(column, this.sortControl.value);
  }

  protected savePreferences(value: ScreenGridPreferenceFormValue<TenantColumnKey, 'recent' | 'tenantname' | 'email' | 'status'>) {
    this.isPreferenceSaving.set(true);
    this.screenPreferenceApi
      .updatePreference(TENANTS_SCREEN_KEY, toUpdateScreenPreferenceRequest(value))
      .pipe(finalize(() => this.isPreferenceSaving.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to save tenant view settings.');
          }

          this.applyPreference(this.toScreenPreference(response.data), true);
          this.isPreferenceDialogOpen.set(false);
          this.snackBar.open('Tenant grid updated.', 'Close', { duration: 3000 });
        },
        error: (error: unknown) => {
          this.snackBar.open(readApiErrorMessage(error, 'Unable to save tenant view settings.'), 'Dismiss', {
            duration: 5000
          });
        }
      });
  }

  protected exportTenants() {
    const count = this.gridExportService.exportCsv({
      fileName: 'tenants',
      rows: this.facade.tenants(),
      columns: this.exportColumns().map((column) => ({
        header: column.label,
        value: (tenant: Tenant) => this.getColumnExportValue(tenant, column.columnKey)
      }))
    });

    this.snackBar.open(count ? `Exported ${count} tenant row(s).` : 'No tenant rows available to export.', 'Close', {
      duration: 3000
    });
  }

  protected openCreate() {
    if (!this.canManageTenants) {
      return;
    }

    this.facade.openCreateDrawer();
  }

  protected openEdit(tenant: Tenant) {
    if (!this.canManageTenants) {
      return;
    }

    this.facade.openEditDrawer(tenant.id);
  }

  protected previousPage() {
    if (this.facade.pageNumber() <= 1 || this.facade.isLoading()) {
      return;
    }

    this.facade.setPage(this.facade.pageNumber() - 1);
    this.reloadTenants();
  }

  protected nextPage() {
    if (this.facade.pageNumber() >= this.facade.totalPages() || this.facade.isLoading()) {
      return;
    }

    this.facade.setPage(this.facade.pageNumber() + 1);
    this.reloadTenants();
  }

  protected saveTenant(value: TenantFormValue) {
    if (!this.canManageTenants) {
      return;
    }

    this.facade.saveTenant(value).subscribe({
      next: (tenant) => {
        this.snackBar.open(
          `${tenant.tenantName} has been ${this.facade.drawerState().mode === 'create' ? 'created' : 'updated'}.`,
          'Close',
          { duration: 3500 }
        );
        this.reloadTenants();
      },
      error: (error: unknown) => {
        this.snackBar.open(readApiErrorMessage(error, 'Unable to save tenant.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  protected updateTenantStatus(tenant: Tenant, status: string) {
    if (!this.canManageTenants || tenant.status === status) {
      return;
    }

    const requiresConfirmation = tenant.status === 'Active' && status !== 'Active';
    if (requiresConfirmation) {
      this.confirmationDialog.confirm({
        title: `Change tenant to ${status}?`,
        message: `Changing ${tenant.tenantName} to ${status} will block validation for linked subscriptions that still rely on this tenant. Continue?`,
        confirmLabel: 'Update tenant status',
        tone: 'danger'
      }).subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }

        this.submitTenantStatusChange(tenant, status, true);
      });
      return;
    }

    this.submitTenantStatusChange(tenant, status);
  }

  private submitTenantStatusChange(
    tenant: Tenant,
    status: string,
    confirmLinkedSubscriptionImpact = false
  ) {
    this.facade.changeStatus(tenant.id, { status, confirmLinkedSubscriptionImpact }).subscribe({
      next: () => {
        this.snackBar.open(`${tenant.tenantName} is now ${status}.`, 'Close', { duration: 3000 });
        this.reloadTenants();
      },
      error: (error: unknown) => {
        this.snackBar.open(readApiErrorMessage(error, 'Unable to update tenant status.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  protected getStatusTone(status: string) {
    return TENANT_STATUS_OPTIONS.find((item) => item.value === status)?.tone ?? 'neutral';
  }

  protected getColumnText(tenant: Tenant, columnKey: TenantColumnKey) {
    switch (columnKey) {
      case 'tenantName':
        return tenant.tenantName;
      case 'legalName':
        return tenant.legalName;
      case 'contactPerson':
        return tenant.contactPerson;
      case 'email':
        return tenant.email;
      case 'phone':
        return tenant.phone;
      case 'countryName':
        return tenant.countryName;
      case 'supportEngineerName':
        return tenant.supportEngineerName?.trim() || 'Unassigned';
      case 'salesAccountManagerName':
        return tenant.salesAccountManagerName?.trim() || 'Unassigned';
      case 'city':
        return tenant.city || 'Not set';
      case 'stateOrProvince':
        return tenant.stateOrProvince || 'Not set';
      case 'postalCode':
        return tenant.postalCode || 'Not set';
      case 'status':
        return tenant.status;
      case 'notes':
        return tenant.notes?.trim() || 'None';
      default:
        return '';
    }
  }

  protected isStatusColumn(columnKey: TenantColumnKey) {
    return columnKey === 'status';
  }

  protected closeDrawer() {
    this.facade.closeDrawer();
  }

  private initializePage() {
    this.screenPreferenceApi.getPreference(TENANTS_SCREEN_KEY).subscribe({
      next: (response) => {
        const preference = response.success && response.data
          ? this.toScreenPreference(response.data)
          : cloneScreenPreference(createDefaultTenantGridPreference());
        this.applyPreference(preference);
        this.initializeFacade();
      },
      error: () => {
        this.applyPreference(cloneScreenPreference(createDefaultTenantGridPreference()));
        this.initializeFacade();
      }
    });
  }

  private initializeFacade() {
    this.facade.initialize().subscribe({
      error: (error: unknown) => {
        this.snackBar.open(
          readApiErrorMessage(error, 'Unable to load the tenant workspace right now.'),
          'Dismiss',
          { duration: 5000 }
        );
      }
    });
  }

  private applyPreference(preference: TenantGridPreference, reload = false) {
    this.screenPreference.set(preference);
    this.pageSizeControl.setValue(preference.pageSize, { emitEvent: false });
    this.sortControl.setValue(preference.defaultSortBy, { emitEvent: false });
    this.facade.setPageSize(preference.pageSize);
    this.sortDirection.set('asc');
    this.facade.setSort(preference.defaultSortBy === 'recent' ? undefined : preference.defaultSortBy, this.sortDirection());

    if (reload) {
      this.reloadTenants();
    }
  }

  private toScreenPreference(preference: Parameters<typeof mapApiScreenPreference>[0]) {
    return mapApiScreenPreference(preference, createDefaultTenantGridPreference(), TENANT_SORT_OPTIONS);
  }

  private applyColumnCollection(columns: ScreenColumnPreference<TenantColumnKey>[]) {
    this.screenPreference.update((preference) => ({
      ...preference,
      columns: columns.map((column, index) => ({
        ...column,
        displayOrder: (index + 1) * 10
      }))
    }));
  }

  private updateColumnWidth(columnKey: TenantColumnKey, width: number) {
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

  private persistGridLayoutSilently(errorMessage: string) {
    const preference = this.screenPreference();
    this.screenPreferenceApi
      .updatePreference(
        TENANTS_SCREEN_KEY,
        toUpdateScreenPreferenceRequest({
          pageSize: preference.pageSize,
          defaultSortBy: preference.defaultSortBy,
          columns: preference.columns
        })
      )
      .subscribe({
        error: (error: unknown) => {
          this.snackBar.open(readApiErrorMessage(error, errorMessage), 'Dismiss', {
            duration: 5000
          });
        }
      });
  }

  private getColumnExportValue(tenant: Tenant, columnKey: TenantColumnKey) {
    return this.getColumnText(tenant, columnKey);
  }

  private reloadTenants(showErrorToast = false) {
    this.facade.loadTenants().subscribe({
      error: (error: unknown) => {
        if (showErrorToast) {
          this.snackBar.open(readApiErrorMessage(error, 'Unable to refresh tenants.'), 'Dismiss', {
            duration: 5000
          });
        }
      }
    });
  }

  private resizeState: {
    columnKey: TenantColumnKey;
    startX: number;
    startWidth: number;
  } | null = null;
}
