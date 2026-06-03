import { CommonModule, DatePipe } from '@angular/common';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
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
  mapSortOptionsToSearchableSelectOptions
} from '../../../../shared/ui/searchable-select/searchable-select.utils';
import { ScreenGridPreferenceFormValue } from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import { ScreenGridPreferencesDialogComponent } from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import { ReportsApiService } from '../../data-access/reports-api.service';
import {
  AUDIT_LOG_REPORT_SCREEN_KEY,
  AUDIT_LOG_REPORT_SORT_OPTIONS,
  AuditLogReportColumnKey,
  AuditLogReportGridPreference,
  AuditLogReportRow,
  AuditLogReportSortOption,
  createDefaultAuditLogReportGridPreference
} from '../../data-access/reports.models';

@Component({
  selector: 'app-audit-log-report-page',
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
    MatSnackBarModule,
    MatTooltipModule,
    PageHeaderComponent,
    RouterLink,
    SearchableSelectComponent,
    ScreenGridPreferencesDialogComponent
  ],
  templateUrl: './audit-log-report-page.component.html',
  styleUrl: './audit-log-report-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AuditLogReportPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly reportsApi = inject(ReportsApiService);
  private readonly exportService = inject(GridExportService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly screenPreferenceApi = inject(UIScreenPreferenceApiService);
  protected readonly sessionService = inject(SessionService);
  private readonly datePipe = new DatePipe('en-US');

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly entityNameControl = new FormControl('', { nonNullable: true });
  protected readonly actionNameControl = new FormControl('', { nonNullable: true });
  protected readonly performedByControl = new FormControl('', { nonNullable: true });
  protected readonly fromDateControl = new FormControl('', { nonNullable: true });
  protected readonly toDateControl = new FormControl('', { nonNullable: true });
  protected readonly pageSizeControl = new FormControl(10, { nonNullable: true });
  protected readonly sortControl = new FormControl<AuditLogReportSortOption>('createdAtUtc', { nonNullable: true });
  protected readonly sortOptions = AUDIT_LOG_REPORT_SORT_OPTIONS;
  protected readonly defaultScreenPreference = createDefaultAuditLogReportGridPreference();
  protected readonly sortDirection = signal<GridSortDirection>('desc');
  protected readonly canPersonalizeView = this.sessionService.isAuthenticated();

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly rows = signal<AuditLogReportRow[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly isPreferenceDialogOpen = signal(false);
  protected readonly isPreferenceSaving = signal(false);
  protected readonly resizingColumnKey = signal<AuditLogReportColumnKey | null>(null);
  protected readonly screenPreference = signal<AuditLogReportGridPreference>(createDefaultAuditLogReportGridPreference());
  protected readonly sortSelectOptions = mapSortOptionsToSearchableSelectOptions(this.sortOptions);
  protected readonly pageSizeOptions = createPageSizeOptions([10, 20, 50, 100, 0]);

  protected readonly hasResults = computed(() => this.rows().length > 0);
  protected readonly uniqueActorCount = computed(() => new Set(this.rows().map((row) => row.performedBy)).size);
  protected readonly visibleEntityCount = computed(() => new Set(this.rows().map((row) => row.entityName)).size);
  protected readonly canExport = this.sessionService.hasPermission(APP_PERMISSIONS.reports.system.auditLog.export);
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
    getPageRangeLabel(this.totalCount(), this.pageNumber(), this.pageSize(), '0 audit entries', 'All {count} audit entries')
  );
  protected readonly totalPages = computed(() => getTotalPages(this.totalCount(), this.pageSize()));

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
      this.sortDirection.set('desc');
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

  protected trackByRow = (_index: number, row: AuditLogReportRow) => row.auditLogId;
  protected trackByColumn = (_index: number, column: { columnKey: AuditLogReportColumnKey }) => column.columnKey;

  protected refresh() {
    this.loadReport(true);
  }

  protected togglePreferenceDialog() {
    this.isPreferenceDialogOpen.update((value) => !value);
  }

  protected closePreferenceDialog() {
    this.isPreferenceDialogOpen.set(false);
  }

  protected reorderVisibleColumns(event: CdkDragDrop<ScreenColumnPreference<AuditLogReportColumnKey>[]>) {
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

  protected startColumnResize(event: PointerEvent, columnKey: AuditLogReportColumnKey, width: number | null | undefined) {
    event.preventDefault();
    event.stopPropagation();

    this.resizeState = {
      columnKey,
      startX: event.clientX,
      startWidth: width ?? 140
    };
    this.resizingColumnKey.set(columnKey);
  }

  protected sortByColumn(column: ScreenColumnPreference<AuditLogReportColumnKey>, event: MouseEvent) {
    event.stopPropagation();
    const sortKey = getColumnSortKey<AuditLogReportSortOption>(column);

    if (!sortKey) {
      return;
    }

    this.sortDirection.set(getNextGridSortDirection(this.sortControl.value, sortKey, this.sortDirection()));
    this.sortControl.setValue(sortKey, { emitEvent: false });
    this.pageNumber.set(1);
    this.loadReport();
  }

  protected isSortedColumn(column: ScreenColumnPreference<AuditLogReportColumnKey>) {
    return isGridColumnSorted(column, this.sortControl.value);
  }

  protected savePreferences(value: ScreenGridPreferenceFormValue<AuditLogReportColumnKey, AuditLogReportSortOption>) {
    this.isPreferenceSaving.set(true);
    this.screenPreferenceApi
      .updatePreference(AUDIT_LOG_REPORT_SCREEN_KEY, toUpdateScreenPreferenceRequest(value))
      .pipe(finalize(() => this.isPreferenceSaving.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to save audit report personalization.');
          }

          this.applyPreference(this.toScreenPreference(response.data), true);
          this.isPreferenceDialogOpen.set(false);
          this.snackBar.open('Audit log report view updated.', 'Close', { duration: 3000 });
        },
        error: (error: unknown) => {
          this.snackBar.open(readApiErrorMessage(error, 'Unable to save audit report personalization.'), 'Dismiss', {
            duration: 5000
          });
        }
      });
  }

  protected applyFilters() {
    this.pageNumber.set(1);
    this.loadReport();
  }

  protected exportRows() {
    const count = this.exportService.exportCsv({
      fileName: 'audit-log-report',
      rows: this.rows(),
      columns: this.exportColumns().map((column) => ({
        header: column.label,
        value: (row: AuditLogReportRow) => this.getColumnExportValue(row, column.columnKey)
      }))
    });

    this.snackBar.open(count ? `Exported ${count} audit row(s).` : 'No rows available to export.', 'Close', {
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

  protected getColumnText(row: AuditLogReportRow, columnKey: AuditLogReportColumnKey) {
    switch (columnKey) {
      case 'createdAtUtc':
        return this.datePipe.transform(row.createdAtUtc, 'medium') ?? row.createdAtUtc;
      case 'entityName':
        return row.entityName;
      case 'actionName':
        return row.actionName;
      case 'entityId':
        return row.entityId;
      case 'performedBy':
        return row.performedBy;
      case 'correlationId':
        return row.correlationId || 'Not recorded';
      case 'changesJson':
        return this.compactPreview(row.changesJson);
      case 'metadataJson':
        return this.compactPreview(row.metadataJson);
      default:
        return '';
    }
  }

  private initializePage() {
    this.screenPreferenceApi.getPreference(AUDIT_LOG_REPORT_SCREEN_KEY).subscribe({
      next: (response) => {
        const preference =
          response.success && response.data
            ? this.toScreenPreference(response.data)
            : cloneScreenPreference(createDefaultAuditLogReportGridPreference());
        this.applyPreference(preference);
        this.loadReport();
      },
      error: () => {
        this.applyPreference(cloneScreenPreference(createDefaultAuditLogReportGridPreference()));
        this.loadReport();
      }
    });
  }

  private applyPreference(preference: AuditLogReportGridPreference, reload = false) {
    this.screenPreference.set(preference);
    this.pageSize.set(preference.pageSize);
    this.pageSizeControl.setValue(preference.pageSize, { emitEvent: false });
    this.sortControl.setValue(preference.defaultSortBy, { emitEvent: false });
    this.sortDirection.set('desc');

    if (reload) {
      this.pageNumber.set(1);
      this.loadReport();
    }
  }

  private toScreenPreference(preference: Parameters<typeof mapApiScreenPreference>[0]) {
    return mapApiScreenPreference(preference, createDefaultAuditLogReportGridPreference(), AUDIT_LOG_REPORT_SORT_OPTIONS);
  }

  private applyColumnCollection(columns: ScreenColumnPreference<AuditLogReportColumnKey>[]) {
    this.screenPreference.update((preference) => ({
      ...preference,
      columns: columns.map((column, index) => ({
        ...column,
        displayOrder: (index + 1) * 10
      }))
    }));
  }

  private updateColumnWidth(columnKey: AuditLogReportColumnKey, width: number) {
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
        AUDIT_LOG_REPORT_SCREEN_KEY,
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
      .getAuditLog({
        pageNumber: this.pageNumber(),
        pageSize: this.pageSize(),
        searchTerm: this.searchControl.value,
        sortBy: this.sortControl.value,
        sortDirection: this.sortDirection(),
        fromDate: this.fromDateControl.value || undefined,
        toDate: this.toDateControl.value || undefined,
        entityName: this.entityNameControl.value || undefined,
        actionName: this.actionNameControl.value || undefined,
        performedBy: this.performedByControl.value || undefined
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load audit log report.');
          }

          this.rows.set(response.data.items);
          this.totalCount.set(response.data.totalCount);
          this.pageNumber.set(response.data.pageNumber);
          this.pageSize.set(response.data.pageSize);
        },
        error: (error: unknown) => {
          const message = readApiErrorMessage(error, 'Unable to load audit log report.');
          this.errorMessage.set(message);
          if (showToast) {
            this.snackBar.open(message, 'Dismiss', { duration: 5000 });
          }
        }
      });
  }

  private getColumnExportValue(row: AuditLogReportRow, columnKey: AuditLogReportColumnKey) {
    switch (columnKey) {
      case 'changesJson':
        return row.changesJson ?? '';
      case 'metadataJson':
        return row.metadataJson ?? '';
      default:
        return this.getColumnText(row, columnKey);
    }
  }

  private compactPreview(value?: string | null) {
    if (!value?.trim()) {
      return 'No data';
    }

    const compact = value.replace(/\s+/g, ' ').trim();
    return compact.length > 160 ? `${compact.slice(0, 157)}...` : compact;
  }

  private resizeState: {
    columnKey: AuditLogReportColumnKey;
    startX: number;
    startWidth: number;
  } | null = null;
}
