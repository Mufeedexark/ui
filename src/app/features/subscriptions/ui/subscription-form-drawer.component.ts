import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatNativeDateModule } from '@angular/material/core';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { PlanLookupItem } from '../../../core/services/plan-catalog.service';
import { ProductLookupItem } from '../../../core/services/product-catalog.service';
import { TenantLookupItem } from '../../../core/services/tenant-directory.service';
import {
  SearchableSelectComponent,
  SearchableSelectOption
} from '../../../shared/ui/searchable-select/searchable-select.component';
import {
  BILLING_CYCLE_OPTIONS,
  BillingCycleCode,
  SERVER_HOSTING_MODE_OPTIONS,
  ServerHostingModeCode,
  Subscription,
  SubscriptionFormValue,
  SUPPORT_COVERAGE_OPTIONS,
  SupportCoverageModeCode,
  calculateBillingCycleEndDate,
  parseDateOnly,
  toSubscriptionFormValue
} from '../data-access/subscription.models';

interface SelectedPlanPrice {
  amount: number;
  currency: string;
  source: string;
}

@Component({
  selector: 'app-subscription-form-drawer',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatDatepickerModule,
    MatDividerModule,
    MatFormFieldModule,
    MatInputModule,
    MatNativeDateModule,
    MatSlideToggleModule,
    SearchableSelectComponent
  ],
  templateUrl: './subscription-form-drawer.component.html',
  styleUrl: './subscription-form-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubscriptionFormDrawerComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly opened = input(false);
  readonly mode = input<'create' | 'edit'>('create');
  readonly subscription = input<Subscription | null>(null);
  readonly tenants = input<TenantLookupItem[]>([]);
  readonly products = input<ProductLookupItem[]>([]);
  readonly plans = input<PlanLookupItem[]>([]);
  readonly submitting = input(false);
  readonly storedSecret = input<string | null>(null);
  readonly secretLoading = input(false);
  readonly canManageSecret = input(false);

  readonly save = output<SubscriptionFormValue>();
  readonly cancel = output<void>();
  readonly reissueSecretRequested = output<void>();

  protected readonly form = this.formBuilder.group({
    supportCoverageMode: this.formBuilder.nonNullable.control<SupportCoverageModeCode>(1, Validators.required),
    tenantId: this.formBuilder.nonNullable.control(0, [Validators.required, Validators.min(1)]),
    productId: this.formBuilder.nonNullable.control(0, [Validators.required, Validators.min(1)]),
    planId: this.formBuilder.nonNullable.control(0, [Validators.required, Validators.min(1)]),
    instanceKey: this.formBuilder.nonNullable.control('', [Validators.required, Validators.maxLength(150)]),
    agreedAmount: this.formBuilder.control<number | null>(null, [Validators.required, Validators.min(0)]),
    currency: this.formBuilder.nonNullable.control('AED', [Validators.required, Validators.maxLength(3)]),
    setupCostAmount: this.formBuilder.control<number | null>(null, [Validators.min(0)]),
    amcAmount: this.formBuilder.control<number | null>(null),
    amcBillingCycle: this.formBuilder.control<BillingCycleCode | null>(null),
    amcBillingCycleInMonths: this.formBuilder.control<number | null>(null),
    amcStartDate: this.formBuilder.control<Date | null>(null),
    amcValidUntil: this.formBuilder.control<Date | null>(null),
    firstAmcCycleIncluded: this.formBuilder.nonNullable.control(false),
    amcSoftWarningDays: this.formBuilder.control<number | null>(30),
    amcFinalWarningDays: this.formBuilder.control<number | null>(7),
    serverHostingMode: this.formBuilder.control<ServerHostingModeCode | null>(1),
    serverBillingEnabled: this.formBuilder.nonNullable.control(false),
    serverCostAmount: this.formBuilder.control<number | null>(null),
    serverCostBillingCycle: this.formBuilder.control<BillingCycleCode | null>(null),
    serverCostBillingCycleInMonths: this.formBuilder.control<number | null>(null),
    serverCostNextDueDate: this.formBuilder.control<Date | null>(null),
    blockApplication: this.formBuilder.nonNullable.control(true),
    softWarningDays: this.formBuilder.nonNullable.control(7, [Validators.required, Validators.min(0)]),
    finalWarningDays: this.formBuilder.nonNullable.control(3, [Validators.required, Validators.min(0)]),
    startDate: this.formBuilder.control<Date | null>(null, Validators.required),
    enableTrial: this.formBuilder.nonNullable.control(false),
    trialStart: this.formBuilder.control<Date | null>(null),
    trialEnd: this.formBuilder.control<Date | null>(null),
    remarks: this.formBuilder.nonNullable.control('', [Validators.maxLength(1000)])
  });

  protected readonly selectedTenantId = signal(0);
  protected readonly selectedProductId = signal(0);
  protected readonly selectedPlanId = signal(0);
  protected readonly selectedSupportCoverageMode = signal<SupportCoverageModeCode>(1);
  protected readonly selectedAmcBillingCycle = signal<BillingCycleCode | null>(2);
  protected readonly firstAmcCycleIncluded = signal(false);
  protected readonly serverBillingEnabled = signal(false);
  protected readonly selectedServerCostBillingCycle = signal<BillingCycleCode | null>(null);
  protected readonly trialEnabled = signal(false);

  protected readonly headerTitle = computed(() =>
    this.mode() === 'edit' ? 'Update subscription agreement' : 'Create a tenant subscription'
  );
  protected readonly headerDescription = computed(() =>
    this.mode() === 'edit'
      ? 'Adjust support coverage, setup charges, AMC terms, server cost, and blocking behavior for this subscription.'
      : 'Select the tenant, product, plan, and instance key. The selected plan decides whether the agreement is recurring or one-time.'
  );
  protected readonly submitLabel = computed(() => {
    if (this.submitting()) {
      return this.mode() === 'edit' ? 'Saving...' : 'Creating...';
    }

    return this.mode() === 'edit' ? 'Save changes' : 'Create subscription';
  });
  protected readonly amcValidUntilHint = computed(() =>
    this.firstAmcCycleIncluded()
      ? 'Calculated automatically from AMC start date and cycle.'
      : 'Updated automatically after AMC payment is recorded.'
  );
  protected readonly selectedTenant = computed(
    () => this.tenants().find((tenant) => tenant.id === this.selectedTenantId()) ?? null
  );
  protected readonly availablePlans = computed(() =>
    this.plans().filter((plan) => plan.productId === this.selectedProductId())
  );
  protected readonly selectedPlan = computed(() =>
    this.availablePlans().find((plan) => plan.id === this.selectedPlanId()) ?? null
  );
  protected readonly selectedPlanIsOneTime = computed<boolean | null>(() => {
    const plan = this.selectedPlan();
    if (!plan) {
      return null;
    }

    return plan.billingCycle === 'OneTime';
  });
  protected readonly selectedPlanCommercialLabel = computed(() => {
    const isOneTime = this.selectedPlanIsOneTime();
    if (isOneTime === true) {
      return 'One-time';
    }

    if (isOneTime === false) {
      return 'Recurring subscription';
    }

    return 'Select a plan';
  });
  protected readonly hasSelectedProduct = computed(() => this.selectedProductId() > 0);
  protected readonly hasSelectedPlan = computed(() => this.selectedPlanId() > 0);
  protected readonly isRecurringPlan = computed(() => this.selectedPlanIsOneTime() === false);
  protected readonly isAmcSupportMode = computed(() => this.selectedSupportCoverageMode() === 2);
  protected readonly showFirstAmcIncludedToggle = computed(
    () => this.isAmcSupportMode() && this.selectedPlanIsOneTime() === true
  );
  protected readonly showCustomAmcMonths = computed(
    () => this.isAmcSupportMode() && this.selectedAmcBillingCycle() === 3
  );
  protected readonly showCustomServerCostMonths = computed(
    () => this.selectedServerCostBillingCycle() === 3
  );
  protected readonly tenantSelectOptions = computed<SearchableSelectOption[]>(() =>
    this.tenants().map((tenant) => ({
      value: tenant.id,
      label: tenant.tenantName,
      hint: tenant.countryName ? `Pricing country: ${tenant.countryName}` : undefined,
      searchText: `${tenant.legalName} ${tenant.email} ${tenant.phone}`
    }))
  );
  protected readonly productSelectOptions = computed<SearchableSelectOption[]>(() =>
    this.products().map((product) => ({
      value: product.id,
      label: `${product.productName} (${product.productCode})`,
      searchText: product.productCode
    }))
  );
  protected readonly planSelectOptions = computed<SearchableSelectOption[]>(() =>
    this.availablePlans().map((plan) => ({
      value: plan.id,
      label: `${plan.planName} (${plan.planCode})`,
      hint: `${plan.billingCycle === 'OneTime' ? 'One-time' : 'Recurring'} | ${plan.defaultPrice} ${plan.defaultCurrency}`,
      searchText: `${plan.planCode} ${plan.billingCycle}`
    }))
  );
  protected readonly supportCoverageOptions = computed<SearchableSelectOption[]>(() => {
    const isOneTime = this.selectedPlanIsOneTime();

    if (isOneTime === false) {
      return SUPPORT_COVERAGE_OPTIONS
        .filter((option) => option.value === 1)
        .map((option) => ({
          value: option.value,
          label: option.label,
          hint: option.hint,
          searchText: option.searchText
        }));
    }

    if (isOneTime === true) {
      return SUPPORT_COVERAGE_OPTIONS
        .filter((option) => option.value === 2 || option.value === 3)
        .map((option) => ({
          value: option.value,
          label: option.label,
          hint: option.hint,
          searchText: option.searchText
        }));
    }

    return [];
  });
  protected readonly billingCycleOptions = computed<SearchableSelectOption[]>(() =>
    BILLING_CYCLE_OPTIONS.map((option) => ({
      value: option.value,
      label: option.label,
      hint: option.hint,
      searchText: option.searchText
    }))
  );
  protected readonly serverHostingModeOptions = computed<SearchableSelectOption[]>(() =>
    SERVER_HOSTING_MODE_OPTIONS.map((option) => ({
      value: option.value,
      label: option.label,
      searchText: option.searchText
    }))
  );
  protected readonly selectedPlanPrice = computed<SelectedPlanPrice | null>(() => {
    const plan = this.selectedPlan();
    if (!plan) {
      return null;
    }

    const tenant = this.selectedTenant();
    const countryPrice = tenant
      ? (plan.countryPrices ?? []).find((price) => price.countryId === tenant.countryId && price.isActive)
      : null;

    return {
      amount: countryPrice?.price ?? plan.defaultPrice,
      currency: countryPrice?.currency || plan.defaultCurrency,
      source: countryPrice ? `${tenant?.countryName ?? 'Tenant country'} price` : 'Default plan price'
    };
  });
  protected readonly showSecretSection = computed(() =>
    this.mode() === 'edit' && this.canManageSecret() && !!this.subscription()
  );
  protected readonly secretEmptyMessage = computed(() =>
    this.secretLoading()
      ? 'Loading the current subscription secret...'
      : 'No stored secret is available for this subscription yet. Reissue a new secret to generate and save one.'
  );
  constructor() {
    effect(() => {
      if (!this.opened()) {
        return;
      }

      const mode = this.mode();
      const subscription = this.subscription();

      untracked(() => {
        const value = toSubscriptionFormValue(mode === 'edit' ? subscription : null);
        this.form.reset(value, { emitEvent: false });
        this.selectedTenantId.set(value.tenantId);
        this.selectedProductId.set(value.productId);
        this.selectedPlanId.set(value.planId);
        this.selectedSupportCoverageMode.set(value.supportCoverageMode);
        this.selectedAmcBillingCycle.set(value.amcBillingCycle);
        this.firstAmcCycleIncluded.set(value.firstAmcCycleIncluded);
        this.serverBillingEnabled.set(this.hasServerBillingDetails(value));
        this.selectedServerCostBillingCycle.set(value.serverCostBillingCycle);
        this.trialEnabled.set(value.enableTrial);

        const supportMode = this.resolveSupportCoverageMode(
          this.selectedPlanIsOneTime(),
          value.supportCoverageMode
        );
        this.form.controls.supportCoverageMode.setValue(supportMode, { emitEvent: false });
        this.selectedSupportCoverageMode.set(supportMode);
        if (supportMode === 2 && !this.form.controls.amcBillingCycle.getRawValue()) {
          this.form.controls.amcBillingCycle.setValue(2, { emitEvent: false });
          this.selectedAmcBillingCycle.set(2);
        }
        this.form.controls.firstAmcCycleIncluded.setValue(value.firstAmcCycleIncluded, { emitEvent: false });
        this.form.controls.serverBillingEnabled.setValue(this.hasServerBillingDetails(value), { emitEvent: false });
        this.syncAmcValidUntil();
        this.syncSelectionControls(value.tenantId, value.productId, value.planId);
        this.refreshConditionalValidators();
        this.clearRelationshipErrors();
        this.form.markAsPristine();
        this.form.markAsUntouched();
      });
    });

    this.form.controls.tenantId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((tenantId) => {
        this.selectedTenantId.set(tenantId);
        this.selectedProductId.set(0);
        this.selectedPlanId.set(0);
        this.form.controls.productId.setValue(0, { emitEvent: false });
        this.form.controls.planId.setValue(0, { emitEvent: false });
        this.form.controls.supportCoverageMode.setValue(1, { emitEvent: false });
        this.selectedSupportCoverageMode.set(1);
        this.clearSelectedPlanPricing();
        this.syncSelectionControls(tenantId, 0, 0);
      });

    this.form.controls.productId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((productId) => {
        this.selectedProductId.set(productId);
        let planId = this.form.controls.planId.getRawValue();
        if (!this.plans().some((plan) => plan.productId === productId && plan.id === planId)) {
          planId = 0;
          this.form.controls.planId.setValue(0, { emitEvent: false });
        }

        this.selectedPlanId.set(planId);
        this.syncSelectionControls(this.selectedTenantId(), productId, planId);
        this.applySelectedPlanPricing();
      });

    this.form.controls.planId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((planId) => {
        this.selectedPlanId.set(planId);
        const supportMode = this.resolveSupportCoverageMode(
          this.selectedPlanIsOneTime(),
          this.form.controls.supportCoverageMode.getRawValue()
        );
        this.form.controls.supportCoverageMode.setValue(supportMode, { emitEvent: false });
        this.selectedSupportCoverageMode.set(supportMode);

        if (this.selectedPlanIsOneTime() !== false) {
          this.form.controls.blockApplication.setValue(false, { emitEvent: false });
        }

        this.applySelectedPlanPricing();
        this.syncSelectionControls(this.selectedTenantId(), this.selectedProductId(), planId);
        this.refreshConditionalValidators();
      });

    this.form.controls.supportCoverageMode.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((supportCoverageMode) => {
        this.selectedSupportCoverageMode.set(supportCoverageMode);

        if (supportCoverageMode !== 2) {
          this.form.patchValue(
            {
              amcAmount: null,
              amcBillingCycle: null,
              amcBillingCycleInMonths: null,
              amcStartDate: null,
              amcValidUntil: null,
              firstAmcCycleIncluded: false,
              amcSoftWarningDays: 30,
              amcFinalWarningDays: 7
            },
            { emitEvent: false }
          );
          this.selectedAmcBillingCycle.set(null);
          this.firstAmcCycleIncluded.set(false);
        } else {
          const amcBillingCycle = this.form.controls.amcBillingCycle.getRawValue() ?? 2;
          this.form.controls.amcBillingCycle.setValue(amcBillingCycle, { emitEvent: false });
          this.selectedAmcBillingCycle.set(amcBillingCycle);
          if (this.form.controls.amcSoftWarningDays.getRawValue() === null) {
            this.form.controls.amcSoftWarningDays.setValue(30, { emitEvent: false });
          }
          if (this.form.controls.amcFinalWarningDays.getRawValue() === null) {
            this.form.controls.amcFinalWarningDays.setValue(7, { emitEvent: false });
          }
        }

        this.syncAmcValidUntil();
        this.refreshConditionalValidators();
      });

    this.form.controls.amcBillingCycle.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((billingCycle) => {
        this.selectedAmcBillingCycle.set(billingCycle);
        if (billingCycle !== 3) {
          this.form.controls.amcBillingCycleInMonths.setValue(null, { emitEvent: false });
        }

        this.syncAmcValidUntil();
        this.refreshConditionalValidators();
      });

    this.form.controls.amcBillingCycleInMonths.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.syncAmcValidUntil();
        this.refreshConditionalValidators();
      });

    this.form.controls.amcStartDate.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.syncAmcValidUntil();
      });

    this.form.controls.firstAmcCycleIncluded.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((included) => {
        this.firstAmcCycleIncluded.set(included);
        if (included && !this.form.controls.amcStartDate.getRawValue()) {
          this.form.controls.amcStartDate.setValue(this.form.controls.startDate.getRawValue(), { emitEvent: false });
        }

        this.syncAmcValidUntil();
      });

    this.form.controls.amcSoftWarningDays.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.refreshConditionalValidators();
      });

    this.form.controls.amcFinalWarningDays.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.refreshConditionalValidators();
      });

    this.form.controls.serverBillingEnabled.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((enabled) => {
        this.serverBillingEnabled.set(enabled);
        if (!enabled) {
          this.form.patchValue(
            {
              serverCostAmount: null,
              serverCostBillingCycle: null,
              serverCostBillingCycleInMonths: null,
              serverCostNextDueDate: null
            },
            { emitEvent: false }
          );
          this.selectedServerCostBillingCycle.set(null);
        }

        this.refreshConditionalValidators();
      });

    this.form.controls.serverHostingMode.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.refreshConditionalValidators();
      });

    this.form.controls.serverCostAmount.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.refreshConditionalValidators();
      });

    this.form.controls.serverCostBillingCycle.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((billingCycle) => {
        this.selectedServerCostBillingCycle.set(billingCycle);
        if (billingCycle !== 3) {
          this.form.controls.serverCostBillingCycleInMonths.setValue(null, { emitEvent: false });
        }

        this.refreshConditionalValidators();
      });

    this.form.controls.serverCostBillingCycleInMonths.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.refreshConditionalValidators();
      });

    this.form.controls.serverCostNextDueDate.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.refreshConditionalValidators();
      });

    this.form.controls.enableTrial.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((enabled) => {
        this.trialEnabled.set(enabled);
        if (!enabled) {
          this.form.patchValue({ trialStart: null, trialEnd: null }, { emitEvent: false });
        }

        this.refreshConditionalValidators();
      });
  }

  protected submit() {
    this.clearRelationshipErrors();

    const value = this.form.getRawValue();
    const missingSelection = value.tenantId < 1 || value.productId < 1 || value.planId < 1;

    if (this.form.invalid || this.submitting() || missingSelection) {
      this.form.markAllAsTouched();
      return;
    }

    if (!this.validateDateRanges(value)) {
      return;
    }

      this.save.emit({
        supportCoverageMode: value.supportCoverageMode,
        tenantId: value.tenantId,
        productId: value.productId,
      planId: value.planId,
      instanceKey: value.instanceKey,
      agreedAmount: value.agreedAmount,
      currency: value.currency,
      setupCostAmount: value.setupCostAmount,
      amcAmount: value.amcAmount,
      amcBillingCycle: value.amcBillingCycle,
        amcBillingCycleInMonths: value.amcBillingCycleInMonths,
        amcStartDate: value.amcStartDate,
        amcValidUntil: value.amcValidUntil,
        firstAmcCycleIncluded: value.firstAmcCycleIncluded,
        amcSoftWarningDays: value.amcSoftWarningDays,
        amcFinalWarningDays: value.amcFinalWarningDays,
      serverHostingMode: value.serverHostingMode,
      serverCostAmount: value.serverCostAmount,
      serverCostBillingCycle: value.serverCostBillingCycle,
      serverCostBillingCycleInMonths: value.serverCostBillingCycleInMonths,
      serverCostNextDueDate: value.serverCostNextDueDate,
      blockApplication: value.blockApplication,
      softWarningDays: value.softWarningDays,
      finalWarningDays: value.finalWarningDays,
      startDate: value.startDate,
      enableTrial: value.enableTrial,
      trialStart: value.trialStart,
      trialEnd: value.trialEnd,
      remarks: value.remarks
    });
  }

  private validateDateRanges(value: ReturnType<typeof this.form.getRawValue>) {
    if (value.enableTrial && value.trialStart && value.trialEnd && this.isDateBefore(value.trialEnd, value.trialStart)) {
      this.form.controls.trialEnd.setErrors({ invalidRange: true });
      this.form.controls.trialEnd.markAsTouched();
      return false;
    }

    if (
      (!value.amcStartDate && value.amcValidUntil)
      || (value.firstAmcCycleIncluded && value.amcStartDate && !value.amcValidUntil)
    ) {
      this.form.controls.amcStartDate.setErrors({ pairRequired: true });
      this.form.controls.amcValidUntil.setErrors({ pairRequired: true });
      this.form.controls.amcStartDate.markAsTouched();
      this.form.controls.amcValidUntil.markAsTouched();
      return false;
    }

    if (value.amcStartDate && value.amcValidUntil && this.isDateBefore(value.amcValidUntil, value.amcStartDate)) {
      this.form.controls.amcValidUntil.setErrors({ invalidRange: true });
      this.form.controls.amcValidUntil.markAsTouched();
      return false;
    }

    if (
      this.selectedSupportCoverageMode() === 2
      && value.amcSoftWarningDays !== null
      && value.amcFinalWarningDays !== null
      && value.amcFinalWarningDays > value.amcSoftWarningDays
    ) {
      this.form.controls.amcFinalWarningDays.setErrors({ invalidRange: true });
      this.form.controls.amcFinalWarningDays.markAsTouched();
      return false;
    }

    if (value.finalWarningDays > value.softWarningDays) {
      this.form.controls.finalWarningDays.setErrors({ invalidRange: true });
      this.form.controls.finalWarningDays.markAsTouched();
      return false;
    }

    return true;
  }

  private refreshConditionalValidators() {
    const isAmc = this.selectedSupportCoverageMode() === 2;
    const customAmcCycle = isAmc && this.selectedAmcBillingCycle() === 3;
    const hasServerBilling = this.serverBillingEnabled();
    const customServerCostCycle = hasServerBilling && this.selectedServerCostBillingCycle() === 3;
    const trialEnabled = this.trialEnabled();

    this.setValidators(
      this.form.controls.amcAmount,
      isAmc ? [Validators.required, Validators.min(0.01)] : []
    );
    this.setValidators(
      this.form.controls.amcBillingCycle,
      isAmc ? [Validators.required] : []
    );
    this.setValidators(
      this.form.controls.amcBillingCycleInMonths,
      customAmcCycle ? [Validators.required, Validators.min(1)] : []
    );
    this.setValidators(
      this.form.controls.amcSoftWarningDays,
      isAmc ? [Validators.required, Validators.min(0)] : []
    );
    this.setValidators(
      this.form.controls.amcFinalWarningDays,
      isAmc ? [Validators.required, Validators.min(0)] : []
    );
    this.setValidators(
      this.form.controls.serverHostingMode,
      hasServerBilling ? [Validators.required] : []
    );
    this.setValidators(
      this.form.controls.serverCostAmount,
      hasServerBilling ? [Validators.required, Validators.min(0.01)] : []
    );
    this.setValidators(
      this.form.controls.serverCostBillingCycle,
      hasServerBilling ? [Validators.required] : []
    );
    this.setValidators(
      this.form.controls.serverCostBillingCycleInMonths,
      customServerCostCycle ? [Validators.required, Validators.min(1)] : []
    );
    this.setValidators(
      this.form.controls.serverCostNextDueDate,
      hasServerBilling ? [Validators.required] : []
    );
    this.setValidators(
      this.form.controls.trialStart,
      trialEnabled ? [Validators.required] : []
    );
    this.setValidators(
      this.form.controls.trialEnd,
      trialEnabled ? [Validators.required] : []
    );
  }

  private hasServerBillingDetails(value: Pick<ReturnType<typeof this.form.getRawValue>,
    'serverCostAmount' | 'serverCostBillingCycle' | 'serverCostBillingCycleInMonths' | 'serverCostNextDueDate'>) {
    return !!(
      value.serverCostAmount
      || value.serverCostBillingCycle
      || value.serverCostBillingCycleInMonths
      || value.serverCostNextDueDate
    );
  }

  private isDateBefore(left: Date, right: Date) {
    return left.getTime() < right.getTime();
  }

  private setValidators(control: AbstractControl, validators: ValidatorFn[]) {
    control.setValidators(validators);
    control.updateValueAndValidity({ emitEvent: false });
  }

  private clearRelationshipErrors() {
    this.form.controls.trialEnd.updateValueAndValidity({ emitEvent: false });
    this.form.controls.amcStartDate.updateValueAndValidity({ emitEvent: false });
    this.form.controls.amcValidUntil.updateValueAndValidity({ emitEvent: false });
    this.form.controls.amcFinalWarningDays.updateValueAndValidity({ emitEvent: false });
    this.form.controls.finalWarningDays.updateValueAndValidity({ emitEvent: false });
  }

  private applySelectedPlanPricing() {
    const price = this.selectedPlanPrice();
    if (!price) {
      this.clearSelectedPlanPricing();
      return;
    }

    this.form.patchValue(
      {
        agreedAmount: price.amount,
        currency: price.currency
      },
      { emitEvent: false }
    );
  }

  private clearSelectedPlanPricing() {
    this.form.patchValue(
      {
        agreedAmount: null,
        currency: 'AED'
      },
      { emitEvent: false }
    );
  }

  private syncSelectionControls(tenantId: number, productId: number, planId: number) {
    if (tenantId > 0) {
      this.form.controls.productId.enable({ emitEvent: false });
    } else {
      this.form.controls.productId.disable({ emitEvent: false });
    }

    if (tenantId > 0 && productId > 0) {
      this.form.controls.planId.enable({ emitEvent: false });
    } else {
      this.form.controls.planId.disable({ emitEvent: false });
    }

    if (tenantId > 0 && productId > 0 && planId > 0) {
      this.form.controls.supportCoverageMode.enable({ emitEvent: false });
    } else {
      this.form.controls.supportCoverageMode.disable({ emitEvent: false });
    }
  }

  private resolveSupportCoverageMode(
    isOneTimePlan: boolean | null,
    currentValue: SupportCoverageModeCode
  ): SupportCoverageModeCode {
    if (isOneTimePlan === false) {
      return 1;
    }

    if (isOneTimePlan === true) {
      if (currentValue === 2 || currentValue === 3) {
        return currentValue;
      }

      return 2;
    }

    return currentValue;
  }

  private syncAmcValidUntil() {
    if (this.selectedSupportCoverageMode() !== 2) {
      this.form.controls.amcValidUntil.setValue(null, { emitEvent: false });
      return;
    }

    if (!this.firstAmcCycleIncluded()) {
      const subscription = this.subscription();
      const existingPaidValidity = this.mode() === 'edit'
        && subscription?.supportCoverageMode === 'AMC'
        && !subscription.firstAmcCycleIncluded
        ? parseDateOnly(subscription.amcValidUntil)
        : null;

      this.form.controls.amcValidUntil.setValue(existingPaidValidity, { emitEvent: false });
      return;
    }

    const nextValue = calculateBillingCycleEndDate(
      this.form.controls.amcStartDate.getRawValue(),
      this.form.controls.amcBillingCycle.getRawValue(),
      this.form.controls.amcBillingCycleInMonths.getRawValue()
    );

    this.form.controls.amcValidUntil.setValue(nextValue, { emitEvent: false });
  }
}
