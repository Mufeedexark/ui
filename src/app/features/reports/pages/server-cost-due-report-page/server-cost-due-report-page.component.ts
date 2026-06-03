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
import { ScreenGridPreferenceFormValue } from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import { ScreenGridPreferencesDialogComponent } from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import { ReportsApiService } from '../../data-access/reports-api.service';
import {
  SERVER_COST_DUE_REPORT_SCREEN_KEY,
  SERVER_COST_DUE_REPORT_SORT_OPTIONS,
  ServerCostDueReportColumnKey,
  ServerCostDueReportGridPreference,
  ServerCostDueReportRow,
  ServerCostDueReportSortOption,
  createDefaultServerCostDueReportGridPreference
} from '../../data-access/reports.models';

@Component({
  selector: 'app-server-cost-due-report-page',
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
  templateUrl: './server-cost-due-report-page.component.html',
  styleUrl: './server-cost-due-report-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ServerCostDueReportPageComponent {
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
  protected readonly daysControl = new FormControl(30, { nonNullable: true });
  protected readonly pageSizeControl = new FormControl(10, { nonNullable: true });
  protected readonly sortControl = new FormControl<ServerCostDueReportSortOption>('serverCostNextDueDate', { nonNullable: true });
  protected readonly sortOptions = SERVER_COST_DUE_REPORT_SORT_OPTIONS;
  protected readonly defaultScreenPreference = createDefaultServerCostDueReportGridPreference();
  protected readonly sortDirection = signal<GridSortDirection>('asc');
  protected readonly canPersonalizeView = this.sessionService.isAuthenticated();

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly rows = signal<ServerCostDueReportRow[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly isPreferenceDialogOpen = signal(false);
  protected readonly isPreferenceSaving = signal(false);
  protected readonly resizingColumnKey = signal<ServerCostDueReportColumnKey | null>(null);
  protected readonly screenPreference = signal<ServerCostDueReportGridPreference>(createDefaultServerCostDueReportGridPreference());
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
  protected readonly dayRangeSelectOptions = toSearchableSelectOptions([
    { value: 7, label: 'Next 7 days', searchText: '7 days next 7' },
    { value: 15, label: 'Next 15 days', searchText: '15 days next 15' },
    { value: 30, label: 'Next 30 days', searchText: '30 days next 30' },
    { value: 60, label: 'Next 60 days', searchText: '60 days next 60' }
  ]);
  protected readonly countrySelectOptions = computed(() => createCountrySelectOptions(this.countries()));
  protected readonly currencySelectOptions = computed(() => createCurrencyCodeOptions(this.currencyOptions()));
  protected readonly sortSelectOptions = mapSortOptionsToSearchableSelectOptions(this.sortOptions);
  protected readonly pageSizeOptions = createPageSizeOptions([10, 20, 50, 100, 0]);

  protected readonly hasResults = computed(() => this.rows().length > 0);
  protected readonly dueWithin7DaysCount = computed(() => this.rows().filter((row) => row.daysUntilDue <= 7).length);
  protected readonly visibleAmount = computed(() => this.formatCurrencySummary(this.groupRowsByCurrency(this.rows())));
  protected readonly totalPages = computed(() => getTotalPages(this.totalCount(), this.pageSize()));
  protected readonly canExport = this.sessionService.hasPermission(APP_PERMISSIONS.reports.subscriptions.serverCostDue.export);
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
  protected readonly pageRangeLabel = computed(() =>
    getPageRangeLabel(this.totalCount(), this.pageNumber(), this.pageSize(), '0 server-cost rows', 'All {count} server-cost rows')
  );

  constructor() {
    const daysParam = this.route.snapshot.queryParamMap.get('days');
    const countryIdParam = this.route.snapshot.queryParamMap.get('countryId');
    const currencyCodeParam = this.route.snapshot.queryParamMap.get('currencyCode');

    if (daysParam && !Number.isNaN(Number(daysParam))) {
      this.daysControl.setValue(Number(daysParam), { emitEvent: false });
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
  }

  @HostListener('document:pointermove', ['$event'])
  protected handleDocumentPointerMove(event: PointerEvent) {
    if (!this.resizeState) {
      return;
    }

    const nextWidth = Math.max(90, Math.min(420, this.resizeState.startWidth + (event.clientX - this.resizeState.startX)));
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

  protected trackByRow = (_index: number, row: ServerCostDueReportRow) => row.subscriptionId;
  protected trackByColumn = (_index: number, column: { columnKey: ServerCostDueReportColumnKey }) => column.columnKey;

  protected refresh() {
    this.loadReport(true);
  }

  protected togglePreferenceDialog() {
    this.isPreferenceDialogOpen.update((value) => !value);
  }

  protected closePreferenceDialog() {
    this.isPreferenceDialogOpen.set(false);
  }

  protected reorderVisibleColumns(event: CdkDragDrop<ScreenColumnPreference<ServerCostDueReportColumnKey>[]>) {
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

  protected startColumnResize(event: PointerEvent, columnKey: ServerCostDueReportColumnKey, width: number | null | undefined) {
    event.preventDefault();
    event.stopPropagation();

    this.resizeState = {
      columnKey,
      startX: event.clientX,
      startWidth: width ?? 140
    };
    this.resizingColumnKey.set(columnKey);
  }

  protected sortByColumn(column: ScreenColumnPreference<ServerCostDueReportColumnKey>, event: MouseEvent) {
    event.stopPropagation();
    const sortKey = getColumnSortKey<ServerCostDueReportSortOption>(column);

    if (!sortKey) {
      return;
    }

    this.sortDirection.set(getNextGridSortDirection(this.sortControl.value, sortKey, this.sortDirection()));
    this.sortControl.setValue(sortKey, { emitEvent: false });
    this.pageNumber.set(1);
    this.loadReport();
  }

  protected isSortedColumn(column: ScreenColumnPreference<ServerCostDueReportColumnKey>) {
    return isGridColumnSorted(column, this.sortControl.value);
  }

  protected savePreferences(value: ScreenGridPreferenceFormValue<ServerCostDueReportColumnKey, ServerCostDueReportSortOption>) {
    this.isPreferenceSaving.set(true);
    this.screenPreferenceApi
      .updatePreference(SERVER_COST_DUE_REPORT_SCREEN_KEY, toUpdateScreenPreferenceRequest(value))
      .pipe(finalize(() => this.isPreferenceSaving.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to save report personalization.');
          }

          this.applyPreference(this.toScreenPreference(response.data), true);
          this.isPreferenceDialogOpen.set(false);
          this.snackBar.open('Server cost due report view updated.', 'Close', { duration: 3000 });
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
        days: this.daysControl.value,
        countryId: this.countryIdControl.value ?? null,
        currencyCode: this.currencyCodeControl.value || null
      },
      queryParamsHandling: 'merge'
    });
    this.loadReport();
  }

  protected exportRows() {
    const count = this.exportService.exportCsv({
      fileName: 'server-cost-due-report',
      rows: this.rows(),
      columns: this.exportColumns().map((column) => ({
        header: column.label,
        value: (row: ServerCostDueReportRow) => this.getColumnExportValue(row, column.columnKey)
      }))
    });

    this.snackBar.open(count ? `Exported ${count} server-cost row(s).` : 'No rows available to export.', 'Close', {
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

  protected getColumnText(row: ServerCostDueReportRow, columnKey: ServerCostDueReportColumnKey) {
    switch (columnKey) {
      case 'tenantName':
        return row.tenantName;
      case 'productName':
        return row.productName;
      case 'planName':
        return row.planName;
      case 'instanceKey':
        return row.instanceKey;
      case 'serverCostNextDueDate':
        return row.serverCostNextDueDate;
      case 'daysUntilDue':
        return row.daysUntilDue <= 0 ? 'Due now' : `${row.daysUntilDue} day(s)`;
      case 'serverCostAmount':
        return `${this.amountFormatter.format(row.serverCostAmount)} ${row.currency}`;
      case 'currency':
        return row.currency;
      case 'hostingMode':
        return row.hostingMode || 'Not set';
      case 'billingCycle':
        return row.billingCycle || 'Not set';
      case 'subscriptionStatus':
        return row.subscriptionStatus;
      default:
        return '';
    }
  }

  protected isStatusColumn(columnKey: ServerCostDueReportColumnKey) {
    return columnKey === 'subscriptionStatus';
  }

  private initializePage() {
    this.screenPreferenceApi.getPreference(SERVER_COST_DUE_REPORT_SCREEN_KEY).subscribe({
      next: (response) => {
        const preference =
          response.success && response.data
            ? this.toScreenPreference(response.data)
            : cloneScreenPreference(createDefaultServerCostDueReportGridPreference());
        this.applyPreference(preference);
        this.loadReport();
      },
      error: () => {
        this.applyPreference(cloneScreenPreference(createDefaultServerCostDueReportGridPreference()));
        this.loadReport();
      }
    });
  }

  private applyPreference(preference: ServerCostDueReportGridPreference, reload = false) {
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
    return mapApiScreenPreference(
      preference,
      createDefaultServerCostDueReportGridPreference(),
      SERVER_COST_DUE_REPORT_SORT_OPTIONS
    );
  }

  private applyColumnCollection(columns: ScreenColumnPreference<ServerCostDueReportColumnKey>[]) {
    this.screenPreference.update((preference) => ({
      ...preference,
      columns: columns.map((column, index) => ({
        ...column,
        displayOrder: (index + 1) * 10
      }))
    }));
  }

  private updateColumnWidth(columnKey: ServerCostDueReportColumnKey, width: number) {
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
        SERVER_COST_DUE_REPORT_SCREEN_KEY,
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

  private getColumnExportValue(row: ServerCostDueReportRow, columnKey: ServerCostDueReportColumnKey) {
    switch (columnKey) {
      case 'serverCostAmount':
        return row.serverCostAmount;
      default:
        return this.getColumnText(row, columnKey);
    }
  }

  private loadReport(showToast = false) {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.reportsApi
      .getServerCostDueSubscriptions({
        pageNumber: this.pageNumber(),
        pageSize: this.pageSize(),
        searchTerm: this.searchControl.value,
        sortBy: this.sortControl.value,
        sortDirection: this.sortDirection(),
        countryId: this.countryIdControl.value ?? undefined,
        currencyCode: this.currencyCodeControl.value || undefined,
        days: this.daysControl.value
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load server cost due report.');
          }

          this.rows.set(response.data.items);
          this.totalCount.set(response.data.totalCount);
          this.pageNumber.set(response.data.pageNumber);
          this.pageSize.set(response.data.pageSize);
        },
        error: (error: unknown) => {
          const message = readApiErrorMessage(error, 'Unable to load server cost due report.');
          this.errorMessage.set(message);
          if (showToast) {
            this.snackBar.open(message, 'Dismiss', { duration: 5000 });
          }
        }
      });
  }

  private resizeState: {
    columnKey: ServerCostDueReportColumnKey;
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

  private groupRowsByCurrency(rows: ServerCostDueReportRow[]) {
    const grouped = new Map<string, number>();

    rows.forEach((row) => {
      grouped.set(row.currency, (grouped.get(row.currency) ?? 0) + row.serverCostAmount);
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
