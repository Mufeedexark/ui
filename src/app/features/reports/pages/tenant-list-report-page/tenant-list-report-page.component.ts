import { CommonModule, DatePipe } from '@angular/common';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { debounceTime, distinctUntilChanged, finalize } from 'rxjs';

import { APP_PERMISSIONS } from '../../../../core/auth/app-permissions';
import { SessionService } from '../../../../core/auth/session.service';
import { readApiErrorMessage } from '../../../../core/http/api-error.utils';
import { AmountByCurrency } from '../../../../core/models/amount-by-currency.model';
import { getPageRangeLabel, getTotalPages } from '../../../../core/pagination/pagination.utils';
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
import { Country, CountryApiService } from '../../../../core/services/country-api.service';
import { GridExportService } from '../../../../core/services/grid-export.service';
import { UIScreenPreferenceApiService } from '../../../../core/services/ui-screen-preference-api.service';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { SearchableSelectComponent } from '../../../../shared/ui/searchable-select/searchable-select.component';
import {
  createCountrySelectOptions,
  createCurrencyCodeOptions,
  createPageSizeOptions,
  mapSortOptionsToSearchableSelectOptions,
  toSearchableSelectOptions
} from '../../../../shared/ui/searchable-select/searchable-select.utils';
import {
  ScreenGridPreferenceFormValue
} from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import { ScreenGridPreferencesDialogComponent } from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import { ReportsApiService } from '../../data-access/reports-api.service';
import {
  TENANT_LIST_REPORT_SCREEN_KEY,
  TENANT_LIST_REPORT_SORT_OPTIONS,
  TenantListReportColumnKey,
  TenantListReportGridPreference,
  TenantListReportRow,
  TenantListReportSortOption,
  createDefaultTenantListReportGridPreference
} from '../../data-access/reports.models';

