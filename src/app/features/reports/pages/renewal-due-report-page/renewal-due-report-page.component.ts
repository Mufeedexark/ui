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
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { SearchableSelectComponent } from '../../../../shared/ui/searchable-select/searchable-select.component';
import {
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
  RENEWAL_DUE_REPORT_SCREEN_KEY,
  RENEWAL_DUE_REPORT_SORT_OPTIONS,
  RenewalDueReportColumnKey,
  RenewalDueReportGridPreference,
  RenewalDueReportRow,
  RenewalDueReportSortOption,
  createDefaultRenewalDueReportGridPreference
} from '../../data-access/reports.models';

@Component({
  selector: 'app-renewal-due-report-page',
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
  templateUrl: './renewal-due-report-page.component.html',
  styleUrl: './renewal-due-report-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RenewalDueReportPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly reportsApi = inject(ReportsApiService);
  private readonly exportService = inject(GridExportService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly screenPreferenceApi = inject(UIScreenPreferenceApiService);
  protected readonly sessionService = inject(SessionService);
  private readonly amountFormatter = new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly pageSizeControl = new FormControl(10, { nonNullable: true });
  protected readonly sortControl = new FormControl<RenewalDueReportSortOption>('dueDate', { nonNullable: true });
  protected readonly daysControl = new FormControl(30, { nonNullable: true });
  protected readonly sortOptions = RENEWAL_DUE_REPORT_SORT_OPTIONS;
  protected readonly daysSelectOptions = toSearchableSelectOptions([
    { value: 7, label: '7 days', searchText: '7 seven' },
    { value: 15, label: '15 days', searchText: '15 fifteen' },
    { value: 30, label: '30 days', searchText: '30 thirty' }
  ]);
  protected readonly sortSelectOptions = mapSortOptionsToSearchableSelectOptions(this.sortOptions);
  protected readonly pageSizeOptions = createPageSizeOptions([10, 20, 50, 100, 0]);
  protected readonly defaultScreenPreference = createDefaultRenewalDueReportGridPreference();
  protected readonly sortDirection = signal<GridSortDirection>('asc');
  protected readonly canPersonalizeView = this.sessionService.isAuthenticated();

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly rows = signal<RenewalDueReportRow[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly isPreferenceDialogOpen = signal(false);
  protected readonly isPreferenceSaving = signal(false);
  protected readonly resizingColumnKey = signal<RenewalDueReportColumnKey | null>(null);
  protected readonly screenPreference = signal<RenewalDueReportGridPreference>(createDefaultRenewalDueReportGridPreference());

  protected readonly hasResults = computed(() => this.rows().length > 0);
  protected readonly visibleAmount = computed(() => this.rows().reduce((sum, row) => sum + row.agreedAmount, 0));
  protected readonly urgentVisibleCount = computed(() => this.rows().filter((row) => row.daysUntilRenewal <= 7).length);
  protected readonly paymentDueVisibleCount = computed(() => this.rows().filter((row) => row.status === 'PaymentDue').length);
  protected readonly totalPages = computed(() => getTotalPages(this.totalCount(), this.pageSize()));
  protected readonly canExport = this.sessionService.hasPermission(APP_PERMISSIONS.reports.subscriptions.renewalDue.export);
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
      '0 renewals due',
      'All {count} renewal candidates'
    );
  });

  constructor() {
    const days = Number(this.route.snapshot.queryParamMap.get('days') ?? '30');
    if ([7, 15, 30].includes(days)) {
      this.daysControl.setValue(days, { emitEvent: false });
    }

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

    this.daysControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.pageNumber.set(1);
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { days: value },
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

  protected trackByRow = (_index: number, row: RenewalDueReportRow) => row.subscriptionId;
  protected trackByColumn = (_index: number, column: { columnKey: RenewalDueReportColumnKey }) => column.columnKey;

  protected refresh() {
    this.loadReport(true);
  }

  protected togglePreferenceDialog() {
    this.isPreferenceDialogOpen.update((value) => !value);
  }

  protected closePreferenceDialog() {
    this.isPreferenceDialogOpen.set(false);
  }

  protected reorderVisibleColumns(event: CdkDragDrop<ScreenColumnPreference<RenewalDueReportColumnKey>[]>) {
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
    columnKey: RenewalDueReportColumnKey,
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

  protected sortByColumn(column: ScreenColumnPreference<RenewalDueReportColumnKey>, event: MouseEvent) {
    event.stopPropagation();
    const sortKey = getColumnSortKey<RenewalDueReportSortOption>(column);

    if (!sortKey) {
      return;
    }

    this.sortDirection.set(getNextGridSortDirection(this.sortControl.value, sortKey, this.sortDirection()));
    this.sortControl.setValue(sortKey, { emitEvent: false });
    this.pageNumber.set(1);
    this.loadReport();
  }

  protected isSortedColumn(column: ScreenColumnPreference<RenewalDueReportColumnKey>) {
    return isGridColumnSorted(column, this.sortControl.value);
  }

  protected savePreferences(
    value: ScreenGridPreferenceFormValue<RenewalDueReportColumnKey, RenewalDueReportSortOption>
  ) {
    this.isPreferenceSaving.set(true);
    this.screenPreferenceApi
      .updatePreference(RENEWAL_DUE_REPORT_SCREEN_KEY, toUpdateScreenPreferenceRequest(value))
      .pipe(finalize(() => this.isPreferenceSaving.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to save report personalization.');
          }

          this.applyPreference(this.toScreenPreference(response.data), true);
          this.isPreferenceDialogOpen.set(false);
          this.snackBar.open('Renewal due report view updated.', 'Close', { duration: 3000 });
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
      fileName: `renewal-due-${this.daysControl.value}-days-report`,
      rows: this.rows(),
      columns: this.exportColumns().map((column) => ({
        header: column.label,
        value: (row: RenewalDueReportRow) => this.getColumnExportValue(row, column.columnKey)
      }))
    });

    this.snackBar.open(count ? `Exported ${count} renewal-due row(s).` : 'No rows available to export.', 'Close', {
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

  protected getColumnText(row: RenewalDueReportRow, columnKey: RenewalDueReportColumnKey) {
    switch (columnKey) {
      case 'tenantName':
        return row.tenantName;
      case 'productName':
        return row.productName;
      case 'planName':
        return row.planName;
      case 'instanceKey':
        return row.instanceKey;
      case 'dueDate':
        return row.dueDate;
      case 'daysUntilRenewal':
        return `${row.daysUntilRenewal} day(s)`;
      case 'currentPeriodEnd':
        return row.currentPeriodEnd ?? 'Not set';
      case 'graceUntil':
        return row.graceUntil ?? 'Not set';
      case 'status':
        return row.status;
      case 'agreedAmount':
        return `${this.amountFormatter.format(row.agreedAmount)} ${row.currency}`;
      case 'currency':
        return row.currency;
      default:
        return '';
    }
  }

  protected isStatusColumn(columnKey: RenewalDueReportColumnKey) {
    return columnKey === 'status';
  }

  private initializePage() {
    this.screenPreferenceApi.getPreference(RENEWAL_DUE_REPORT_SCREEN_KEY).subscribe({
      next: (response) => {
        const preference = response.success && response.data
          ? this.toScreenPreference(response.data)
          : cloneScreenPreference(createDefaultRenewalDueReportGridPreference());
        this.applyPreference(preference);
        this.loadReport();
      },
      error: () => {
        this.applyPreference(cloneScreenPreference(createDefaultRenewalDueReportGridPreference()));
        this.loadReport();
      }
    });
  }

  private applyPreference(preference: RenewalDueReportGridPreference, reload = false) {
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
    return mapApiScreenPreference(preference, createDefaultRenewalDueReportGridPreference(), RENEWAL_DUE_REPORT_SORT_OPTIONS);
  }

  private applyColumnCollection(columns: ScreenColumnPreference<RenewalDueReportColumnKey>[]) {
    this.screenPreference.update((preference) => ({
      ...preference,
      columns: columns.map((column, index) => ({
        ...column,
        displayOrder: (index + 1) * 10
      }))
    }));
  }

  private updateColumnWidth(columnKey: RenewalDueReportColumnKey, width: number) {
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
        RENEWAL_DUE_REPORT_SCREEN_KEY,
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

  private getColumnExportValue(row: RenewalDueReportRow, columnKey: RenewalDueReportColumnKey) {
    switch (columnKey) {
      case 'agreedAmount':
        return row.agreedAmount;
      default:
        return this.getColumnText(row, columnKey);
    }
  }

  private loadReport(showToast = false) {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.reportsApi
      .getRenewalDueSubscriptions({
        pageNumber: this.pageNumber(),
        pageSize: this.pageSize(),
        searchTerm: this.searchControl.value,
        sortBy: this.sortControl.value,
        sortDirection: this.sortDirection(),
        days: this.daysControl.value
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load renewal-due report.');
          }

          this.rows.set(response.data.items);
          this.totalCount.set(response.data.totalCount);
          this.pageNumber.set(response.data.pageNumber);
          this.pageSize.set(response.data.pageSize);
        },
        error: (error: unknown) => {
          const message = readApiErrorMessage(error, 'Unable to load renewal-due report.');
          this.errorMessage.set(message);
          if (showToast) {
            this.snackBar.open(message, 'Dismiss', { duration: 5000 });
          }
        }
      });
  }

  private resizeState: {
    columnKey: RenewalDueReportColumnKey;
    startX: number;
    startWidth: number;
  } | null = null;
}
