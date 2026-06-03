import { CommonModule, DatePipe } from '@angular/common';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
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
import { GridExportService } from '../../../../core/services/grid-export.service';
import { UIScreenPreferenceApiService } from '../../../../core/services/ui-screen-preference-api.service';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { SearchableSelectComponent } from '../../../../shared/ui/searchable-select/searchable-select.component';
import { createPageSizeOptions } from '../../../../shared/ui/searchable-select/searchable-select.utils';
import { getPaymentPurposeLabel } from '../../../../core/finance/payment-purpose.utils';
import {
  ScreenGridPreferenceFormValue
} from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import { ScreenGridPreferencesDialogComponent } from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import {
  PAYMENT_SORT_OPTIONS,
  PAYMENTS_SCREEN_KEY,
  Payment,
  PaymentColumnKey,
  PaymentFormValue,
  PaymentGridPreference,
  RecordPaymentsResult,
  PaymentSortOption,
  createDefaultPaymentGridPreference
} from '../../data-access/payment.models';
import { PaymentsFacade } from '../../data-access/payments.facade';
import { PaymentFormDrawerComponent } from '../../ui/payment-form-drawer.component';

@Component({
  selector: 'app-payment-list-page',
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
    PaymentFormDrawerComponent
  ],
  providers: [PaymentsFacade],
  templateUrl: './payment-list-page.component.html',
  styleUrl: './payment-list-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PaymentListPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly snackBar = inject(MatSnackBar);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sessionService = inject(SessionService);
  private readonly gridExportService = inject(GridExportService);
  private readonly screenPreferenceApi = inject(UIScreenPreferenceApiService);
  private readonly datePipe = new DatePipe('en-US');
  private readonly amountFormatter = new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  protected readonly facade = inject(PaymentsFacade);
  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly sortControl = new FormControl<PaymentSortOption>('recent', { nonNullable: true });
  protected readonly pageSizeControl = new FormControl(10, { nonNullable: true });
  protected readonly sortOptions = PAYMENT_SORT_OPTIONS;
  protected readonly defaultScreenPreference = createDefaultPaymentGridPreference();
  protected readonly sortDirection = signal<GridSortDirection>('desc');
  protected readonly canPersonalizeView = true;
  protected readonly canRecordPayments = this.sessionService.hasPermission(APP_PERMISSIONS.payments.record);
  protected readonly pageSizeOptions = createPageSizeOptions([10, 20, 50, 100, 0]);
  private readonly requestedSubscriptionId = signal<number | null>(null);
  private readonly isCatalogReady = signal(false);

  protected readonly isPreferenceDialogOpen = signal(false);
  protected readonly isPreferenceSaving = signal(false);
  protected readonly resizingColumnKey = signal<PaymentColumnKey | null>(null);
  protected readonly screenPreference = signal<PaymentGridPreference>(createDefaultPaymentGridPreference());
  protected readonly hasResults = computed(() => this.facade.payments().length > 0);
  protected readonly visiblePaymentCount = computed(() => this.facade.payments().length);
  protected readonly billableSubscriptionCount = computed(() => this.facade.subscriptions().length);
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
      this.facade.totalCount(),
      this.facade.pageNumber(),
      this.facade.pageSize(),
      '0 payments',
      'All {count} payments'
    );
  });

  constructor() {
    this.initializePage();

    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.facade.setSearchTerm(value);
        this.reloadPayments();
      });

    this.pageSizeControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.facade.setPageSize(value);
      this.reloadPayments();
    });

    this.sortControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      const nextDirection = this.getDefaultSortDirection(value);
      this.sortDirection.set(nextDirection);
      this.facade.setSort(value === 'recent' ? undefined : value, nextDirection);
      this.reloadPayments();
    });

    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const subscriptionId = Number(params.get('subscriptionId'));
        this.requestedSubscriptionId.set(Number.isFinite(subscriptionId) && subscriptionId > 0 ? subscriptionId : null);
        this.tryOpenRequestedSubscription();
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

  protected trackByPayment = (_index: number, payment: Payment) => payment.id;
  protected trackByColumn = (_index: number, column: { columnKey: PaymentColumnKey }) => column.columnKey;

  protected refresh() {
    this.reloadPayments(true);
  }

  protected togglePreferenceDialog() {
    this.isPreferenceDialogOpen.update((value) => !value);
  }

  protected closePreferenceDialog() {
    this.isPreferenceDialogOpen.set(false);
  }

  protected reorderVisibleColumns(event: CdkDragDrop<ScreenColumnPreference<PaymentColumnKey>[]>) {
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
    columnKey: PaymentColumnKey,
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

  protected sortByColumn(column: ScreenColumnPreference<PaymentColumnKey>, event: MouseEvent) {
    event.stopPropagation();
    const sortKey = getColumnSortKey<PaymentSortOption>(column);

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
    this.reloadPayments();
  }

  protected isSortedColumn(column: ScreenColumnPreference<PaymentColumnKey>) {
    return isGridColumnSorted(column, this.sortControl.value);
  }

  protected savePreferences(value: ScreenGridPreferenceFormValue<PaymentColumnKey, PaymentSortOption>) {
    this.isPreferenceSaving.set(true);
    this.screenPreferenceApi
      .updatePreference(PAYMENTS_SCREEN_KEY, toUpdateScreenPreferenceRequest(value))
      .pipe(finalize(() => this.isPreferenceSaving.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to save payment view settings.');
          }

          this.applyPreference(this.toScreenPreference(response.data), true);
          this.isPreferenceDialogOpen.set(false);
          this.snackBar.open('Payment grid updated.', 'Close', { duration: 3000 });
        },
        error: (error: unknown) => {
          this.snackBar.open(this.facade.resolveError(error, 'Unable to save payment view settings.'), 'Dismiss', {
            duration: 5000
          });
        }
      });
  }

  protected exportPayments() {
    const count = this.gridExportService.exportCsv({
      fileName: 'payments',
      rows: this.facade.payments(),
      columns: this.exportColumns().map((column) => ({
        header: column.label,
        value: (payment: Payment) => this.getColumnExportValue(payment, column.columnKey)
      }))
    });

    this.snackBar.open(
      count ? `Exported ${count} payment row(s).` : 'No payment rows available to export.',
      'Close',
      { duration: 3000 }
    );
  }

  protected openRecord() {
    if (!this.canRecordPayments) {
      return;
    }

    this.facade.openRecordDrawer();
  }

  protected previousPage() {
    if (this.facade.pageNumber() <= 1 || this.facade.isLoading()) {
      return;
    }

    this.facade.setPage(this.facade.pageNumber() - 1);
    this.reloadPayments();
  }

  protected nextPage() {
    if (this.facade.pageNumber() >= this.facade.totalPages() || this.facade.isLoading()) {
      return;
    }

    this.facade.setPage(this.facade.pageNumber() + 1);
    this.reloadPayments();
  }

  protected savePayment(value: PaymentFormValue) {
    this.facade.recordPayment(value).subscribe({
      next: (result) => {
        this.snackBar.open(this.getPaymentRecordedMessage(result), 'Close', {
          duration: 4500
        });
        this.reloadPayments();
        this.reloadSubscriptions();
      },
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to record payment.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  protected closeDrawer() {
    this.facade.closeDrawer();
  }

  protected getStatusClass(status: string) {
    return `status-pill--${this.facade.getStatusOption(status)?.tone ?? 'neutral'}`;
  }

  protected getColumnText(payment: Payment, columnKey: PaymentColumnKey) {
    switch (columnKey) {
      case 'paymentPurpose':
        return getPaymentPurposeLabel(payment.paymentPurpose);
      case 'referenceNumber':
        return payment.referenceNumber;
      case 'paymentMode':
        return payment.paymentMode;
      case 'amount':
        return `${this.amountFormatter.format(payment.amount)} ${payment.currency}`;
      case 'currency':
        return payment.currency;
      case 'paymentDateUtc':
        return this.datePipe.transform(payment.paymentDateUtc, 'medium') ?? payment.paymentDateUtc;
      case 'chequeDate':
        return payment.chequeDate ?? 'Not set';
      case 'collectedBy':
        return payment.collectedBy;
      case 'tenantName':
        return payment.tenantName || this.getSubscriptionByPayment(payment)?.tenantName || `Tenant #${payment.tenantId}`;
      case 'productCode':
        return payment.productCode || this.getSubscriptionByPayment(payment)?.productCode || 'Not set';
      case 'productName':
        return payment.productName || this.getSubscriptionByPayment(payment)?.productName || 'Not set';
      case 'planCode':
        return payment.planCode || this.getSubscriptionByPayment(payment)?.planCode || 'Not set';
      case 'planName':
        return payment.planName || this.getSubscriptionByPayment(payment)?.planName || 'Not set';
      case 'subscriptionLabel':
        return this.getSubscriptionLabel(payment);
      case 'subscriptionMeta':
        return this.getSubscriptionMeta(payment);
      case 'status':
        return payment.status;
      case 'isRenewalPayment':
        if (payment.paymentPurpose !== 'PlanCharge') {
          return 'Not applicable';
        }

        return payment.isRenewalPayment ? 'Renewal payment' : 'Initial plan payment';
      case 'attachmentPath':
        return payment.attachmentPath ? 'Attachment available' : 'No attachment';
      case 'notes':
        return payment.notes?.trim() || 'No payment note';
      default:
        return '';
    }
  }

  protected isStatusColumn(columnKey: PaymentColumnKey) {
    return columnKey === 'status';
  }

  private initializePage() {
    this.screenPreferenceApi.getPreference(PAYMENTS_SCREEN_KEY).subscribe({
      next: (response) => {
        const preference = response.success && response.data
          ? this.toScreenPreference(response.data)
          : cloneScreenPreference(createDefaultPaymentGridPreference());
        this.applyPreference(preference);
        this.initializeFacade();
      },
      error: () => {
        this.applyPreference(cloneScreenPreference(createDefaultPaymentGridPreference()));
        this.initializeFacade();
      }
    });
  }

  private initializeFacade() {
    this.facade.initialize().subscribe({
      next: () => {
        this.isCatalogReady.set(true);
        this.tryOpenRequestedSubscription();
      },
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to load payments.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  private applyPreference(preference: PaymentGridPreference, reload = false) {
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
      this.reloadPayments();
    }
  }

  private toScreenPreference(preference: Parameters<typeof mapApiScreenPreference>[0]) {
    return mapApiScreenPreference(preference, createDefaultPaymentGridPreference(), PAYMENT_SORT_OPTIONS);
  }

  private getDefaultSortDirection(sortBy: PaymentSortOption): GridSortDirection {
    return sortBy === 'recent' || sortBy === 'paymentDateUtc' ? 'desc' : 'asc';
  }

  private applyColumnCollection(columns: ScreenColumnPreference<PaymentColumnKey>[]) {
    this.screenPreference.update((preference) => ({
      ...preference,
      columns: columns.map((column, index) => ({
        ...column,
        displayOrder: (index + 1) * 10
      }))
    }));
  }

  private updateColumnWidth(columnKey: PaymentColumnKey, width: number) {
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
        PAYMENTS_SCREEN_KEY,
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

  private getColumnExportValue(payment: Payment, columnKey: PaymentColumnKey) {
    switch (columnKey) {
      case 'amount':
        return payment.amount;
      case 'isRenewalPayment':
        return payment.isRenewalPayment;
      default:
        return this.getColumnText(payment, columnKey);
    }
  }

  private getSubscriptionLabel(payment: Payment) {
    if (payment.tenantName || payment.productName || payment.planName) {
      return [payment.tenantName, payment.productName, payment.planName].filter(Boolean).join(' / ');
    }

    const subscription = this.facade.getSubscriptionById(payment.subscriptionId);
    if (!subscription) {
      return `Subscription #${payment.subscriptionId}`;
    }

    return `${subscription.tenantName} / ${subscription.productName} / ${subscription.planName}`;
  }

  private getSubscriptionMeta(payment: Payment) {
    if (payment.productCode || payment.planCode) {
      return [payment.productCode, payment.planCode].filter(Boolean).join(' | ');
    }

    const subscription = this.facade.getSubscriptionById(payment.subscriptionId);
    if (!subscription) {
      return 'Context unavailable';
    }

    return `${subscription.instanceKey} | ${subscription.status}`;
  }

  private getSubscriptionByPayment(payment: Payment) {
    return this.facade.getSubscriptionById(payment.subscriptionId);
  }

  private getPaymentRecordedMessage(result: RecordPaymentsResult) {
    if (result.payments.length === 1) {
      const [payment] = result.payments;
      switch (payment.paymentPurpose) {
        case 'Setup':
          return 'Setup / installation payment recorded successfully.';
        case 'Amc':
          return 'AMC payment recorded successfully.';
        case 'ServerCost':
          return 'Server cost payment recorded successfully.';
        case 'SupportIncident':
          return 'Incident support payment recorded successfully.';
        case 'PlanCharge': {
          const subscription = this.getSubscriptionByPayment(payment);
          if (subscription?.commercialModel === 'OneTime') {
            return 'One-time licence payment recorded successfully.';
          }

          return payment.isRenewalPayment
            ? 'Subscription renewal recorded successfully and the paid period has been extended.'
            : 'Subscription payment recorded successfully and the paid period is now active.';
        }
        default:
          return 'Payment recorded successfully.';
      }
    }

    return `${result.payments.length} payment rows recorded successfully in one payment session.`;
  }

  private reloadPayments(showErrorToast = false) {
    this.facade.loadPayments().subscribe({
      error: (error: unknown) => {
        if (showErrorToast) {
          this.snackBar.open(this.facade.resolveError(error, 'Unable to refresh payments.'), 'Dismiss', {
            duration: 5000
          });
        }
      }
    });
  }

  private reloadSubscriptions() {
    this.facade.loadSubscriptions().subscribe({
      next: () => {
        this.isCatalogReady.set(true);
        this.tryOpenRequestedSubscription();
      },
      error: () => undefined
    });
  }

  private tryOpenRequestedSubscription() {
    const subscriptionId = this.requestedSubscriptionId();
    if (!subscriptionId || !this.canRecordPayments || !this.isCatalogReady()) {
      return;
    }

    const subscription = this.facade.getSubscriptionById(subscriptionId);
    if (!subscription || !subscription.hasAnyDueCharge) {
      this.clearRequestedSubscriptionQueryParam();
      return;
    }

    this.facade.openRecordDrawer(subscriptionId);
    this.clearRequestedSubscriptionQueryParam();
  }

  private clearRequestedSubscriptionQueryParam() {
    this.requestedSubscriptionId.set(null);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { subscriptionId: null },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  private resizeState: {
    columnKey: PaymentColumnKey;
    startX: number;
    startWidth: number;
  } | null = null;
}