@Component({
  selector: 'app-tenant-list-report-page',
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
    MatSnackBarModule,
    MatTooltipModule,
    PageHeaderComponent,
    RouterLink,
    SearchableSelectComponent,
    ScreenGridPreferencesDialogComponent
  ],
  templateUrl: './tenant-list-report-page.component.html',
  styleUrl: './tenant-list-report-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenantListReportPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly reportsApi = inject(ReportsApiService);
  private readonly countryApi = inject(CountryApiService);
  private readonly exportService = inject(GridExportService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly screenPreferenceApi = inject(UIScreenPreferenceApiService);
  protected readonly sessionService = inject(SessionService);
  private readonly datePipe = new DatePipe('en-US');
  private readonly decimalFormatter = new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0
  });

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly countryIdControl = new FormControl<number | null>(null);
  protected readonly currencyCodeControl = new FormControl('', { nonNullable: true });
  protected readonly pageSizeControl = new FormControl(10, { nonNullable: true });
  protected readonly sortControl = new FormControl<TenantListReportSortOption>('tenantName', { nonNullable: true });
  protected readonly statusControl = new FormControl('all', { nonNullable: true });
  protected readonly sortOptions = TENANT_LIST_REPORT_SORT_OPTIONS;
  protected readonly defaultScreenPreference = createDefaultTenantListReportGridPreference();
  protected readonly sortDirection = signal<GridSortDirection>('asc');
  protected readonly canPersonalizeView = this.sessionService.isAuthenticated();

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly rows = signal<TenantListReportRow[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly isPreferenceDialogOpen = signal(false);
  protected readonly isPreferenceSaving = signal(false);
  protected readonly resizingColumnKey = signal<TenantListReportColumnKey | null>(null);
  protected readonly screenPreference = signal<TenantListReportGridPreference>(createDefaultTenantListReportGridPreference());
  protected readonly countries = signal<Country[]>([]);
  protected readonly currencyOptions = computed(() =>
    Array.from(
      new Set(
        this.countries()
          .map((country) => country.currencyCode)
          .filter((value): value is string => !!value)
      )
    ).sort((left, right) => left.localeCompare(right))
  );
  protected readonly statusFilterOptions = toSearchableSelectOptions([
    { value: 'all', label: 'All statuses', searchText: 'all statuses' },
    { value: 'Pending', label: 'Pending', searchText: 'pending' },
    { value: 'Active', label: 'Active', searchText: 'active' },
    { value: 'Inactive', label: 'Inactive', searchText: 'inactive' },
    { value: 'Suspended', label: 'Suspended', searchText: 'suspended' }
  ]);
  protected readonly countrySelectOptions = computed(() => createCountrySelectOptions(this.countries()));
  protected readonly currencySelectOptions = computed(() => createCurrencyCodeOptions(this.currencyOptions()));
  protected readonly sortSelectOptions = mapSortOptionsToSearchableSelectOptions(this.sortOptions);
  protected readonly pageSizeOptions = createPageSizeOptions([10, 20, 50, 100, 0]);

  protected readonly hasResults = computed(() => this.rows().length > 0);
  protected readonly activeSubscriptionsOnPage = computed(() =>
    this.rows().reduce((sum, row) => sum + row.activeSubscriptionCount, 0)
  );
  protected readonly paymentPendingOnPage = computed(() =>
    this.rows().reduce((sum, row) => sum + row.paymentPendingSubscriptionCount, 0)
  );
  protected readonly outstandingVisibleAmount = computed(() =>
    this.formatCurrencySummary(this.groupAmountsByCurrency(this.rows().flatMap((row) => row.outstandingReceivablesByCurrency)))
  );
  protected readonly totalPages = computed(() => getTotalPages(this.totalCount(), this.pageSize()));
  protected readonly canExport = this.sessionService.hasPermission(APP_PERMISSIONS.reports.tenants.list.export);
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
  protected readonly tableTemplateColumns = computed(() =>
    this.visibleColumns().length
      ? this.visibleColumns().map((column) => `minmax(${column.width ?? 140}px, ${column.width ?? 140}px)`).join(' ')
      : 'minmax(12rem, 1fr)'
  );
  protected readonly pageRangeLabel = computed(() => {
    return getPageRangeLabel(
      this.totalCount(),
      this.pageNumber(),
      this.pageSize(),
      '0 tenants',
      'All {count} tenants'
    );
  });

  constructor() {
    const status = this.route.snapshot.queryParamMap.get('status');
    const countryIdParam = this.route.snapshot.queryParamMap.get('countryId');
    const currencyCodeParam = this.route.snapshot.queryParamMap.get('currencyCode');
    if (status && ['Pending', 'Active', 'Inactive', 'Suspended'].includes(status)) {
      this.statusControl.setValue(status, { emitEvent: false });
    }

    if (countryIdParam && !Number.isNaN(Number(countryIdParam))) {
      this.countryIdControl.setValue(Number(countryIdParam), { emitEvent: false });
    }

    if (currencyCodeParam) {
      this.currencyCodeControl.setValue(currencyCodeParam, { emitEvent: false });
    }

    this.loadCountries();
    this.initializePage();

    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.pageNumber.set(1);
        this.loadReport();
      });

    this.pageSizeControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.pageSize.set(value);
      this.pageNumber.set(1);
      this.loadReport();
    });

    this.sortControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.sortDirection.set('asc');
      this.pageNumber.set(1);
      this.loadReport();
    });

    this.statusControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.pageNumber.set(1);
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: value === 'all' ? { status: null } : { status: value },
        queryParamsHandling: 'merge'
      });
      this.loadReport();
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

  protected trackByRow = (_index: number, row: TenantListReportRow) => row.tenantId;
  protected trackByColumn = (_index: number, column: { columnKey: TenantListReportColumnKey }) => column.columnKey;

  protected refresh() {
    this.loadReport(true);
  }

  protected togglePreferenceDialog() {
    this.isPreferenceDialogOpen.update((value) => !value);
  }

  protected closePreferenceDialog() {
    this.isPreferenceDialogOpen.set(false);
  }

  protected reorderVisibleColumns(event: CdkDragDrop<ScreenColumnPreference<TenantListReportColumnKey>[]>) {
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
    columnKey: TenantListReportColumnKey,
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

  protected sortByColumn(column: ScreenColumnPreference<TenantListReportColumnKey>, event: MouseEvent) {
    event.stopPropagation();
    const sortKey = getColumnSortKey<TenantListReportSortOption>(column);

    if (!sortKey) {
      return;
    }

    this.sortDirection.set(getNextGridSortDirection(this.sortControl.value, sortKey, this.sortDirection()));
    this.sortControl.setValue(sortKey, { emitEvent: false });
    this.pageNumber.set(1);
    this.loadReport();
  }

  protected isSortedColumn(column: ScreenColumnPreference<TenantListReportColumnKey>) {
    return isGridColumnSorted(column, this.sortControl.value);
  }

  protected savePreferences(
    value: ScreenGridPreferenceFormValue<TenantListReportColumnKey, TenantListReportSortOption>
  ) {
    this.isPreferenceSaving.set(true);
    this.screenPreferenceApi
      .updatePreference(TENANT_LIST_REPORT_SCREEN_KEY, toUpdateScreenPreferenceRequest(value))
      .pipe(finalize(() => this.isPreferenceSaving.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to save report personalization.');
          }

          this.applyPreference(this.toScreenPreference(response.data), true);
          this.isPreferenceDialogOpen.set(false);
          this.snackBar.open('Tenant list view updated.', 'Close', { duration: 3000 });
        },
        error: (error: unknown) => {
          this.snackBar.open(readApiErrorMessage(error, 'Unable to save report personalization.'), 'Dismiss', {
            duration: 5000
          });
        }
      });
  }

  protected applyFilters() {
    this.pageNumber.set(1);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        status: this.statusControl.value === 'all' ? null : this.statusControl.value,
        countryId: this.countryIdControl.value ?? null,
        currencyCode: this.currencyCodeControl.value || null
      },
      queryParamsHandling: 'merge'
    });
    this.loadReport();
  }

  protected exportRows() {
    const count = this.exportService.exportCsv({
      fileName: 'tenant-list-report',
      rows: this.rows(),
      columns: this.exportColumns().map((column) => ({
        header: column.label,
        value: (row: TenantListReportRow) => this.getColumnExportValue(row, column.columnKey)
      }))
    });

    this.snackBar.open(count ? `Exported ${count} tenant row(s).` : 'No rows available to export.', 'Close', {
      duration: 3000
    });
  }

  protected previousPage() {
    if (this.pageNumber() <= 1 || this.isLoading()) {
      return;
    }

    this.pageNumber.update((value) => value - 1);
    this.loadReport();
  }

  protected nextPage() {
    if (this.pageNumber() >= this.totalPages() || this.isLoading()) {
      return;
    }

    this.pageNumber.update((value) => value + 1);
    this.loadReport();
  }

  protected getColumnText(row: TenantListReportRow, columnKey: TenantListReportColumnKey) {
    switch (columnKey) {
      case 'tenantName':
        return row.tenantName;
      case 'legalName':
        return row.legalName;
      case 'contactPerson':
        return row.contactPerson;
      case 'email':
        return row.email;
      case 'phone':
        return row.phone || 'Not provided';
      case 'countryName':
        return row.countryName;
      case 'status':
        return row.status;
      case 'subscriptionCount':
        return `${row.subscriptionCount}`;
      case 'activeSubscriptionCount':
        return `${row.activeSubscriptionCount}`;
      case 'paymentPendingSubscriptionCount':
        return `${row.paymentPendingSubscriptionCount}`;
      case 'outstandingReceivablesAmount':
        return this.formatCurrencySummary(row.outstandingReceivablesByCurrency);
      case 'lastPaymentDateUtc':
        return row.lastPaymentDateUtc
          ? this.datePipe.transform(row.lastPaymentDateUtc, 'medium') ?? row.lastPaymentDateUtc
          : 'No confirmed payment';
      default:
        return '';
    }
  }

  protected isStatusColumn(columnKey: TenantListReportColumnKey) {
    return columnKey === 'status';
  }

  private initializePage() {
    this.screenPreferenceApi.getPreference(TENANT_LIST_REPORT_SCREEN_KEY).subscribe({
      next: (response) => {
        const preference = response.success && response.data
          ? this.toScreenPreference(response.data)
          : cloneScreenPreference(createDefaultTenantListReportGridPreference());
        this.applyPreference(preference);
        this.loadReport();
      },
      error: () => {
        this.applyPreference(cloneScreenPreference(createDefaultTenantListReportGridPreference()));
        this.loadReport();
      }
    });
  }

  private applyPreference(preference: TenantListReportGridPreference, reload = false) {
    this.screenPreference.set(preference);
    this.pageSize.set(preference.pageSize);
    this.pageSizeControl.setValue(preference.pageSize, { emitEvent: false });
    this.sortControl.setValue(preference.defaultSortBy, { emitEvent: false });
    this.sortDirection.set('asc');

    if (reload) {
      this.pageNumber.set(1);
      this.loadReport();
    }
  }

  private toScreenPreference(preference: Parameters<typeof mapApiScreenPreference>[0]) {
    return mapApiScreenPreference(preference, createDefaultTenantListReportGridPreference(), TENANT_LIST_REPORT_SORT_OPTIONS);
  }

  private applyColumnCollection(columns: ScreenColumnPreference<TenantListReportColumnKey>[]) {
    this.screenPreference.update((preference) => ({
      ...preference,
      columns: columns.map((column, index) => ({
        ...column,
        displayOrder: (index + 1) * 10
      }))
    }));
  }

  private updateColumnWidth(columnKey: TenantListReportColumnKey, width: number) {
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
        TENANT_LIST_REPORT_SCREEN_KEY,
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

  private loadReport(showToast = false) {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.reportsApi
      .getTenantList({
        pageNumber: this.pageNumber(),
        pageSize: this.pageSize(),
        searchTerm: this.searchControl.value,
        sortBy: this.sortControl.value,
        sortDirection: this.sortDirection(),
        status: this.statusControl.value === 'all' ? undefined : this.statusControl.value,
        countryId: this.countryIdControl.value ?? undefined,
        currencyCode: this.currencyCodeControl.value || undefined
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load tenant list report.');
          }

          this.rows.set(response.data.items);
          this.totalCount.set(response.data.totalCount);
          this.pageNumber.set(response.data.pageNumber);
          this.pageSize.set(response.data.pageSize);
        },
        error: (error: unknown) => {
          const message = readApiErrorMessage(error, 'Unable to load tenant list report.');
          this.errorMessage.set(message);
          if (showToast) {
            this.snackBar.open(message, 'Dismiss', { duration: 5000 });
          }
        }
      });
  }

  private getColumnExportValue(row: TenantListReportRow, columnKey: TenantListReportColumnKey) {
    switch (columnKey) {
      case 'subscriptionCount':
        return row.subscriptionCount;
      case 'activeSubscriptionCount':
        return row.activeSubscriptionCount;
      case 'paymentPendingSubscriptionCount':
        return row.paymentPendingSubscriptionCount;
      case 'outstandingReceivablesAmount':
        return this.formatCurrencySummary(row.outstandingReceivablesByCurrency);
      default:
        return this.getColumnText(row, columnKey);
    }
  }

  private resizeState: {
    columnKey: TenantListReportColumnKey;
    startX: number;
    startWidth: number;
  } | null = null;

  private loadCountries() {
    this.countryApi
      .getActive()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (countries) => this.countries.set(countries),
        error: () => this.countries.set([])
      });
  }

  protected formatCurrencySummary(amounts: AmountByCurrency[]) {
    if (!amounts.length) {
      return '0';
    }

    return amounts.map((item) => `${item.currencyCode} ${this.decimalFormatter.format(item.amount)}`).join(' | ');
  }

  private groupAmountsByCurrency(amounts: AmountByCurrency[]) {
    const grouped = new Map<string, number>();

    amounts.forEach((item) => {
      grouped.set(item.currencyCode, (grouped.get(item.currencyCode) ?? 0) + item.amount);
    });

    return Array.from(grouped.entries())
      .map(([currencyCode, amount]) => ({ currencyCode, amount }))
      .sort((left, right) => left.currencyCode.localeCompare(right.currencyCode));
  }
}
