import { CommonModule, DatePipe } from '@angular/common';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { debounceTime, distinctUntilChanged, finalize, forkJoin, map } from 'rxjs';

import { APP_PERMISSIONS } from '../../../../core/auth/app-permissions';
import { SessionService } from '../../../../core/auth/session.service';
import { getPageRangeLabel } from '../../../../core/pagination/pagination.utils';
import { ScreenColumnPreference } from '../../../../core/screen-preferences/screen-grid-preference.models';
import {
  cloneScreenPreference,
  mapApiScreenPreference,
  toUpdateScreenPreferenceRequest
} from '../../../../core/screen-preferences/screen-grid-preference.utils';
import {
  GridSortDirection,
  getColumnSortKey,
  getNextGridSortDirection,
  isGridColumnSorted
} from '../../../../core/screen-preferences/screen-grid-sort.utils';
import { GridExportService } from '../../../../core/services/grid-export.service';
import { SubscriptionCatalogService, SubscriptionLookupItem } from '../../../../core/services/subscription-catalog.service';
import { TenantDirectoryService, TenantLookupItem } from '../../../../core/services/tenant-directory.service';
import { UIScreenPreference, UIScreenPreferenceApiService } from '../../../../core/services/ui-screen-preference-api.service';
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
import { TenantApiService } from '../../../tenants/data-access/tenant-api.service';
import { TenantAssignmentUser } from '../../../tenants/data-access/tenant.models';
import {
  SupportTicket,
  SupportTicketColumnKey,
  SupportTicketFormValue,
  SupportTicketGridPreference,
  SupportTicketPaymentFormValue,
  SupportTicketSortOption,
  SUPPORT_TICKET_SORT_OPTIONS,
  SUPPORT_TICKETS_SCREEN_KEY,
  createDefaultSupportTicketGridPreference
} from '../../data-access/support-ticket.models';
import { SupportTicketsFacade } from '../../data-access/support-tickets.facade';
import { SupportTicketAssignmentDialogComponent } from '../../ui/support-ticket-assignment-dialog.component';
import { SupportTicketFormDrawerComponent } from '../../ui/support-ticket-form-drawer.component';
import { SupportTicketHistoryDialogComponent } from '../../ui/support-ticket-history-dialog.component';
import { SupportTicketPaymentDrawerComponent } from '../../ui/support-ticket-payment-drawer.component';
import { SupportTicketStatusDialogComponent } from '../../ui/support-ticket-status-dialog.component';

