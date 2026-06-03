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
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged, finalize } from 'rxjs';

import { APP_PERMISSIONS } from '../../../../core/auth/app-permissions';
import { SessionService } from '../../../../core/auth/session.service';
import { readApiErrorMessage } from '../../../../core/http/api-error.utils';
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
import { GridExportService } from '../../../../core/services/grid-export.service';
import { UIScreenPreferenceApiService } from '../../../../core/services/ui-screen-preference-api.service';
import { MetricCardComponent } from '../../../../shared/ui/metric-card/metric-card.component';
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
import { ReportsApiService } from '../../data-access/reports-api.service';
import {
  RECEIVABLES_AGING_REPORT_SCREEN_KEY,
  RECEIVABLES_AGING_REPORT_SORT_OPTIONS,
  ReceivablesAgingReport,
  ReceivablesAgingReportColumnKey,
  ReceivablesAgingReportGridPreference,
  ReceivablesAgingReportRow,
  ReceivablesAgingReportSortOption,
  createDefaultReceivablesAgingReportGridPreference
} from '../../data-access/reports.models';

@Component({
  selector: 'app-receivables-aging-report-page',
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
    MetricCardComponent,
    PageHeaderComponent,
    RouterLink,
    SearchableSelectComponent,
    ScreenGridPreferencesDialogComponent
  ],
  templateUrl: './receivables-aging-report-page.component.html',
  styleUrl: './receivables-aging-report-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReceivablesAgingReportPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly reportsApi = inject(ReportsApiService);
  private readonly exportService = inject(GridExportService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly screenPreferenceApi = inject(UIScreenPreferenceApiService);
  protected readonly sessionService = inject(SessionService);
  private readonly decimalFormatter = new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0
  });

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly pageSizeControl = new FormControl(10, { nonNullable: true });
  protected readonly sortControl = new FormControl<ReceivablesAgingReportSortOption>('totalOutstandingAmount', {
    nonNullable: true
  });
  protected readonly sortOptions = RECEIVABLES_AGING_REPORT_SORT_OPTIONS;
  protected readonly sortSelectOptions = mapSortOptionsToSearchableSelectOptions(this.sortOptions);
  protected readonly pageSizeOptions = createPageSizeOptions([10, 20, 50, 100, 0]);
  protected readonly defaultScreenPreference = createDefaultReceivablesAgingReportGridPreference();
  protected readonly sortDirection = signal<GridSortDirection>('desc');
  protected readonly canPersonalizeView = this.sessionService.isAuthenticated();

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly report = signal<ReceivablesAgingReport | null>(null);
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly isPreferenceDialogOpen = signal(false);
  protected readonly isPreferenceSaving = signal(false);
  protected readonly resizingColumnKey = signal<ReceivablesAgingReportColumnKey | null>(null);
  protected readonly screenPreference = signal<ReceivablesAgingReportGridPreference>(
    createDefaultReceivablesAgingReportGridPreference()
  );

  protected readonly rows = computed(() => this.report()?.rows.items ?? []);
  protected readonly totalCount = computed(() => this.report()?.rows.totalCount ?? 0);
  protected readonly totalPages = computed(() => getTotalPages(this.totalCount(), this.pageSize()));
  protected readonly hasResults = computed(() => this.rows().length > 0);
  protected readonly canExport = this.sessionService.hasPermission(APP_PERMISSIONS.reports.finance.receivablesAging.export);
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
      '0 tenants with receivables',
      'All {count} tenant balances'
    );
  });
  protected readonly summaryCards = computed(() => {
    const report = this.report();

    return [
      {
        label: 'Tenant balances',
        value: `${report?.tenantCount ?? 0}`,
        supportingText: 'Tenants currently carrying outstanding subscription balances.',
        accent: 'brand' as const
      },
      {
        label: 'Outstanding subscriptions',
        value: `${report?.outstandingSubscriptionCount ?? 0}`,
        supportingText: 'Subscriptions contributing to the current receivables position.',
        accent: 'warning' as const
      },
      {
        label: 'Total outstanding',
        value: this.formatAmount(report?.totalOutstandingAmount ?? 0),
        supportingText: 'Gross outstanding amount across all aging buckets.',
        accent: 'warning' as const
      },
      {
        label: 'Current bucket',
        value: this.formatAmount(report?.currentAmount ?? 0),
        supportingText: 'Amounts not yet aged past the current due window.',
        accent: 'info' as const
      },
      {
        label: '0 to 30 days',
        value: this.formatAmount(report?.days0To30Amount ?? 0),
        supportingText: 'Recently overdue balances needing active follow-up.',
        accent: 'brand' as const
      },
      {
        label: '31 to 60 days',
        value: this.formatAmount(report?.days31To60Amount ?? 0),
        supportingText: 'Escalation candidates moving deeper into aging.',
        accent: 'warning' as const
      },
      {
        label: '61 to 90 days',
        value: this.formatAmount(report?.days61To90Amount ?? 0),
        supportingText: 'High-risk balances needing management attention.',
        accent: 'warning' as const
      },
      {
        label: '90+ days',
        value: this.formatAmount(report?.days90PlusAmount ?? 0),
        supportingText: 'Oldest receivables requiring decisive action.',
        accent: 'warning' as const
      }
    ];
  });

  constructor() {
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
      this.sortDirection.set(this.getDefaultSortDirection(this.sortControl.value));
      this.pageNumber.set(1);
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

  protected trackByRow = (_index: number, row: ReceivablesAgingReportRow) => row.tenantId;
  protected trackByColumn = (_index: number, column: { columnKey: ReceivablesAgingReportColumnKey }) => column.columnKey;

  protected refresh() {
    this.loadReport(true);
  }

  protected togglePreferenceDialog() {
    this.isPreferenceDialogOpen.update((value) => !value);
  }

  protected closePreferenceDialog() {
    this.isPreferenceDialogOpen.set(false);
  }

  protected reorderVisibleColumns(event: CdkDragDrop<ScreenColumnPreference<ReceivablesAgingReportColumnKey>[]>) {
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
    columnKey: ReceivablesAgingReportColumnKey,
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

  protected sortByColumn(column: ScreenColumnPreference<ReceivablesAgingReportColumnKey>, event: MouseEvent) {
    event.stopPropagation();
    const sortKey = getColumnSortKey<ReceivablesAgingReportSortOption>(column);

    if (!sortKey) {
      return;
    }

    this.sortDirection.set(
      getNextGridSortDirection(
        this.sortControl.value,
        sortKey,
        this.sortDirection(),
        this.getDefaultSortDirection(sortKey)
      )
    );
    this.sortControl.setValue(sortKey, { emitEvent: false });
    this.pageNumber.set(1);
    this.loadReport();
  }

  protected isSortedColumn(column: ScreenColumnPreference<ReceivablesAgingReportColumnKey>) {
    return isGridColumnSorted(column, this.sortControl.value);
  }

  protected savePreferences(
    value: ScreenGridPreferenceFormValue<ReceivablesAgingReportColumnKey, ReceivablesAgingReportSortOption>
  ) {
    this.isPreferenceSaving.set(true);
    this.screenPreferenceApi
      .updatePreference(RECEIVABLES_AGING_REPORT_SCREEN_KEY, toUpdateScreenPreferenceRequest(value))
      .pipe(finalize(() => this.isPreferenceSaving.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to save report personalization.');
          }

          this.applyPreference(this.toScreenPreference(response.data), true);
          this.isPreferenceDialogOpen.set(false);
          this.snackBar.open('Receivables aging view updated.', 'Close', { duration: 3000 });
        },
        error: (error: unknown) => {
          this.snackBar.open(readApiErrorMessage(error, 'Unable to save report personalization.'), 'Dismiss', {
            duration: 5000
          });
        }
      });
  }

  protected exportRows() {
    const count = this.exportService.exportCsv({
      fileName: 'receivables-aging-report',
      rows: this.rows(),
      columns: this.exportColumns().map((column) => ({
        header: column.label,
        value: (row: ReceivablesAgingReportRow) => this.getColumnExportValue(row, column.columnKey)
      }))
    });

    this.snackBar.open(
      count ? `Exported ${count} receivables-aging row(s).` : 'No rows available to export.',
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

  protected getColumnText(row: ReceivablesAgingReportRow, columnKey: ReceivablesAgingReportColumnKey) {
    switch (columnKey) {
      case 'tenantName':
        return row.tenantName;
      case 'countryName':
        return row.countryName;
      case 'outstandingSubscriptionCount':
        return `${row.outstandingSubscriptionCount}`;
      case 'currentAmount':
        return this.formatAmount(row.currentAmount);
      case 'days0To30Amount':
        return this.formatAmount(row.days0To30Amount);
      case 'days31To60Amount':
        return this.formatAmount(row.days31To60Amount);
      case 'days61To90Amount':
        return this.formatAmount(row.days61To90Amount);
      case 'days90PlusAmount':
        return this.formatAmount(row.days90PlusAmount);
      case 'totalOutstandingAmount':
        return this.formatAmount(row.totalOutstandingAmount);
      case 'maxDaysPastDue':
        return `${row.maxDaysPastDue}`;
      default:
        return '';
    }
  }

  private initializePage() {
    this.screenPreferenceApi.getPreference(RECEIVABLES_AGING_REPORT_SCREEN_KEY).subscribe({
      next: (response) => {
        const preference = response.success && response.data
          ? this.toScreenPreference(response.data)
          : cloneScreenPreference(createDefaultReceivablesAgingReportGridPreference());
        this.applyPreference(preference);
        this.loadReport();
      },
      error: () => {
        this.applyPreference(cloneScreenPreference(createDefaultReceivablesAgingReportGridPreference()));
        this.loadReport();
      }
    });
  }

  private applyPreference(preference: ReceivablesAgingReportGridPreference, reload = false) {
    this.screenPreference.set(preference);
    this.pageSize.set(preference.pageSize);
    this.pageSizeControl.setValue(preference.pageSize, { emitEvent: false });
    this.sortControl.setValue(preference.defaultSortBy, { emitEvent: false });
    this.sortDirection.set(this.getDefaultSortDirection(preference.defaultSortBy));

    if (reload) {
      this.pageNumber.set(1);
      this.loadReport();
    }
  }

  private toScreenPreference(preference: Parameters<typeof mapApiScreenPreference>[0]) {
    return mapApiScreenPreference(
      preference,
      createDefaultReceivablesAgingReportGridPreference(),
      RECEIVABLES_AGING_REPORT_SORT_OPTIONS
    );
  }

  private applyColumnCollection(columns: ScreenColumnPreference<ReceivablesAgingReportColumnKey>[]) {
    this.screenPreference.update((preference) => ({
      ...preference,
      columns: columns.map((column, index) => ({
        ...column,
        displayOrder: (index + 1) * 10
      }))
    }));
  }

  private updateColumnWidth(columnKey: ReceivablesAgingReportColumnKey, width: number) {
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
        RECEIVABLES_AGING_REPORT_SCREEN_KEY,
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
      .getReceivablesAging({
        pageNumber: this.pageNumber(),
        pageSize: this.pageSize(),
        searchTerm: this.searchControl.value,
        sortBy: this.sortControl.value,
        sortDirection: this.sortDirection()
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load receivables aging report.');
          }

          this.report.set(response.data);
          this.pageNumber.set(response.data.rows.pageNumber);
          this.pageSize.set(response.data.rows.pageSize);
        },
        error: (error: unknown) => {
          const message = readApiErrorMessage(error, 'Unable to load receivables aging report.');
          this.errorMessage.set(message);
          if (showToast) {
            this.snackBar.open(message, 'Dismiss', { duration: 5000 });
          }
        }
      });
  }

  private getColumnExportValue(row: ReceivablesAgingReportRow, columnKey: ReceivablesAgingReportColumnKey) {
    switch (columnKey) {
      case 'outstandingSubscriptionCount':
        return row.outstandingSubscriptionCount;
      case 'currentAmount':
        return row.currentAmount;
      case 'days0To30Amount':
        return row.days0To30Amount;
      case 'days31To60Amount':
        return row.days31To60Amount;
      case 'days61To90Amount':
        return row.days61To90Amount;
      case 'days90PlusAmount':
        return row.days90PlusAmount;
      case 'totalOutstandingAmount':
        return row.totalOutstandingAmount;
      case 'maxDaysPastDue':
        return row.maxDaysPastDue;
      default:
        return this.getColumnText(row, columnKey);
    }
  }

  private formatAmount(value: number) {
    return this.decimalFormatter.format(value);
  }

  private getDefaultSortDirection(sortBy: ReceivablesAgingReportSortOption): GridSortDirection {
    return sortBy === 'totalOutstandingAmount' ? 'desc' : 'asc';
  }

  private resizeState: {
    columnKey: ReceivablesAgingReportColumnKey;
    startX: number;
    startWidth: number;
  } | null = null;
}
