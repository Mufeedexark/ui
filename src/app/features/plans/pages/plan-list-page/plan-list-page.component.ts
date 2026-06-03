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
import { ConfirmationDialogService } from '../../../../core/services/confirmation-dialog.service';
import { GridExportService } from '../../../../core/services/grid-export.service';
import { UIScreenPreferenceApiService } from '../../../../core/services/ui-screen-preference-api.service';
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
import {
  PLAN_SORT_OPTIONS,
  PLANS_SCREEN_KEY,
  Plan,
  PlanColumnKey,
  PlanFormValue,
  PlanGridPreference,
  PlanSortOption,
  createDefaultPlanGridPreference
} from '../../data-access/plan.models';
import { PlansFacade } from '../../data-access/plans.facade';
import { PlanFormDrawerComponent } from '../../ui/plan-form-drawer.component';

@Component({
  selector: 'app-plan-list-page',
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
    PlanFormDrawerComponent
  ],
  providers: [PlansFacade],
  templateUrl: './plan-list-page.component.html',
  styleUrl: './plan-list-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlanListPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly snackBar = inject(MatSnackBar);
  private readonly sessionService = inject(SessionService);
  private readonly confirmationDialog = inject(ConfirmationDialogService);
  private readonly gridExportService = inject(GridExportService);
  private readonly screenPreferenceApi = inject(UIScreenPreferenceApiService);
  private readonly amountFormatter = new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  protected readonly facade = inject(PlansFacade);
  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly sortControl = new FormControl<'recent' | 'planname' | 'plancode'>('recent', {
    nonNullable: true
  });
  protected readonly pageSizeControl = new FormControl(10, { nonNullable: true });
  protected readonly sortOptions = PLAN_SORT_OPTIONS;
  protected readonly sortSelectOptions = mapSortOptionsToSearchableSelectOptions(this.sortOptions);
  protected readonly pageSizeOptions = createPageSizeOptions([10, 20, 50, 100, 0]);
  protected readonly defaultScreenPreference = createDefaultPlanGridPreference();
  protected readonly sortDirection = signal<GridSortDirection>('asc');
  protected readonly canManagePlans = this.sessionService.hasPermission(
    APP_PERMISSIONS.plans.create,
    APP_PERMISSIONS.plans.edit,
    APP_PERMISSIONS.plans.manageCountryPricing
  );
  protected readonly canPersonalizeView = this.sessionService.isAuthenticated();
  protected readonly isPreferenceDialogOpen = signal(false);
  protected readonly isPreferenceSaving = signal(false);
  protected readonly resizingColumnKey = signal<PlanColumnKey | null>(null);
  protected readonly screenPreference = signal<PlanGridPreference>(createDefaultPlanGridPreference());
  protected readonly hasResults = computed(() => this.facade.plans().length > 0);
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
    const actionColumn = 'max-content';
    return `${dataColumns} ${actionColumn}`;
  });
  protected readonly pageRangeLabel = computed(() => {
    return getPageRangeLabel(
      this.facade.totalCount(),
      this.facade.pageNumber(),
      this.facade.pageSize(),
      '0 plans',
      'All {count} plans'
    );
  });
  protected readonly pricingCount = computed(() =>
    this.facade.plans().reduce((count, plan) => count + plan.countryPrices.length, 0)
  );

  constructor() {
    this.initializePage();

    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.facade.setSearchTerm(value);
        this.reloadPlans();
      });

    this.sortControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.sortDirection.set('asc');
      this.facade.setSort(value === 'recent' ? undefined : value, this.sortDirection());
      this.reloadPlans();
    });

    this.pageSizeControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.facade.setPageSize(value);
      this.reloadPlans();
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

  protected trackByPlan = (_index: number, plan: Plan) => plan.id;
  protected trackByColumn = (_index: number, column: { columnKey: PlanColumnKey }) => column.columnKey;

  protected refresh() {
    this.reloadPlans(true);
  }

  protected togglePreferenceDialog() {
    this.isPreferenceDialogOpen.update((value) => !value);
  }

  protected closePreferenceDialog() {
    this.isPreferenceDialogOpen.set(false);
  }

  protected reorderVisibleColumns(event: CdkDragDrop<ScreenColumnPreference<PlanColumnKey>[]>) {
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
    columnKey: PlanColumnKey,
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

  protected sortByColumn(column: ScreenColumnPreference<PlanColumnKey>, event: MouseEvent) {
    event.stopPropagation();
    const sortKey = getColumnSortKey<PlanSortOption>(column);

    if (!sortKey) {
      return;
    }

    const nextDirection = getNextGridSortDirection(this.sortControl.value, sortKey, this.sortDirection());
    this.sortDirection.set(nextDirection);
    this.sortControl.setValue(sortKey, { emitEvent: false });
    this.facade.setSort(sortKey === 'recent' ? undefined : sortKey, nextDirection);
    this.reloadPlans();
  }

  protected isSortedColumn(column: ScreenColumnPreference<PlanColumnKey>) {
    return isGridColumnSorted(column, this.sortControl.value);
  }

  protected savePreferences(
    value: ScreenGridPreferenceFormValue<PlanColumnKey, 'recent' | 'planname' | 'plancode'>
  ) {
    this.isPreferenceSaving.set(true);
    this.screenPreferenceApi
      .updatePreference(PLANS_SCREEN_KEY, toUpdateScreenPreferenceRequest(value))
      .pipe(finalize(() => this.isPreferenceSaving.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to save plan view settings.');
          }

          this.applyPreference(this.toScreenPreference(response.data), true);
          this.isPreferenceDialogOpen.set(false);
          this.snackBar.open('Plan grid updated.', 'Close', { duration: 3000 });
        },
        error: (error: unknown) => {
          this.snackBar.open(this.facade.resolveError(error, 'Unable to save plan view settings.'), 'Dismiss', {
            duration: 5000
          });
        }
      });
  }

  protected exportPlans() {
    const count = this.gridExportService.exportCsv({
      fileName: 'plans',
      rows: this.facade.plans(),
      columns: this.exportColumns().map((column) => ({
        header: column.label,
        value: (plan: Plan) => this.getColumnExportValue(plan, column.columnKey)
      }))
    });

    this.snackBar.open(count ? `Exported ${count} plan row(s).` : 'No plan rows available to export.', 'Close', {
      duration: 3000
    });
  }

  protected openCreate() {
    if (!this.canManagePlans) {
      return;
    }

    this.facade.openCreateDrawer();
  }

  protected openEdit(plan: Plan) {
    if (!this.canManagePlans) {
      return;
    }

    this.facade.openEditDrawer(plan);
  }

  protected previousPage() {
    if (this.facade.pageNumber() <= 1 || this.facade.isLoading()) {
      return;
    }

    this.facade.setPage(this.facade.pageNumber() - 1);
    this.reloadPlans();
  }

  protected nextPage() {
    if (this.facade.pageNumber() >= this.facade.totalPages() || this.facade.isLoading()) {
      return;
    }

    this.facade.setPage(this.facade.pageNumber() + 1);
    this.reloadPlans();
  }

  protected savePlan(value: PlanFormValue) {
    if (!this.canManagePlans) {
      return;
    }

    const currentPlan = this.facade.drawerState().plan;
    const requiresDeactivationConfirmation =
      this.facade.drawerState().mode === 'edit' &&
      !!currentPlan &&
      currentPlan.isActive &&
      !value.isActive;

    if (requiresDeactivationConfirmation) {
      this.confirmationDialog.confirm({
        title: 'Deactivate plan?',
        message: `Deactivating ${currentPlan.planName} will block validation for linked subscriptions that still rely on this plan. Continue?`,
        confirmLabel: 'Deactivate plan',
        tone: 'danger'
      }).subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }

        this.submitPlanSave(value, true);
      });
      return;
    }

    this.submitPlanSave(value);
  }

  protected toggleActive(plan: Plan) {
    if (!this.canManagePlans) {
      return;
    }

    if (plan.isActive) {
      this.confirmationDialog.confirm({
        title: 'Deactivate plan?',
        message: `Deactivating ${plan.planName} will block validation for linked subscriptions that still rely on this plan. Continue?`,
        confirmLabel: 'Deactivate plan',
        tone: 'danger'
      }).subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }

        this.submitPlanToggle(plan, true);
      });
      return;
    }

    this.submitPlanToggle(plan);
  }

  private submitPlanSave(value: PlanFormValue, confirmLinkedSubscriptionImpact = false) {
    this.facade.savePlan(value, confirmLinkedSubscriptionImpact).subscribe({
      next: (plan) => {
        this.snackBar.open(
          `${plan.planName} has been ${this.facade.drawerState().mode === 'create' ? 'created' : 'updated'}.`,
          'Close',
          { duration: 3500 }
        );
        this.reloadPlans();
      },
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to save plan.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  private submitPlanToggle(plan: Plan, confirmLinkedSubscriptionImpact = false) {
    this.facade.toggleActive(plan, confirmLinkedSubscriptionImpact).subscribe({
      next: (updated) => {
        this.snackBar.open(
          `${updated.planName} is now ${updated.isActive ? 'active' : 'inactive'}.`,
          'Close',
          { duration: 3000 }
        );
        this.reloadPlans();
      },
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to update plan status.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  protected getColumnText(plan: Plan, columnKey: PlanColumnKey) {
    switch (columnKey) {
      case 'planName':
        return plan.planName;
      case 'planCode':
        return plan.planCode;
      case 'productName':
        return plan.productName;
      case 'billingCycle':
        return plan.billingCycle === 'OneTime' ? 'One-time' : plan.billingCycle;
      case 'billingCycleInMonths':
        return plan.billingCycleInMonths ? `${plan.billingCycleInMonths} months` : 'Standard cadence';
      case 'defaultPrice':
        return `${this.amountFormatter.format(plan.defaultPrice)} ${plan.defaultCurrency}`;
      case 'defaultCurrency':
        return plan.defaultCurrency;
      case 'gracePeriodDays':
        return `${plan.gracePeriodDays} day(s)`;
      case 'countryPriceCount':
        return `${plan.countryPrices.length} row(s)`;
      case 'isActive':
        return plan.isActive ? 'Active' : 'Inactive';
      default:
        return '';
    }
  }

  protected isStatusColumn(columnKey: PlanColumnKey) {
    return columnKey === 'isActive';
  }

  protected isBooleanColumn(columnKey: PlanColumnKey) {
    return false;
  }

  protected closeDrawer() {
    this.facade.closeDrawer();
  }

  private initializePage() {
    this.screenPreferenceApi.getPreference(PLANS_SCREEN_KEY).subscribe({
      next: (response) => {
        const preference = response.success && response.data
          ? this.toScreenPreference(response.data)
          : cloneScreenPreference(createDefaultPlanGridPreference());
        this.applyPreference(preference);
        this.initializeFacade();
      },
      error: () => {
        this.applyPreference(cloneScreenPreference(createDefaultPlanGridPreference()));
        this.initializeFacade();
      }
    });
  }

  private initializeFacade() {
    this.facade.initialize().subscribe({
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to load plans.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  private applyPreference(preference: PlanGridPreference, reload = false) {
    this.screenPreference.set(preference);
    this.pageSizeControl.setValue(preference.pageSize, { emitEvent: false });
    this.sortControl.setValue(preference.defaultSortBy, { emitEvent: false });
    this.facade.setPageSize(preference.pageSize);
    this.sortDirection.set('asc');
    this.facade.setSort(preference.defaultSortBy === 'recent' ? undefined : preference.defaultSortBy, this.sortDirection());

    if (reload) {
      this.reloadPlans();
    }
  }

  private toScreenPreference(preference: Parameters<typeof mapApiScreenPreference>[0]) {
    return mapApiScreenPreference(preference, createDefaultPlanGridPreference(), PLAN_SORT_OPTIONS);
  }

  private applyColumnCollection(columns: ScreenColumnPreference<PlanColumnKey>[]) {
    this.screenPreference.update((preference) => ({
      ...preference,
      columns: columns.map((column, index) => ({
        ...column,
        displayOrder: (index + 1) * 10
      }))
    }));
  }

  private updateColumnWidth(columnKey: PlanColumnKey, width: number) {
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
        PLANS_SCREEN_KEY,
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

  private getColumnExportValue(plan: Plan, columnKey: PlanColumnKey) {
    switch (columnKey) {
      case 'defaultPrice':
        return plan.defaultPrice;
      case 'countryPriceCount':
        return plan.countryPrices.length;
      case 'isActive':
        return plan.isActive;
      default:
        return this.getColumnText(plan, columnKey);
    }
  }

  private reloadPlans(showErrorToast = false) {
    this.facade.loadPlans().subscribe({
      error: (error: unknown) => {
        if (showErrorToast) {
          this.snackBar.open(this.facade.resolveError(error, 'Unable to refresh plans.'), 'Dismiss', {
            duration: 5000
          });
        }
      }
    });
  }

  private resizeState: {
    columnKey: PlanColumnKey;
    startX: number;
    startWidth: number;
  } | null = null;
}
