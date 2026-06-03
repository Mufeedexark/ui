import { CommonModule, DatePipe } from '@angular/common';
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
import { debounceTime, distinctUntilChanged, finalize, forkJoin } from 'rxjs';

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
import { NotificationsApiService } from '../../data-access/notifications-api.service';
import {
  NOTIFICATION_LIST_SORT_OPTIONS,
  NOTIFICATIONS_SCREEN_KEY,
  NotificationListColumnKey,
  NotificationListGridPreference,
  NotificationListSortOption,
  NotificationReminder,
  NotificationReminderCategory,
  NotificationReminderSeverity,
  NotificationReminderSummary,
  createDefaultNotificationListGridPreference
} from '../../data-access/notifications.models';

@Component({
  selector: 'app-notification-center-page',
  standalone: true,
  imports: [
    CommonModule,
    DragDropModule,
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    MatSnackBarModule,
    MatTooltipModule,
    PageHeaderComponent,
    SearchableSelectComponent,
    ScreenGridPreferencesDialogComponent
  ],
  templateUrl: './notification-center-page.component.html',
  styleUrl: './notification-center-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class NotificationCenterPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly notificationsApi = inject(NotificationsApiService);
  private readonly screenPreferenceApi = inject(UIScreenPreferenceApiService);
  private readonly gridExportService = inject(GridExportService);
  private readonly snackBar = inject(MatSnackBar);
  protected readonly sessionService = inject(SessionService);
  protected readonly APP_PERMISSIONS = APP_PERMISSIONS;
  private readonly datePipe = new DatePipe('en-US');
  private readonly decimalFormatter = new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0
  });

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly categoryControl = new FormControl<NotificationReminderCategory | ''>('', {
    nonNullable: true
  });
  protected readonly severityControl = new FormControl<NotificationReminderSeverity | ''>('', {
    nonNullable: true
  });
  protected readonly pageSizeControl = new FormControl(12, { nonNullable: true });
  protected readonly sortControl = new FormControl<NotificationListSortOption>('targetDate', { nonNullable: true });
  protected readonly sortOptions = NOTIFICATION_LIST_SORT_OPTIONS;
  protected readonly defaultScreenPreference = createDefaultNotificationListGridPreference();
  protected readonly sortDirection = signal<GridSortDirection>('asc');
  protected readonly canPersonalizeView = this.sessionService.isAuthenticated();
  protected readonly canExport = this.sessionService.hasPermission(APP_PERMISSIONS.notifications.view);
  protected readonly canRecordPayments = this.sessionService.hasPermission(APP_PERMISSIONS.payments.record);

  protected readonly isLoading = signal(false);
  protected readonly isSummaryLoading = signal(false);
  protected readonly isPreferenceDialogOpen = signal(false);
  protected readonly isPreferenceSaving = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly summary = signal<NotificationReminderSummary | null>(null);
  protected readonly reminders = signal<NotificationReminder[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(12);
  protected readonly resizingColumnKey = signal<NotificationListColumnKey | null>(null);
  protected readonly screenPreference = signal<NotificationListGridPreference>(createDefaultNotificationListGridPreference());

  protected readonly hasResults = computed(() => this.reminders().length > 0);
  protected readonly criticalCount = computed(() => this.summary()?.criticalCount ?? 0);
  protected readonly highCount = computed(() => this.summary()?.highCount ?? 0);
  protected readonly mediumCount = computed(() => this.summary()?.mediumCount ?? 0);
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
    return `${dataColumns} max-content`;
  });
  protected readonly pageRangeLabel = computed(() => {
    return getPageRangeLabel(this.totalCount(), this.pageNumber(), this.pageSize(), '0 reminders', 'All {count} reminders');
  });
  protected readonly totalPages = computed(() => getTotalPages(this.totalCount(), this.pageSize()));
  protected readonly categoryOptions = computed(() => this.summary()?.categories ?? []);
  protected readonly severityOptions = toSearchableSelectOptions([
    { value: '', label: 'All severities', searchText: 'all severities' },
    { value: 'critical', label: 'Critical', searchText: 'critical' },
    { value: 'high', label: 'High', searchText: 'high' },
    { value: 'medium', label: 'Medium', searchText: 'medium' }
  ]);
  protected readonly sortSelectOptions = mapSortOptionsToSearchableSelectOptions(this.sortOptions);
  protected readonly pageSizeOptions = createPageSizeOptions([6, 12, 24, 48, 0]);

  constructor() {
    this.initializePreference();

    this.searchControl.valueChanges
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.pageNumber.set(1);
        this.loadReminders();
      });

    this.categoryControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.pageNumber.set(1);
      this.loadReminders();
    });

    this.severityControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.pageNumber.set(1);
      this.loadReminders();
    });

    this.pageSizeControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.pageSize.set(value);
      this.pageNumber.set(1);
      this.loadReminders();
    });

    this.sortControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.sortDirection.set('asc');
      this.pageNumber.set(1);
      this.loadReminders();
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

  protected selectCategory(category: NotificationReminderCategory | '') {
    this.categoryControl.setValue(category);
  }

  protected refresh() {
    this.loadAll();
  }

  protected previousPage() {
    if (this.pageNumber() <= 1 || this.isLoading()) {
      return;
    }

    this.pageNumber.update((value) => value - 1);
    this.loadReminders();
  }

  protected nextPage() {
    if (this.pageNumber() >= this.totalPages() || this.isLoading()) {
      return;
    }

    this.pageNumber.update((value) => value + 1);
    this.loadReminders();
  }

  protected clearFilters() {
    this.searchControl.setValue('', { emitEvent: false });
    this.categoryControl.setValue('', { emitEvent: false });
    this.severityControl.setValue('', { emitEvent: false });
    this.pageNumber.set(1);
    this.loadReminders();
  }

  protected togglePreferenceDialog() {
    this.isPreferenceDialogOpen.update((value) => !value);
  }

  protected closePreferenceDialog() {
    this.isPreferenceDialogOpen.set(false);
  }

  protected reorderVisibleColumns(event: CdkDragDrop<ScreenColumnPreference<NotificationListColumnKey>[]>) {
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
    columnKey: NotificationListColumnKey,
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

  protected sortByColumn(column: ScreenColumnPreference<NotificationListColumnKey>, event: MouseEvent) {
    event.stopPropagation();
    const sortKey = getColumnSortKey<NotificationListSortOption>(column);

    if (!sortKey) {
      return;
    }

    this.sortDirection.set(getNextGridSortDirection(this.sortControl.value, sortKey, this.sortDirection()));
    this.sortControl.setValue(sortKey, { emitEvent: false });
    this.pageNumber.set(1);
    this.loadReminders();
  }

  protected isSortedColumn(column: ScreenColumnPreference<NotificationListColumnKey>) {
    return isGridColumnSorted(column, this.sortControl.value);
  }

  protected savePreferences(
    value: ScreenGridPreferenceFormValue<NotificationListColumnKey, NotificationListSortOption>
  ) {
    this.isPreferenceSaving.set(true);
    this.screenPreferenceApi
      .updatePreference(NOTIFICATIONS_SCREEN_KEY, toUpdateScreenPreferenceRequest(value))
      .pipe(finalize(() => this.isPreferenceSaving.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to save notification grid settings.');
          }

          this.applyPreference(this.toScreenPreference(response.data), true);
          this.isPreferenceDialogOpen.set(false);
          this.snackBarMessage('Notification grid updated.');
        },
        error: (error: unknown) => {
          this.snackBarMessage(readApiErrorMessage(error, 'Unable to save notification grid settings.'), true);
        }
      });
  }

  protected exportRows() {
    const count = this.gridExportService.exportCsv({
      fileName: 'notification-reminders',
      rows: this.reminders(),
      columns: this.exportColumns().map((column) => ({
        header: column.label,
        value: (reminder: NotificationReminder) => this.getColumnExportValue(reminder, column.columnKey)
      }))
    });

    this.snackBarMessage(
      count ? `Exported ${count} reminder row(s).` : 'No reminder rows available to export.'
    );
  }

  protected severityLabel(severity: NotificationReminderSeverity) {
    return severity === 'critical' ? 'Critical' : severity === 'high' ? 'High' : 'Medium';
  }

  protected trackReminder = (_index: number, reminder: NotificationReminder) => reminder.reminderKey;
  protected trackCategory = (_index: number, item: NonNullable<NotificationReminderSummary['categories']>[number]) =>
    item.category;
  protected trackByColumn = (_index: number, column: { columnKey: NotificationListColumnKey }) => column.columnKey;

  protected reminderRoute(reminder: NotificationReminder) {
    switch (reminder.recommendedReportKey) {
      case 'payment-due':
        if (!this.sessionService.hasPermission(APP_PERMISSIONS.reports.subscriptions.paymentDue.view)) {
          return null;
        }

        return {
          path: '/reports/subscriptions/payment-due',
          queryParams: reminder.category === 'overdue' ? { overdueOnly: true } : null,
          label: reminder.category === 'overdue' ? 'Open overdue report' : 'Open payment due report'
        };
      case 'trial-ending':
        if (!this.sessionService.hasPermission(APP_PERMISSIONS.reports.subscriptions.trialEnding.view)) {
          return null;
        }

        return {
          path: '/reports/subscriptions/trial-ending',
          queryParams: { days: 7 },
          label: 'Open trial ending report'
        };
      case 'renewal-due':
        if (!this.sessionService.hasPermission(APP_PERMISSIONS.reports.subscriptions.renewalDue.view)) {
          return null;
        }

        return {
          path: '/reports/subscriptions/renewal-due',
          queryParams: { days: 30 },
          label: 'Open renewal due report'
        };
      case 'amc-expiry':
        if (!this.sessionService.hasPermission(APP_PERMISSIONS.reports.subscriptions.amcExpiry.view)) {
          return null;
        }

        return {
          path: '/reports/subscriptions/amc-expiry',
          queryParams: null,
          label: 'Open AMC expiry report'
        };
      case 'server-cost-due':
        if (!this.sessionService.hasPermission(APP_PERMISSIONS.reports.subscriptions.serverCostDue.view)) {
          return null;
        }

        return {
          path: '/reports/subscriptions/server-cost-due',
          queryParams: null,
          label: 'Open server cost due report'
        };
      case 'support-charge-pending':
        if (!this.sessionService.hasPermission(APP_PERMISSIONS.reports.finance.supportChargePending.view)) {
          return null;
        }

        return {
          path: '/reports/finance/support-charge-pending',
          queryParams: null,
          label: 'Open support charge pending report'
        };
      case 'near-expiry':
        if (!this.sessionService.hasPermission(APP_PERMISSIONS.reports.subscriptions.nearExpiry.view)) {
          return null;
        }

        return {
          path: '/reports/subscriptions/near-expiry',
          queryParams: { days: 7 },
          label: 'Open near expiry report'
        };
      default:
        return null;
    }
  }

  protected paymentRoute(reminder: NotificationReminder) {
    if (!this.canRecordPayments) {
      return null;
    }

    if (
      reminder.category === 'trial-ending'
      || reminder.category === 'support-charge-pending'
      || reminder.subscriptionId <= 0
    ) {
      return null;
    }

    return {
      path: '/payments',
      queryParams: { subscriptionId: reminder.subscriptionId },
      label: 'Record payment'
    };
  }

  protected getColumnText(reminder: NotificationReminder, columnKey: NotificationListColumnKey) {
    switch (columnKey) {
      case 'severity':
        return this.severityLabel(reminder.severity);
      case 'categoryDisplayName':
        return reminder.categoryDisplayName;
      case 'title':
        return reminder.title;
      case 'tenantName':
        return reminder.tenantName;
      case 'subscriptionLabel':
        return `${reminder.productName} / ${reminder.planName} / ${reminder.instanceKey}`;
      case 'targetDate':
        return this.datePipe.transform(reminder.targetDate, 'mediumDate') ?? reminder.targetDate;
      case 'daysUntilTargetDate':
        if (reminder.daysUntilTargetDate < 0) {
          return `${0 - reminder.daysUntilTargetDate} day(s) overdue`;
        }
        if (reminder.daysUntilTargetDate === 0) {
          return 'Due today';
        }
        return `In ${reminder.daysUntilTargetDate} day(s)`;
      case 'status':
        return reminder.status;
      case 'agreedAmount':
        return `${this.decimalFormatter.format(reminder.agreedAmount)} ${reminder.currency}`;
      case 'message':
        return reminder.message;
      default:
        return '';
    }
  }

  protected isStatusColumn(columnKey: NotificationListColumnKey) {
    return columnKey === 'severity' || columnKey === 'status';
  }

  private initializePreference() {
    this.screenPreferenceApi.getPreference(NOTIFICATIONS_SCREEN_KEY).subscribe({
      next: (response) => {
        const preference = response.success && response.data
          ? this.toScreenPreference(response.data)
          : cloneScreenPreference(createDefaultNotificationListGridPreference());
        this.applyPreference(preference);
        this.loadAll();
      },
      error: () => {
        this.applyPreference(cloneScreenPreference(createDefaultNotificationListGridPreference()));
        this.loadAll();
      }
    });
  }

  private applyPreference(preference: NotificationListGridPreference, reload = false) {
    this.screenPreference.set(preference);
    this.pageSize.set(preference.pageSize);
    this.pageSizeControl.setValue(preference.pageSize, { emitEvent: false });
    this.sortControl.setValue(preference.defaultSortBy, { emitEvent: false });
    this.sortDirection.set('asc');

    if (reload) {
      this.pageNumber.set(1);
      this.loadReminders();
    }
  }

  private toScreenPreference(preference: Parameters<typeof mapApiScreenPreference>[0]) {
    return mapApiScreenPreference(preference, createDefaultNotificationListGridPreference(), NOTIFICATION_LIST_SORT_OPTIONS);
  }

  private applyColumnCollection(columns: ScreenColumnPreference<NotificationListColumnKey>[]) {
    this.screenPreference.update((preference) => ({
      ...preference,
      columns: columns.map((column, index) => ({
        ...column,
        displayOrder: (index + 1) * 10
      }))
    }));
  }

  private updateColumnWidth(columnKey: NotificationListColumnKey, width: number) {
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
        NOTIFICATIONS_SCREEN_KEY,
        toUpdateScreenPreferenceRequest({
          pageSize: preference.pageSize,
          defaultSortBy: preference.defaultSortBy,
          columns: preference.columns
        })
      )
      .subscribe({
        error: (error: unknown) => {
          this.snackBarMessage(readApiErrorMessage(error, errorMessage), true);
        }
      });
  }

  private loadAll() {
    this.isLoading.set(true);
    this.isSummaryLoading.set(true);
    this.errorMessage.set('');

    forkJoin({
      summary: this.notificationsApi.getSummary(),
      reminders: this.notificationsApi.getReminders({
        pageNumber: this.pageNumber(),
        pageSize: this.pageSize(),
        searchTerm: this.searchControl.value,
        category: this.categoryControl.value,
        severity: this.severityControl.value,
        sortBy: this.sortControl.value,
        sortDirection: this.sortDirection()
      })
    })
      .pipe(
        finalize(() => {
          this.isLoading.set(false);
          this.isSummaryLoading.set(false);
        })
      )
      .subscribe({
        next: ({ summary, reminders }) => {
          if (!summary.success || !summary.data) {
            throw new Error(summary.message || summary.errors[0] || 'Unable to load reminder summary.');
          }

          if (!reminders.success || !reminders.data) {
            throw new Error(reminders.message || reminders.errors[0] || 'Unable to load reminders.');
          }

          this.summary.set(summary.data);
          this.setReminderState(reminders.data);
        },
        error: (error: unknown) => {
          this.errorMessage.set(readApiErrorMessage(error, 'Unable to load reminders.'));
        }
      });
  }

  private loadReminders() {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.notificationsApi
      .getReminders({
        pageNumber: this.pageNumber(),
        pageSize: this.pageSize(),
        searchTerm: this.searchControl.value,
        category: this.categoryControl.value,
        severity: this.severityControl.value,
        sortBy: this.sortControl.value,
        sortDirection: this.sortDirection()
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load reminders.');
          }

          this.setReminderState(response.data);
        },
        error: (error: unknown) => {
          this.errorMessage.set(readApiErrorMessage(error, 'Unable to load reminders.'));
        }
      });
  }

  private setReminderState(result: {
    items: NotificationReminder[];
    pageNumber: number;
    pageSize: number;
    totalCount: number;
  }) {
    this.reminders.set(result.items);
    this.pageNumber.set(result.pageNumber);
    this.pageSize.set(result.pageSize);
    this.totalCount.set(result.totalCount);
  }

  private getColumnExportValue(reminder: NotificationReminder, columnKey: NotificationListColumnKey) {
    switch (columnKey) {
      case 'agreedAmount':
        return reminder.agreedAmount;
      default:
        return this.getColumnText(reminder, columnKey);
    }
  }

  private snackBarMessage(message: string, error = false) {
    this.snackBar.open(message, error ? 'Dismiss' : 'Close', {
      duration: error ? 5000 : 3000
    });
  }

  private resizeState: {
    columnKey: NotificationListColumnKey;
    startX: number;
    startWidth: number;
  } | null = null;
}