@Component({
  selector: 'app-support-ticket-list-page',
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
    SearchableSelectComponent,
    ScreenGridPreferencesDialogComponent,
    SupportTicketFormDrawerComponent,
    SupportTicketPaymentDrawerComponent
  ],
  providers: [SupportTicketsFacade],
  templateUrl: './support-ticket-list-page.component.html',
  styleUrl: './support-ticket-list-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SupportTicketListPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  private readonly sessionService = inject(SessionService);
  private readonly tenantDirectory = inject(TenantDirectoryService);
  private readonly subscriptionCatalog = inject(SubscriptionCatalogService);
  private readonly tenantApi = inject(TenantApiService);
  private readonly gridExportService = inject(GridExportService);
  private readonly screenPreferenceApi = inject(UIScreenPreferenceApiService);
  private readonly datePipe = new DatePipe('en-US');
  private readonly amountFormatter = new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  protected readonly facade = inject(SupportTicketsFacade);
  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly sortControl = new FormControl<SupportTicketSortOption>('recent', { nonNullable: true });
  protected readonly pageSizeControl = new FormControl(10, { nonNullable: true });
  protected readonly tenants = signal<TenantLookupItem[]>([]);
  protected readonly subscriptions = signal<SubscriptionLookupItem[]>([]);
  protected readonly assignmentUsers = signal<TenantAssignmentUser[]>([]);
  protected readonly isLookupLoading = signal(false);
  protected readonly sortOptions = SUPPORT_TICKET_SORT_OPTIONS;
  protected readonly sortSelectOptions = mapSortOptionsToSearchableSelectOptions(this.sortOptions);
  protected readonly pageSizeOptions = createPageSizeOptions([10, 20, 50, 100, 0]);
  protected readonly defaultScreenPreference = createDefaultSupportTicketGridPreference();
  protected readonly sortDirection = signal<GridSortDirection>('desc');
  protected readonly canCreate = this.sessionService.hasPermission(APP_PERMISSIONS.supportTickets.create);
  protected readonly canEdit = this.sessionService.hasPermission(APP_PERMISSIONS.supportTickets.edit);
  protected readonly canAssign = this.sessionService.hasPermission(APP_PERMISSIONS.supportTickets.assign);
  protected readonly canChangeStatus = this.sessionService.hasPermission(APP_PERMISSIONS.supportTickets.changeStatus);
  protected readonly canOverrideCharge = this.sessionService.hasPermission(APP_PERMISSIONS.supportTickets.overrideCharge);
  protected readonly canRecordPayments = this.sessionService.hasPermission(APP_PERMISSIONS.payments.record);
  protected readonly canExport = this.sessionService.hasPermission(APP_PERMISSIONS.supportTickets.export);
  protected readonly canPersonalizeView = this.sessionService.isAuthenticated();
  protected readonly defaultCollectedBy = computed(() => this.sessionService.displayName());
  protected readonly isPreferenceDialogOpen = signal(false);
  protected readonly isPreferenceSaving = signal(false);
  protected readonly resizingColumnKey = signal<SupportTicketColumnKey | null>(null);
  protected readonly screenPreference = signal<SupportTicketGridPreference>(createDefaultSupportTicketGridPreference());
  protected readonly hasResults = computed(() => this.facade.tickets().length > 0);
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
  protected readonly pageRangeLabel = computed(() =>
    getPageRangeLabel(
      this.facade.totalCount(),
      this.facade.pageNumber(),
      this.facade.pageSize(),
      '0 tickets',
      'All {count} tickets'
    )
  );

  constructor() {
    this.initializePage();

    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.facade.setSearchTerm(value);
        this.reloadTickets();
      });

    this.sortControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      const nextDirection = this.getDefaultSortDirection(value);
      this.sortDirection.set(nextDirection);
      this.facade.setSort(value === 'recent' ? undefined : value, nextDirection);
      this.reloadTickets();
    });

    this.pageSizeControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.facade.setPageSize(value);
      this.reloadTickets();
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

  protected trackByTicket = (_index: number, ticket: SupportTicket) => ticket.id;
  protected trackByColumn = (_index: number, column: { columnKey: SupportTicketColumnKey }) => column.columnKey;

  protected formatLabel(value: string) {
    return value
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/\bAmc\b/g, 'AMC')
      .trim();
  }

  protected canAssignTicket(ticket: SupportTicket) {
    return this.canAssign && !this.isTicketLocked(ticket);
  }

  protected canChangeStatusForTicket(ticket: SupportTicket) {
    return this.canChangeStatus && !this.isTicketLocked(ticket);
  }

  protected canEditTicket(ticket: SupportTicket) {
    return this.canEdit && !this.isTicketLocked(ticket);
  }

  protected canRecordPaymentForTicket(ticket: SupportTicket) {
    return this.canRecordPayments
      && ticket.isChargeable
      && this.normalizeLabel(ticket.status) === 'waitingforpayment'
      && !ticket.paymentCollectionId;
  }

  protected refresh() {
    this.reloadTickets(true);
    this.loadLookups();
  }

  protected togglePreferenceDialog() {
    this.isPreferenceDialogOpen.update((value) => !value);
  }

  protected closePreferenceDialog() {
    this.isPreferenceDialogOpen.set(false);
  }

  protected reorderVisibleColumns(event: CdkDragDrop<ScreenColumnPreference<SupportTicketColumnKey>[]>) {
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
    columnKey: SupportTicketColumnKey,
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

  protected sortByColumn(column: ScreenColumnPreference<SupportTicketColumnKey>, event: MouseEvent) {
    event.stopPropagation();
    const sortKey = getColumnSortKey<SupportTicketSortOption>(column);

    if (!sortKey) {
      return;
    }

    const nextDirection = getNextGridSortDirection(
      this.sortControl.value,
      sortKey,
      this.sortDirection(),
      this.getDefaultSortDirection(sortKey)
    );
    this.sortDirection.set(nextDirection);
    this.sortControl.setValue(sortKey, { emitEvent: false });
    this.facade.setSort(sortKey === 'recent' ? undefined : sortKey, nextDirection);
    this.reloadTickets();
  }

  protected isSortedColumn(column: ScreenColumnPreference<SupportTicketColumnKey>) {
    return isGridColumnSorted(column, this.sortControl.value);
  }

  protected savePreferences(value: ScreenGridPreferenceFormValue<SupportTicketColumnKey, SupportTicketSortOption>) {
    this.isPreferenceSaving.set(true);
    this.screenPreferenceApi
      .updatePreference(SUPPORT_TICKETS_SCREEN_KEY, toUpdateScreenPreferenceRequest(value))
      .pipe(finalize(() => this.isPreferenceSaving.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to save ticket grid settings.');
          }

          this.applyPreference(this.toScreenPreference(response.data), true);
          this.isPreferenceDialogOpen.set(false);
          this.snackBar.open('Support ticket grid updated.', 'Close', { duration: 3000 });
        },
        error: (error: unknown) => {
          this.snackBar.open(this.facade.resolveError(error, 'Unable to save ticket grid settings.'), 'Dismiss', {
            duration: 5000
          });
        }
      });
  }

  protected exportTickets() {
    const count = this.gridExportService.exportCsv({
      fileName: 'support-tickets',
      rows: this.facade.tickets(),
      columns: this.exportColumns().map((column) => ({
        header: column.label,
        value: (ticket: SupportTicket) => this.getColumnExportValue(ticket, column.columnKey)
      }))
    });

    this.snackBar.open(
      count ? `Exported ${count} support ticket row(s).` : 'No support ticket rows available to export.',
      'Close',
      { duration: 3000 }
    );
  }

  protected openCreateDrawer() {
    this.facade.openCreateDrawer();
  }

  protected openEditDrawer(ticket: SupportTicket) {
    this.facade.openEditDrawer(ticket);
  }

  protected openPaymentDrawer(ticket: SupportTicket) {
    this.facade.openPaymentDrawer(ticket);
  }

  protected openHistoryDialog(ticket: SupportTicket) {
    this.facade.getTicket(ticket.id).subscribe({
      next: (details) => {
        this.dialog.open(SupportTicketHistoryDialogComponent, {
          data: { ticket: details },
          width: '52rem',
          maxWidth: 'calc(100vw - 2rem)',
          maxHeight: 'calc(100vh - 2rem)',
          panelClass: ['app-confirmation-dialog-panel', 'ticket-history-dialog-panel'],
          autoFocus: false
        });
      },
      error: (error) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to load ticket history.'), 'Close', {
          duration: 4500
        });
      }
    });
  }

  protected openAssignmentDialog(ticket: SupportTicket) {
    if (!this.canAssign) {
      return;
    }

    this.dialog.open(SupportTicketAssignmentDialogComponent, {
      data: { ticket, users: this.assignmentUsers() },
      width: '36rem',
      maxWidth: 'calc(100vw - 2rem)',
      panelClass: 'app-confirmation-dialog-panel',
      autoFocus: false,
      restoreFocus: true
    }).afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (!result) {
          return;
        }

        this.facade.assignTicket(ticket, result.assignedToUserId, result.note).subscribe({
          next: () => {
            this.snackBar.open('Ticket owner updated.', 'Close', { duration: 2200 });
            this.reloadTickets();
          },
          error: (error) => {
            this.snackBar.open(this.facade.resolveError(error, 'Unable to update ticket owner.'), 'Close', {
              duration: 4500
            });
          }
        });
      });
  }

  protected saveTicket(value: SupportTicketFormValue) {
    this.facade.saveTicket(value).subscribe({
      next: () => {
        this.snackBar.open('Support ticket saved.', 'Close', { duration: 2500 });
        this.reloadTickets();
      },
      error: (error) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to save support ticket.'), 'Close', {
          duration: 4500
        });
      }
    });
  }

  protected openStatusDialog(ticket: SupportTicket) {
    if (!this.canChangeStatus) {
      return;
    }

    this.dialog.open(SupportTicketStatusDialogComponent, {
      data: {
        ticket,
        canRecordPayment: this.canRecordPaymentForTicket(ticket)
      },
      width: '34rem',
      maxWidth: 'calc(100vw - 2rem)',
      panelClass: 'app-confirmation-dialog-panel',
      autoFocus: false,
      restoreFocus: true
    }).afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (!result) {
          return;
        }

        if (result.action === 'record-payment') {
          this.openPaymentDrawer(ticket);
          return;
        }

        this.facade.changeStatus(ticket, { status: result.status, note: result.note }).subscribe({
          next: () => {
            this.snackBar.open('Ticket status updated.', 'Close', { duration: 2200 });
            this.reloadTickets();
          },
          error: (error) => {
            this.snackBar.open(this.facade.resolveError(error, 'Unable to update status.'), 'Close', {
              duration: 4500
            });
            this.reloadTickets();
          }
        });
      });
  }

  protected recordPayment(value: SupportTicketPaymentFormValue) {
    this.facade.recordPayment(value).subscribe({
      next: () => {
        this.snackBar.open('Support payment recorded.', 'Close', { duration: 2500 });
        this.reloadTickets();
      },
      error: (error) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to record support payment.'), 'Close', {
          duration: 4500
        });
      }
    });
  }

  protected previousPage() {
    if (this.facade.pageNumber() <= 1 || this.facade.isLoading()) {
      return;
    }

    this.facade.setPage(this.facade.pageNumber() - 1);
    this.reloadTickets();
  }

  protected nextPage() {
    if (this.facade.pageNumber() >= this.facade.totalPages() || this.facade.isLoading()) {
      return;
    }

    this.facade.setPage(this.facade.pageNumber() + 1);
    this.reloadTickets();
  }

  protected isPillColumn(columnKey: SupportTicketColumnKey) {
    return columnKey === 'priority'
      || columnKey === 'coverageStatus'
      || columnKey === 'charge'
      || columnKey === 'status';
  }

  protected getColumnPillClass(ticket: SupportTicket, columnKey: SupportTicketColumnKey) {
    switch (columnKey) {
      case 'priority':
        return this.getPriorityClass(ticket.priority);
      case 'coverageStatus':
        return this.getCoverageClass(ticket.coverageStatus);
      case 'charge':
        return this.getChargeClass(ticket);
      case 'status':
        return this.getStatusClass(ticket.status);
      default:
        return 'status-pill--neutral';
    }
  }

  protected getColumnPrimaryText(ticket: SupportTicket, columnKey: SupportTicketColumnKey) {
    switch (columnKey) {
      case 'ticketNumber':
        return ticket.ticketNumber;
      case 'tenantSubscription':
        return ticket.tenantName;
      case 'priority':
        return this.formatLabel(ticket.priority);
      case 'category':
        return this.formatLabel(ticket.category);
      case 'coverageStatus':
        return this.formatLabel(ticket.coverageStatus);
      case 'charge':
        return ticket.isChargeable
          ? `${this.amountFormatter.format(ticket.chargeAmount ?? 0)} ${ticket.currency}`
          : 'Free';
      case 'assignedToUserName':
        return ticket.assignedToUserName || 'Unassigned';
      case 'status':
        return this.formatLabel(ticket.status);
      case 'createdAtUtc':
        return ticket.createdAtUtc;
      case 'notes':
        return ticket.notes[0]?.note || 'No notes';
      default:
        return '';
    }
  }

  protected getColumnSecondaryText(ticket: SupportTicket, columnKey: SupportTicketColumnKey) {
    switch (columnKey) {
      case 'ticketNumber':
        return ticket.title;
      case 'tenantSubscription':
        return `${ticket.productCode} | ${ticket.planCode} | ${ticket.instanceKey}`;
      case 'priority':
        return this.formatLabel(ticket.category);
      case 'coverageStatus':
        return ticket.coverageValidUntil
          ? `Until ${this.formatDate(ticket.coverageValidUntil, 'dd-MMM-yyyy')}`
          : this.formatLabel(ticket.supportCoverageMode);
      case 'charge':
        return ticket.isChargeable ? this.formatLabel(ticket.chargeReason) : 'Support included';
      case 'assignedToUserName':
        return `${ticket.assignedAtUtc ? 'Assigned' : 'Created'} ${this.formatDate(ticket.assignedAtUtc || ticket.createdAtUtc, 'dd-MMM-yyyy HH:mm')}`;
      case 'status':
        return ticket.paymentCollectionId ? 'Payment confirmed' : '';
      case 'createdAtUtc':
        return this.formatDate(ticket.createdAtUtc, 'dd-MMM-yyyy HH:mm');
      case 'notes':
        return ticket.notes[0]
          ? `${ticket.notes[0].createdBy || 'System'} | ${this.formatDate(ticket.notes[0].createdAtUtc, 'dd-MMM-yyyy HH:mm')}`
          : '';
      default:
        return '';
    }
  }

  protected getStatusClass(status: string) {
    const normalized = this.normalizeLabel(status);
    if (normalized === 'waitingforpayment' || normalized === 'waitingforcustomer') {
      return 'status-pill--warning';
    }

    if (normalized === 'resolved') {
      return 'status-pill--success';
    }

    if (normalized === 'cancelled') {
      return 'status-pill--danger';
    }

    if (normalized === 'assigned' || normalized === 'inprogress') {
      return 'status-pill--info';
    }

    return 'status-pill--neutral';
  }

  protected getPriorityClass(priority: string) {
    const normalized = this.normalizeLabel(priority);
    if (normalized === 'critical') {
      return 'status-pill--danger';
    }

    if (normalized === 'high') {
      return 'status-pill--warning';
    }

    if (normalized === 'medium') {
      return 'status-pill--info';
    }

    return 'status-pill--neutral';
  }

  protected getCoverageClass(coverageStatus: string) {
    const normalized = this.normalizeLabel(coverageStatus);
    if (normalized === 'subscriptionincluded' || normalized === 'amcactive') {
      return 'status-pill--success';
    }

    if (normalized === 'amcexpired' || normalized === 'amcnotconfigured') {
      return 'status-pill--danger';
    }

    return 'status-pill--warning';
  }

  protected getChargeClass(ticket: SupportTicket) {
    return ticket.isChargeable ? 'status-pill--warning' : 'status-pill--success';
  }

  private initializePage() {
    this.screenPreferenceApi.getPreference(SUPPORT_TICKETS_SCREEN_KEY).subscribe({
      next: (response) => {
        const preference = response.success && response.data
          ? this.toScreenPreference(response.data)
          : cloneScreenPreference(createDefaultSupportTicketGridPreference());
        this.applyPreference(preference);
        this.loadLookups();
        this.reloadTickets();
      },
      error: () => {
        this.applyPreference(cloneScreenPreference(createDefaultSupportTicketGridPreference()));
        this.loadLookups();
        this.reloadTickets();
      }
    });
  }

  private loadLookups() {
    this.isLookupLoading.set(true);
    forkJoin({
      tenants: this.tenantDirectory.getTenants(),
      subscriptions: this.subscriptionCatalog.getCollectableSubscriptions(),
      assignmentUsers: this.tenantApi.getAssignmentUsers().pipe(map((response) => response.data ?? []))
    })
      .pipe(finalize(() => this.isLookupLoading.set(false)))
      .subscribe({
        next: ({ tenants, subscriptions, assignmentUsers }) => {
          this.tenants.set(tenants);
          this.subscriptions.set(subscriptions);
          this.assignmentUsers.set(assignmentUsers);
        },
        error: () => {
          this.snackBar.open('Unable to load ticket lookup data.', 'Close', { duration: 3500 });
        }
      });
  }

  private applyPreference(preference: SupportTicketGridPreference, reload = false) {
    this.screenPreference.set(preference);
    this.pageSizeControl.setValue(preference.pageSize, { emitEvent: false });
    this.sortControl.setValue(preference.defaultSortBy, { emitEvent: false });
    this.facade.setPageSize(preference.pageSize);
    this.sortDirection.set(this.getDefaultSortDirection(preference.defaultSortBy));
    this.facade.setSort(
      preference.defaultSortBy === 'recent' ? undefined : preference.defaultSortBy,
      this.sortDirection()
    );

    if (reload) {
      this.reloadTickets();
    }
  }

  private applyColumnCollection(columns: ScreenColumnPreference<SupportTicketColumnKey>[]) {
    this.screenPreference.update((preference) => ({
      ...preference,
      columns: columns.map((column, index) => ({
        ...column,
        displayOrder: (index + 1) * 10
      }))
    }));
  }

  private updateColumnWidth(columnKey: SupportTicketColumnKey, width: number) {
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
        SUPPORT_TICKETS_SCREEN_KEY,
        toUpdateScreenPreferenceRequest({
          pageSize: preference.pageSize,
          defaultSortBy: preference.defaultSortBy,
          columns: preference.columns
        })
      )
      .subscribe({
        error: (error: unknown) => {
          this.snackBar.open(this.facade.resolveError(error, errorMessage), 'Dismiss', {
            duration: 5000
          });
        }
      });
  }

  private toScreenPreference(preference: UIScreenPreference) {
    return mapApiScreenPreference(preference, createDefaultSupportTicketGridPreference(), SUPPORT_TICKET_SORT_OPTIONS);
  }

  private getDefaultSortDirection(sortBy: SupportTicketSortOption): GridSortDirection {
    return sortBy === 'recent' || sortBy === 'createdatutc' ? 'desc' : 'asc';
  }

  private getColumnExportValue(ticket: SupportTicket, columnKey: SupportTicketColumnKey) {
    switch (columnKey) {
      case 'ticketNumber':
        return `${ticket.ticketNumber} - ${ticket.title}`;
      case 'tenantSubscription':
        return `${ticket.tenantName} / ${ticket.productCode} / ${ticket.planCode} / ${ticket.instanceKey}`;
      case 'charge':
        return ticket.isChargeable
          ? `${ticket.chargeAmount ?? 0} ${ticket.currency} (${this.formatLabel(ticket.chargeReason)})`
          : 'Free';
      case 'createdAtUtc':
        return this.formatDate(ticket.createdAtUtc, 'dd-MMM-yyyy HH:mm');
      case 'notes':
        return ticket.notes.map((note) => note.note).join(' | ');
      default:
        return this.getColumnPrimaryText(ticket, columnKey);
    }
  }

  private formatDate(value: string | null | undefined, format: string) {
    if (!value) {
      return '';
    }

    return this.datePipe.transform(value, format) ?? value;
  }

  private reloadTickets(showToast = false) {
    this.facade.loadTickets().subscribe({
      next: () => {
        if (showToast) {
          this.snackBar.open('Support tickets refreshed.', 'Close', { duration: 1800 });
        }
      },
      error: (error) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to load support tickets.'), 'Close', {
          duration: 4500
        });
      }
    });
  }

  private normalizeLabel(value: string) {
    return value.replace(/\s+/g, '').toLowerCase();
  }

  private isTicketLocked(ticket: SupportTicket) {
    const normalizedStatus = this.normalizeLabel(ticket.status);
    return normalizedStatus === 'resolved'
      || normalizedStatus === 'closed'
      || normalizedStatus === 'cancelled';
  }

  private resizeState: {
    columnKey: SupportTicketColumnKey;
    startX: number;
    startWidth: number;
  } | null = null;
}
