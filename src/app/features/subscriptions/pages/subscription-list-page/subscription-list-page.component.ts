import { CommonModule } from '@angular/common';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatNativeDateModule } from '@angular/material/core';
import { debounceTime, distinctUntilChanged, finalize } from 'rxjs';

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
import {
  UIScreenPreference,
  UIScreenPreferenceApiService
} from '../../../../core/services/ui-screen-preference-api.service';
import { ConfirmationDialogService } from '../../../../core/services/confirmation-dialog.service';
import { GridExportService } from '../../../../core/services/grid-export.service';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { SearchableSelectComponent } from '../../../../shared/ui/searchable-select/searchable-select.component';
import {
  createPageSizeOptions,
  mapSortOptionsToSearchableSelectOptions
} from '../../../../shared/ui/searchable-select/searchable-select.utils';
import {
  ScreenGridPreferenceFormValue,
} from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import { ScreenGridPreferencesDialogComponent } from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import {
  IssueSubscriptionSecretResponse,
  Subscription,
  SubscriptionColumnKey,
  SubscriptionConfigurationFormValue,
  SubscriptionFormValue,
  SubscriptionGridPreference,
  SubscriptionSupportCoverageQuickFilter,
  SUBSCRIPTION_SUPPORT_COVERAGE_QUICK_FILTER_OPTIONS,
  SubscriptionSortOption,
  SUBSCRIPTIONS_SCREEN_KEY,
  SUBSCRIPTION_SORT_OPTIONS,
  createDefaultSubscriptionGridPreference,
  formatDateOnly,
  parseDateOnly
} from '../../data-access/subscription.models';
import { SubscriptionConfigurationDrawerComponent } from '../../ui/subscription-configuration-drawer.component';
import { SubscriptionsFacade } from '../../data-access/subscriptions.facade';
import { SubscriptionFormDrawerComponent } from '../../ui/subscription-form-drawer.component';

