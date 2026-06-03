import { CommonModule } from '@angular/common';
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
  PAYMENT_DUE_REPORT_SCREEN_KEY,
  PAYMENT_DUE_REPORT_SORT_OPTIONS,
  PaymentDueReportColumnKey,
  PaymentDueReportGridPreference,
  PaymentDueReportRow,
  PaymentDueReportSortOption,
  createDefaultPaymentDueReportGridPreference
} from '../../data-access/reports.models';

@Component({
  selector: 'app-payment-due-report-page',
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
  templateUrl: './payment-due-report-page.component.html',
  styleUrl: './payment-due-report-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PaymentDueReportPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly reportsApi = inject(ReportsApiService);
  private readonly countryApi = inject(CountryApiService);
  private readonly exportService = inject(GridExportService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly screenPreferenceApi = inject(UIScreenPreferenceApiService);
  protected readonly sessionService = inject(SessionService);
  private readonly amountFormatter = new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  private readonly decimalFormatter = new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0
  });

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly countryIdControl = new FormControl<number | null>(null);
  protected readonly currencyCodeControl = new FormControl('', { nonNullable: true });
  protected readonly pageSizeControl = new FormControl(10, { nonNullable: true });
  protected readonly sortControl = new FormControl<PaymentDueReportSortOption>('dueDate', { nonNullable: true });
  protected readonly scopeControl = new FormControl<'all' | 'overdue'>('all', { nonNullable: true });
  protected readonly sortOptions = PAYMENT_DUE_REPORT_SORT_OPTIONS;
  protected readonly defaultScreenPreference = createDefaultPaymentDueReportGridPreference();
  protected readonly sortDirection = signal<GridSortDirection>('asc');
  protected readonly canPersonalizeView = this.sessionService.isAuthenticated();

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly rows = signal<PaymentDueReportRow[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly isPreferenceDialogOpen = signal(false);
  protected readonly isPreferenceSaving = signal(false);
  protected readonly resizingColumnKey = signal<PaymentDueReportColumnKey | null>(null);
  protected readonly screenPreference = signal<PaymentDueReportGridPreference>(createDefaultPaymentDueReportGridPreference());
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
  protected readonly scopeSelectOptions = toSearchableSelectOptions([
    { value: 'all', label: 'All due subscriptions', searchText: 'all due subscriptions' },
    { value: 'overdue', label: 'Overdue only', searchText: 'overdue only' }
  ]);
  protected readonly countrySelectOptions = computed(() => createCountrySelectOptions(this.countries()));
  protected readonly currencySelectOptions = computed(() => createCurrencyCodeOptions(this.currencyOptions()));
  protected readonly sortSelectOptions = mapSortOptionsToSearchableSelectOptions(this.sortOptions);
  protected readonly pageSizeOptions = createPageSizeOptions([10, 20, 50, 100, 0]);

  protected readonly hasResults = computed(() => this.rows().length > 0);
  protected readonly overdueVisibleCount = computed(() => this.rows().filter((row) => row.isOverdue).length);
  protected readonly visibleAmount = computed(() =>
    this.formatCurrencySummary(this.groupRowsByCurrency(this.rows()))
  );
  protected readonly totalPages = computed(() => getTotalPages(this.totalCount(), this.pageSize()));
  protected readonly canExport = this.sessionService.hasPermission(APP_PERMISSIONS.reports.subscriptions.paymentDue.export);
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
      '0 due subscriptions',
      'All {count} due subscriptions'
    );
  });

  constructor() {
    const overdueOnly = this.route.snapshot.queryParamMap.get('overdueOnly') === 'true';
    const countryIdParam = this.route.snapshot.queryParamMap.get('countryId');
    const currencyCodeParam = this.route.snapshot.queryParamMap.get('currencyCode');
    this.scopeControl.setValue(overdueOnly ? 'overdue' : 'all', { emitEvent: false });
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

    this.scopeControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.pageNumber.set(1);
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: value === 'overdue' ? { overdueOnly: true } : { overdueOnly: null },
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

  protected trackByRow = (_index: number, row: PaymentDueReportRow) => row.subscriptionId;
  protected trackByColumn = (_index: number, column: { columnKey: PaymentDueReportColumnKey }) => column.columnKey;

  protected refresh() {
    this.loadReport(true);
  }

  protected togglePreferenceDialog() {
    this.isPreferenceDialogOpen.update((value) => !value);
  }

  protected closePreferenceDialog() {
    this.isPreferenceDialogOpen.set(false);
  }

  protected reorderVisibleColumns(event: CdkDragDrop<ScreenColumnPreference<PaymentDueReportColumnKey>[]>) {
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
    columnKey: PaymentDueReportColumnKey,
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

  protected sortByColumn(column: ScreenColumnPreference<PaymentDueReportColumnKey>, event: MouseEvent) {
    event.stopPropagation();
    const sortKey = getColumnSortKey<PaymentDueReportSortOption>(column);

    if (!sortKey) {
      return;
    }

    this.sortDirection.set(getNextGridSortDirection(this.sortControl.value, sortKey, this.sortDirection()));
    this.sortControl.setValue(sortKey, { emitEvent: false });
    this.pageNumber.set(1);
    this.loadReport();
  }

  protected isSortedColumn(column: ScreenColumnPreference<PaymentDueReportColumnKey>) {
    return isGridColumnSorted(column, this.sortControl.value);
  }

  protected savePreferences(
    value: ScreenGridPreferenceFormValue<PaymentDueReportColumnKey, PaymentDueReportSortOption>
  ) {
    this.isPreferenceSaving.set(true);
    this.screenPreferenceApi
      .updatePreference(PAYMENT_DUE_REPORT_SCREEN_KEY, toUpdateScreenPreferenceRequest(value))
      .pipe(finalize(() => this.isPreferenceSaving.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to save report personalization.');
          }

          this.applyPreference(this.toScreenPreference(response.data), true);
          this.isPreferenceDialogOpen.set(false);
          this.snackBar.open('Payment due report view updated.', 'Close', { duration: 3000 });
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
        overdueOnly: this.scopeControl.value === 'overdue' ? true : null,
        countryId: this.countryIdControl.value ?? null,
        currencyCode: this.currencyCodeControl.value || null
      },
      queryParamsHandling: 'merge'
    });
    this.loadReport();
  }

  protected exportRows() {
    const count = this.exportService.exportCsv({
      fileName: this.scopeControl.value === 'overdue' ? 'overdue-subscriptions-report' : 'payment-due-subscriptions-report',
      rows: this.rows(),
      columns: this.exportColumns().map((column) => ({
        header: column.label,
        value: (row: PaymentDueReportRow) => this.getColumnExportValue(row, column.columnKey)
      }))
    });

    this.snackBar.open(
      count ? `Exported ${count} payment-due row(s).` : 'No rows available to export.',
      'Close',
      { duration: 3000 }
    );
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

  protected getColumnText(row: PaymentDueReportRow, columnKey: PaymentDueReportColumnKey) {
    switch (columnKey) {
      case 'productPlan':
        return `${row.productName} / ${row.planName}`;
      case 'tenantName':
        return row.tenantName;
      case 'dueDate':
        return row.dueDate;
      case 'daysUntilDue':
        return row.isOverdue ? `${row.daysUntilDue * -1} day(s) overdue` : `Due in ${row.daysUntilDue} day(s)`;
      case 'accessWindow':
        return this.getAccessWindowText(row);
      case 'status':
        return row.isOverdue ? 'Overdue' : row.status;
      case 'agreedAmount':
        return `${this.amountFormatter.format(row.agreedAmount)} ${row.currency}`;
      case 'currency':
        return row.currency;
      case 'instanceKey':
        return row.instanceKey;
      case 'trialEnd':
        return row.trialEnd ?? 'Not set';
      case 'graceUntil':
        return row.graceUntil ?? 'Not set';
      default:
        return '';
    }
  }

  protected isStatusColumn(columnKey: PaymentDueReportColumnKey) {
    return columnKey === 'status';
  }

  private initializePage() {
    this.screenPreferenceApi.getPreference(PAYMENT_DUE_REPORT_SCREEN_KEY).subscribe({
      next: (response) => {
        const preference = response.success && response.data
          ? this.toScreenPreference(response.data)
          : cloneScreenPreference(createDefaultPaymentDueReportGridPreference());
        this.applyPreference(preference);
        this.loadReport();
      },
      error: () => {
        this.applyPreference(cloneScreenPreference(createDefaultPaymentDueReportGridPreference()));
        this.loadReport();
      }
    });
  }

  private applyPreference(preference: PaymentDueReportGridPreference, reload = false) {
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
    return mapApiScreenPreference(preference, createDefaultPaymentDueReportGridPreference(), PAYMENT_DUE_REPORT_SORT_OPTIONS);
  }

  private applyColumnCollection(columns: ScreenColumnPreference<PaymentDueReportColumnKey>[]) {
    this.screenPreference.update((preference) => ({
      ...preference,
      columns: columns.map((column, index) => ({
        ...column,
        displayOrder: (index + 1) * 10
      }))
    }));
  }

  private updateColumnWidth(columnKey: PaymentDueReportColumnKey, width: number) {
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
        PAYMENT_DUE_REPORT_SCREEN_KEY,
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

  private getColumnExportValue(row: PaymentDueReportRow, columnKey: PaymentDueReportColumnKey) {
    switch (columnKey) {
      case 'agreedAmount':
        return row.agreedAmount;
      case 'status':
        return row.isOverdue ? 'Overdue' : row.status;
      default:
        return this.getColumnText(row, columnKey);
    }
  }

  private getAccessWindowText(row: PaymentDueReportRow) {
    if (row.graceUntil) {
      return `Grace until ${row.graceUntil}`;
    }

    if (row.currentPeriodEnd) {
      return `Period ended ${row.currentPeriodEnd}`;
    }

    if (row.trialEnd) {
      return `Trial ended ${row.trialEnd}`;
    }

    return `Start ${row.startDate}`;
  }

  private loadReport(showToast = false) {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.reportsApi
      .getPaymentDueSubscriptions({
        pageNumber: this.pageNumber(),
        pageSize: this.pageSize(),
        searchTerm: this.searchControl.value,
        sortBy: this.sortControl.value,
        sortDirection: this.sortDirection(),
        countryId: this.countryIdControl.value ?? undefined,
        currencyCode: this.currencyCodeControl.value || undefined,
        overdueOnly: this.scopeControl.value === 'overdue'
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load payment due report.');
          }

          this.rows.set(response.data.items);
          this.totalCount.set(response.data.totalCount);
          this.pageNumber.set(response.data.pageNumber);
          this.pageSize.set(response.data.pageSize);
        },
        error: (error: unknown) => {
          const message = readApiErrorMessage(error, 'Unable to load payment due report.');
          this.errorMessage.set(message);
          if (showToast) {
            this.snackBar.open(message, 'Dismiss', { duration: 5000 });
          }
        }
      });
  }

  private resizeState: {
    columnKey: PaymentDueReportColumnKey;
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

  private groupRowsByCurrency(rows: PaymentDueReportRow[]) {
    const grouped = new Map<string, number>();

    rows.forEach((row) => {
      grouped.set(row.currency, (grouped.get(row.currency) ?? 0) + row.agreedAmount);
    });

    return Array.from(grouped.entries())
      .map(([currencyCode, amount]) => ({ currencyCode, amount }))
      .sort((left, right) => left.currencyCode.localeCompare(right.currencyCode));
  }

  private formatCurrencySummary(amounts: AmountByCurrency[]) {
    if (!amounts.length) {
      return '0';
    }

    return amounts.map((item) => `${item.currencyCode} ${this.decimalFormatter.format(item.amount)}`).join(' | ');
  }
}