@Component({
  selector: 'app-subscription-list-page',
  standalone: true,
  imports: [
    CommonModule,
    DragDropModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatNativeDateModule,
    MatProgressBarModule,
    MatSelectModule,
    MatSidenavModule,
    MatSnackBarModule,
    MatTooltipModule,
    PageHeaderComponent,
    RouterLink,
    SearchableSelectComponent,
    ScreenGridPreferencesDialogComponent,
    SubscriptionFormDrawerComponent,
    SubscriptionConfigurationDrawerComponent
  ],
  providers: [SubscriptionsFacade],
  templateUrl: './subscription-list-page.component.html',
  styleUrl: './subscription-list-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubscriptionListPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly snackBar = inject(MatSnackBar);
  private readonly sessionService = inject(SessionService);
  private readonly gridExportService = inject(GridExportService);
  private readonly screenPreferenceApi = inject(UIScreenPreferenceApiService);
  private readonly confirmationDialog = inject(ConfirmationDialogService);
  private readonly amountFormatter = new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  protected readonly facade = inject(SubscriptionsFacade);
  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly sortControl = new FormControl<SubscriptionSortOption>('recent', { nonNullable: true });
  protected readonly pageSizeControl = new FormControl(10, { nonNullable: true });
  protected readonly trialStartControl = new FormControl<Date | null>(null);
  protected readonly trialEndControl = new FormControl<Date | null>(null);
  protected readonly trialRemarksControl = new FormControl('', { nonNullable: true });

  protected readonly sortOptions = SUBSCRIPTION_SORT_OPTIONS;
  protected readonly sortSelectOptions = mapSortOptionsToSearchableSelectOptions(this.sortOptions);
  protected readonly pageSizeOptions = createPageSizeOptions([10, 20, 50, 100, 0]);
  protected readonly supportCoverageQuickFilterOptions = SUBSCRIPTION_SUPPORT_COVERAGE_QUICK_FILTER_OPTIONS;
  protected readonly defaultScreenPreference = createDefaultSubscriptionGridPreference();
  protected readonly sortDirection = signal<GridSortDirection>('asc');
  protected readonly canCreateSubscriptions = this.sessionService.hasPermission(APP_PERMISSIONS.subscriptions.create);
  protected readonly canViewAnalysis = this.sessionService.hasPermission(APP_PERMISSIONS.subscriptions.analysisView);
  protected readonly canRecordPayments = this.sessionService.hasPermission(APP_PERMISSIONS.payments.record);
  protected readonly canEditSubscriptions = this.sessionService.hasPermission(APP_PERMISSIONS.subscriptions.edit);
  protected readonly canActivateTrials = this.sessionService.hasPermission(APP_PERMISSIONS.subscriptions.activateTrial);
  protected readonly canCancelSubscriptions = this.sessionService.hasPermission(APP_PERMISSIONS.subscriptions.cancel);
  protected readonly canReissueSecrets = this.sessionService.hasPermission(APP_PERMISSIONS.subscriptions.reissueSecret);
  protected readonly canManageConfiguration = this.sessionService.hasPermission(APP_PERMISSIONS.subscriptions.manageConfiguration);
  protected readonly hasSubscriptionActions = this.sessionService.hasPermission(
    APP_PERMISSIONS.payments.record,
    APP_PERMISSIONS.subscriptions.create,
    APP_PERMISSIONS.subscriptions.analysisView,
    APP_PERMISSIONS.subscriptions.edit,
    APP_PERMISSIONS.subscriptions.activateTrial,
    APP_PERMISSIONS.subscriptions.cancel,
    APP_PERMISSIONS.subscriptions.reissueSecret,
    APP_PERMISSIONS.subscriptions.manageConfiguration
  );
  protected readonly canPersonalizeView = this.sessionService.isAuthenticated();

  protected readonly activeTrialEditorId = signal<number | null>(null);
  protected readonly isTrialSubmitting = signal(false);
  protected readonly isPreferenceDialogOpen = signal(false);
  protected readonly isPreferenceSaving = signal(false);
  protected readonly resizingColumnKey = signal<SubscriptionColumnKey | null>(null);
  protected readonly screenPreference = signal<SubscriptionGridPreference>(createDefaultSubscriptionGridPreference());
  protected readonly hasResults = computed(() => this.facade.subscriptions().length > 0);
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
    const visibleColumns = this.visibleColumns();
    const dataColumns = visibleColumns.length
      ? visibleColumns
          .map((column) => `minmax(${column.width ?? 140}px, ${column.width ?? 140}px)`)
          .join(' ')
      : 'minmax(12rem, 1fr)';
    const actionColumn = 'max-content';
    return `${dataColumns} ${actionColumn}`;
  });
  protected readonly pageRangeLabel = computed(() => {
    return getPageRangeLabel(
      this.facade.totalCount(),
      this.facade.pageNumber(),
      this.facade.pageSize(),
      '0 subscriptions',
      'All {count} subscriptions'
    );
  });

  constructor() {
    this.initializePage();

    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.facade.setSearchTerm(value);
        this.reloadSubscriptions();
      });

    this.sortControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.sortDirection.set('asc');
      this.facade.setSort(value === 'recent' ? undefined : value, this.sortDirection());
      this.reloadSubscriptions();
    });

    this.pageSizeControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.facade.setPageSize(value);
      this.reloadSubscriptions();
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

  protected trackBySubscription = (_index: number, subscription: Subscription) => subscription.id;
  protected trackByColumn = (_index: number, column: { columnKey: SubscriptionColumnKey }) => column.columnKey;

  protected refresh() {
    this.reloadSubscriptions(true);
  }

  protected isActiveSupportCoverageQuickFilter(value: SubscriptionSupportCoverageQuickFilter) {
    return this.facade.supportCoverageStatusFilter() === value;
  }

  protected applySupportCoverageQuickFilter(value: SubscriptionSupportCoverageQuickFilter) {
    if (this.facade.supportCoverageStatusFilter() === value) {
      return;
    }

    this.facade.setSupportCoverageStatusFilter(value);
    this.reloadSubscriptions();
  }

  protected togglePreferenceDialog() {
    this.isPreferenceDialogOpen.update((value) => !value);
  }

  protected closePreferenceDialog() {
    this.isPreferenceDialogOpen.set(false);
  }

  protected reorderVisibleColumns(event: CdkDragDrop<ScreenColumnPreference<SubscriptionColumnKey>[]>) {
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
    columnKey: SubscriptionColumnKey,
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

  protected sortByColumn(column: ScreenColumnPreference<SubscriptionColumnKey>, event: MouseEvent) {
    event.stopPropagation();
    const sortKey = getColumnSortKey<SubscriptionSortOption>(column);

    if (!sortKey) {
      return;
    }

    const nextDirection = getNextGridSortDirection(this.sortControl.value, sortKey, this.sortDirection());
    this.sortDirection.set(nextDirection);
    this.sortControl.setValue(sortKey, { emitEvent: false });
    this.facade.setSort(sortKey === 'recent' ? undefined : sortKey, nextDirection);
    this.reloadSubscriptions();
  }

  protected isSortedColumn(column: ScreenColumnPreference<SubscriptionColumnKey>) {
    return isGridColumnSorted(column, this.sortControl.value);
  }

  protected savePreferences(value: ScreenGridPreferenceFormValue<SubscriptionColumnKey, SubscriptionSortOption>) {
    this.isPreferenceSaving.set(true);
    this.screenPreferenceApi
      .updatePreference(SUBSCRIPTIONS_SCREEN_KEY, toUpdateScreenPreferenceRequest(value))
      .pipe(finalize(() => this.isPreferenceSaving.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to save screen preferences.');
          }

          const preference = this.toScreenPreference(response.data);
          this.applyPreference(preference, true);
          this.isPreferenceDialogOpen.set(false);
          this.snackBar.open('Subscriptions view updated.', 'Close', { duration: 3000 });
        },
        error: (error: unknown) => {
          this.snackBar.open(this.facade.resolveError(error, 'Unable to save screen preferences.'), 'Dismiss', {
            duration: 5000
          });
        }
      });
  }

  protected exportSubscriptions() {
    const exportColumns = this.exportColumns();
    const count = this.gridExportService.exportCsv({
      fileName: 'subscriptions',
      rows: this.facade.subscriptions(),
      columns: exportColumns.map((column) => ({
        header: column.label,
        value: (subscription: Subscription) => this.getColumnExportValue(subscription, column.columnKey)
      }))
    });

    this.snackBar.open(
      count ? `Exported ${count} subscription row(s).` : 'No subscription rows available to export.',
      'Close',
      { duration: 3000 }
    );
  }

  protected canActivateTrial(subscription: Subscription) {
    return this.canActivateTrials
      && subscription.status === 'WaitingForPayment'
      && !subscription.trialStart
      && !subscription.trialEnd;
  }

  protected canDownloadCredentials(subscription: Subscription) {
    return this.canReissueSecrets && !['Cancelled', 'Expired'].includes(subscription.status);
  }

  protected canReissueCredentials(subscription: Subscription) {
    return this.canReissueSecrets && !['Cancelled', 'Expired'].includes(subscription.status);
  }

  protected canOpenPaymentCollection(subscription: Subscription) {
    return this.canRecordPayments && subscription.hasAnyDueCharge;
  }

  protected openCreate() {
    if (!this.canCreateSubscriptions) {
      return;
    }

    this.facade.openCreateDrawer();
  }

  protected openEdit(subscription: Subscription) {
    if (!this.canEditSubscriptions) {
      return;
    }

    this.facade.openEditDrawer(subscription);

    if (!this.canReissueSecrets) {
      return;
    }

    this.facade.loadStoredSecret(subscription.id).subscribe({
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to load the current subscription secret.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  protected openConfiguration(subscription: Subscription) {
    if (!this.canManageConfiguration) {
      return;
    }

    this.facade.openConfigurationDrawer(subscription).subscribe({
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to load subscription configuration.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  protected previousPage() {
    if (this.facade.pageNumber() <= 1 || this.facade.isLoading()) {
      return;
    }

    this.facade.setPage(this.facade.pageNumber() - 1);
    this.reloadSubscriptions();
  }

  protected nextPage() {
    if (this.facade.pageNumber() >= this.facade.totalPages() || this.facade.isLoading()) {
      return;
    }

    this.facade.setPage(this.facade.pageNumber() + 1);
    this.reloadSubscriptions();
  }

  protected saveSubscription(value: SubscriptionFormValue) {
    if (!this.hasSubscriptionActions) {
      return;
    }

    this.facade.saveSubscription(value).subscribe({
      next: (result) => {
        this.snackBar.open(
          result.mode === 'create'
            ? 'Subscription created successfully. Copy the secret before leaving the page.'
            : 'Subscription updated successfully.',
          'Close',
          { duration: 4000 }
        );
        this.reloadSubscriptions();
      },
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to save subscription.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  protected cancelSubscription(subscription: Subscription) {
    if (!this.canCancelSubscriptions) {
      return;
    }

    this.confirmationDialog.confirm({
      title: 'Cancel subscription?',
      message: `This will cancel ${subscription.tenantName} / ${subscription.instanceKey}. The subscription will no longer be available for product validation once the cancellation is applied.`,
      confirmLabel: 'Cancel subscription',
      tone: 'danger'
    }).subscribe((confirmed) => {
      if (!confirmed) {
        return;
      }

      this.facade.cancelSubscription(subscription.id).subscribe({
        next: () => {
          this.snackBar.open(`${subscription.instanceKey} has been cancelled.`, 'Close', { duration: 3000 });
          this.reloadSubscriptions();
        },
        error: (error: unknown) => {
          this.snackBar.open(this.facade.resolveError(error, 'Unable to cancel subscription.'), 'Dismiss', {
            duration: 5000
          });
        }
      });
    });
  }

  protected saveConfiguration(value: SubscriptionConfigurationFormValue) {
    const subscription = this.facade.configurationTarget();
    if (!subscription || !this.canManageConfiguration) {
      return;
    }

    this.facade.saveConfiguration(subscription.id, value).subscribe({
      next: () => {
        this.snackBar.open('Subscription configuration saved successfully.', 'Close', { duration: 3000 });
        this.reloadSubscriptions();
      },
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to save subscription configuration.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  protected openTrialEditor(subscription: Subscription) {
    if (!this.canActivateTrial(subscription)) {
      return;
    }

    const startDate = this.getSuggestedTrialStart(subscription);
    this.activeTrialEditorId.set(subscription.id);
    this.trialStartControl.setValue(startDate);
    this.trialEndControl.setValue(this.addDays(startDate, 14));
    this.trialRemarksControl.setValue(subscription.remarks ?? '');
  }

  protected closeTrialEditor() {
    this.activeTrialEditorId.set(null);
    this.isTrialSubmitting.set(false);
    this.trialStartControl.setValue(null);
    this.trialEndControl.setValue(null);
    this.trialRemarksControl.setValue('');
  }

  protected activateTrial(subscription: Subscription) {
    if (!this.canActivateTrial(subscription)) {
      return;
    }

    const trialStart = this.trialStartControl.value;
    const trialEnd = this.trialEndControl.value;

    if (!trialStart || !trialEnd) {
      this.snackBar.open('Trial start and end dates are required.', 'Close', { duration: 4000 });
      return;
    }

    if (trialEnd.getTime() < trialStart.getTime()) {
      this.snackBar.open('Trial end date cannot be earlier than trial start date.', 'Close', { duration: 4000 });
      return;
    }

    this.isTrialSubmitting.set(true);

    this.facade.activateTrial(subscription.id, {
      trialStart: formatDateOnly(trialStart) ?? '',
      trialEnd: formatDateOnly(trialEnd) ?? '',
      remarks: this.trialRemarksControl.value.trim() || null
    }).subscribe({
      next: () => {
        this.snackBar.open(`${subscription.instanceKey} trial activated.`, 'Close', { duration: 3000 });
        this.closeTrialEditor();
        this.reloadSubscriptions();
      },
      error: (error: unknown) => {
        this.isTrialSubmitting.set(false);
        this.snackBar.open(this.facade.resolveError(error, 'Unable to activate trial.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  protected downloadSubscriptionKey(subscription: Subscription) {
    if (!this.canDownloadCredentials(subscription)) {
      return;
    }

    const fileName = this.normalizeFileName(
      `${subscription.tenantName}-${subscription.productName}-${subscription.instanceKey}-subscription-key.json`
    );
    const payload = {
      subscriptionId: subscription.id,
      subscriptionKey: subscription.subscriptionKey,
      tenantName: subscription.tenantName,
      productName: subscription.productName,
      planName: subscription.planName,
      instanceKey: subscription.instanceKey,
      generatedAtUtc: new Date().toISOString()
    };

    this.downloadJsonFile(fileName, payload);
    this.snackBar.open('Subscription key file downloaded.', 'Close', { duration: 3000 });
  }

  protected reissueSecret(subscription: Subscription) {
    if (!this.canReissueCredentials(subscription)) {
      return;
    }

    this.confirmationDialog.confirm({
      title: 'Reissue subscription secret?',
      message: `A new secret will be generated for ${subscription.instanceKey}, and the previous secret will stop working immediately. Make sure the downstream product API is updated with the downloaded file.`,
      confirmLabel: 'Reissue secret',
      tone: 'danger'
    }).subscribe((confirmed) => {
      if (!confirmed) {
        return;
      }

      this.facade.reissueSecret(subscription.id).subscribe({
        next: (credentials) => {
          this.snackBar.open('New subscription secret issued. Download it from the credential panel above.', 'Close', {
            duration: 4000
          });
        },
        error: (error: unknown) => {
          this.snackBar.open(this.facade.resolveError(error, 'Unable to download subscription credentials.'), 'Dismiss', {
            duration: 5000
          });
        }
      });
    });
  }

  protected reissueSecretFromDrawer() {
    const subscription = this.facade.editorState().subscription;
    if (!subscription) {
      return;
    }

    this.reissueSecret(subscription);
  }

  protected getStatusClass(status: string) {
    return `status-pill--${this.facade.getStatusOption(status)?.tone ?? 'neutral'}`;
  }

  protected getSupportCoverageStatusClass(value: string) {
    switch (value) {
      case 'AMC Active':
      case 'Included Support':
        return 'status-pill--success';
      case 'AMC Expired':
        return 'status-pill--danger';
      case 'Incident Support':
        return 'status-pill--info';
      default:
        return 'status-pill--neutral';
    }
  }

  protected closeDrawer() {
    this.facade.closeDrawer();
  }

  protected clearIssuedSecret() {
    this.facade.clearIssuedSecret();
  }

  protected downloadIssuedSecret() {
    const issuedSecret = this.facade.issuedSecret();
    if (!issuedSecret) {
      return;
    }

    this.downloadCredentialFile(
      {
        id: issuedSecret.subscriptionId,
        subscriptionPublicId: '',
        tenantId: 0,
        tenantName: 'tenant',
        productId: 0,
        productCode: 'product',
        productName: 'product',
        planId: 0,
        planCode: 'plan',
        planName: 'plan',
        commercialModel: 'RecurringSubscription',
        supportCoverageMode: 'Included',
        supportCoverageStatus: 'Included Support',
        instanceKey: `subscription-${issuedSecret.subscriptionId}`,
        subscriptionKey: issuedSecret.subscriptionKey,
        status: 'Issued',
        agreedAmount: 0,
        currency: '',
        setupCostAmount: null,
        amcAmount: null,
        amcBillingCycle: null,
        amcBillingCycleInMonths: null,
        amcStartDate: null,
        amcValidUntil: null,
        firstAmcCycleIncluded: false,
        amcSoftWarningDays: null,
        amcFinalWarningDays: null,
        serverHostingMode: null,
        serverCostAmount: null,
        serverCostBillingCycle: null,
        serverCostBillingCycleInMonths: null,
        serverCostNextDueDate: null,
        blockApplication: true,
        softWarningDays: 7,
        finalWarningDays: 3,
        startDate: '',
        currentPeriodStart: null,
        currentPeriodEnd: null,
        trialStart: null,
        trialEnd: null,
        graceUntil: null,
        hasPlanChargeRecorded: false,
        hasSetupChargeRecorded: false,
        hasAmcPaymentRecorded: false,
        hasServerCostPaymentRecorded: false,
        isPlanChargeDue: false,
        isSetupChargeDue: false,
        isAmcChargeDue: false,
        isServerCostDue: false,
        hasAnyDueCharge: false,
        isActive: true,
        hasConfiguration: false,
        remarks: null
      },
      issuedSecret
    );

    this.snackBar.open('Issued subscription credentials downloaded.', 'Close', { duration: 3000 });
  }

  protected getColumnText(subscription: Subscription, columnKey: SubscriptionColumnKey) {
    switch (columnKey) {
      case 'tenantName':
        return subscription.tenantName;
      case 'productName':
        return subscription.productName;
      case 'planName':
        return subscription.planName;
      case 'commercialModel':
        return subscription.commercialModel === 'OneTime' ? 'One-time' : 'Recurring subscription';
      case 'supportCoverageMode':
        return subscription.supportCoverageMode;
      case 'supportCoverageStatus':
        return subscription.supportCoverageStatus;
      case 'instanceKey':
        return subscription.instanceKey;
      case 'subscriptionKey':
        return subscription.subscriptionKey;
      case 'status':
        return subscription.status;
      case 'agreedAmount':
        return `${this.amountFormatter.format(subscription.agreedAmount)} ${subscription.currency}`;
      case 'currency':
        return subscription.currency;
      case 'blockApplication':
        return subscription.blockApplication ? 'Yes' : 'No';
      case 'amcValidUntil':
        return subscription.amcValidUntil ?? 'Not set';
      case 'serverCostNextDueDate':
        return subscription.serverCostNextDueDate ?? 'Not set';
      case 'startDate':
        return subscription.startDate;
      case 'currentPeriodEnd':
        return subscription.currentPeriodEnd ?? 'Not set';
      case 'trialEnd':
        return subscription.trialEnd ?? 'Not set';
      case 'graceUntil':
        return subscription.graceUntil ?? 'Not set';
      case 'hasConfiguration':
        return subscription.hasConfiguration ? 'Configured' : 'Pending';
      case 'remarks':
        return subscription.remarks?.trim() || 'None';
      default:
        return '';
    }
  }

  protected isPillColumn(columnKey: SubscriptionColumnKey) {
    return columnKey === 'status' || columnKey === 'supportCoverageStatus';
  }

  private initializePage() {
    this.screenPreferenceApi.getPreference(SUBSCRIPTIONS_SCREEN_KEY).subscribe({
      next: (response) => {
        const preference = response.success && response.data
          ? this.toScreenPreference(response.data)
          : cloneScreenPreference(createDefaultSubscriptionGridPreference());
        this.applyPreference(preference);
        this.initializeFacade();
      },
      error: () => {
        this.applyPreference(cloneScreenPreference(createDefaultSubscriptionGridPreference()));
        this.initializeFacade();
      }
    });
  }

  private initializeFacade() {
    this.facade.initialize().subscribe({
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to load subscriptions.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  private applyPreference(preference: SubscriptionGridPreference, reload = false) {
    this.screenPreference.set(preference);
    this.pageSizeControl.setValue(preference.pageSize, { emitEvent: false });
    this.sortControl.setValue(preference.defaultSortBy, { emitEvent: false });
    this.facade.setPageSize(preference.pageSize);
    this.sortDirection.set('asc');
    this.facade.setSort(preference.defaultSortBy === 'recent' ? undefined : preference.defaultSortBy, this.sortDirection());

    if (reload) {
      this.reloadSubscriptions();
    }
  }

  private applyColumnCollection(columns: ScreenColumnPreference<SubscriptionColumnKey>[]) {
    this.screenPreference.update((preference) => ({
      ...preference,
      columns: columns.map((column, index) => ({
        ...column,
        displayOrder: (index + 1) * 10
      }))
    }));
  }

  private updateColumnWidth(columnKey: SubscriptionColumnKey, width: number) {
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
        SUBSCRIPTIONS_SCREEN_KEY,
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

  private toScreenPreference(preference: UIScreenPreference): SubscriptionGridPreference {
    return mapApiScreenPreference(preference, createDefaultSubscriptionGridPreference(), SUBSCRIPTION_SORT_OPTIONS);
  }

  private getColumnExportValue(subscription: Subscription, columnKey: SubscriptionColumnKey) {
    switch (columnKey) {
      case 'agreedAmount':
        return subscription.agreedAmount;
      case 'hasConfiguration':
        return subscription.hasConfiguration;
      default:
        return this.getColumnText(subscription, columnKey);
    }
  }

  private reloadSubscriptions(showErrorToast = false) {
    this.facade.loadSubscriptions().subscribe({
      error: (error: unknown) => {
        if (showErrorToast) {
          this.snackBar.open(this.facade.resolveError(error, 'Unable to refresh subscriptions.'), 'Dismiss', {
            duration: 5000
          });
        }
      }
    });
  }

  private downloadCredentialFile(subscription: Subscription, credentials: IssueSubscriptionSecretResponse) {
    const fileName = this.normalizeFileName(
      `${subscription.tenantName}-${subscription.productName}-${subscription.instanceKey}-subscription-credentials.json`
    );
    const payload = {
      subscriptionId: credentials.subscriptionId,
      subscriptionKey: credentials.subscriptionKey,
      subscriptionSecret: credentials.subscriptionSecret,
      tenantName: subscription.tenantName,
      productName: subscription.productName,
      planName: subscription.planName,
      instanceKey: subscription.instanceKey,
      generatedAtUtc: new Date().toISOString()
    };

    this.downloadJsonFile(fileName, payload);
  }

  private downloadJsonFile(fileName: string, payload: unknown) {
    if (typeof window === 'undefined') {
      return;
    }

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => window.URL.revokeObjectURL(url), 0);
  }

  private normalizeFileName(value: string) {
    return value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/-+/g, '-');
  }

  private getSuggestedTrialStart(subscription: Subscription) {
    const today = this.getToday();
    const subscriptionStartDate = parseDateOnly(subscription.startDate);
    if (!subscriptionStartDate) {
      return today;
    }

    return subscriptionStartDate.getTime() > today.getTime() ? subscriptionStartDate : today;
  }

  private addDays(value: Date, days: number) {
    const date = new Date(value.getFullYear(), value.getMonth(), value.getDate());
    date.setDate(date.getDate() + days);
    return date;
  }

  private getToday() {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), today.getDate());
  }

  private resizeState: {
    columnKey: SubscriptionColumnKey;
    startX: number;
    startWidth: number;
  } | null = null;
}
