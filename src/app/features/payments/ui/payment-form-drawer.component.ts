import { CommonModule, CurrencyPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { ProductLookupItem } from '../../../core/services/product-catalog.service';
import { SubscriptionLookupItem } from '../../../core/services/subscription-catalog.service';
import { TenantLookupItem } from '../../../core/services/tenant-directory.service';
import {
  SearchableSelectComponent,
  SearchableSelectOption
} from '../../../shared/ui/searchable-select/searchable-select.component';
import {
  PAYMENT_MODE_OPTIONS,
  PaymentBatchEntryFormValue,
  PaymentFormValue,
  PaymentPurposeCode,
  PaymentPurposeOption,
  createDefaultPaymentFormValue
} from '../data-access/payment.models';

interface PaymentChargeSelection {
  paymentPurpose: PaymentPurposeCode;
  label: string;
  hint: string;
  amount: number;
  isSelected: boolean;
  isAmountEditable: boolean;
  dueLabel: string;
  dueValue: string;
}

@Component({
  selector: 'app-payment-form-drawer',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CurrencyPipe,
    MatButtonModule,
    MatDividerModule,
    MatFormFieldModule,
    MatInputModule,
    SearchableSelectComponent
  ],
  templateUrl: './payment-form-drawer.component.html',
  styleUrl: './payment-form-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PaymentFormDrawerComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly opened = input(false);
  readonly tenants = input<TenantLookupItem[]>([]);
  readonly products = input<ProductLookupItem[]>([]);
  readonly subscriptions = input<SubscriptionLookupItem[]>([]);
  readonly initialSubscriptionId = input<number | null>(null);
  readonly defaultCollectedBy = input('');
  readonly submitting = input(false);

  readonly save = output<PaymentFormValue>();
  readonly cancel = output<void>();

  protected readonly selectedTenantId = signal(0);
  protected readonly selectedProductId = signal(0);
  private readonly selectedSubscriptionId = signal(0);
  protected readonly selectedAttachmentName = signal('');
  protected readonly chargeSelections = signal<PaymentChargeSelection[]>([]);
  private readonly isInitializedForCurrentOpen = signal(false);

  protected readonly tenantOptions = computed(() => {
    const payableTenantIds = new Set(this.subscriptions().map((subscription) => subscription.tenantId));
    const tenantLookup = new Map(this.tenants().map((tenant) => [tenant.id, tenant]));
    const options = this.tenants().filter((tenant) => payableTenantIds.has(tenant.id));

    for (const subscription of this.subscriptions()) {
      if (!tenantLookup.has(subscription.tenantId)) {
        options.push({
          id: subscription.tenantId,
          tenantPublicId: '',
          tenantName: subscription.tenantName,
          legalName: subscription.tenantName,
          contactPerson: '',
          email: '',
          phone: '',
          countryId: 0,
          countryName: '',
          addressLine1: '',
          city: '',
          stateOrProvince: '',
          postalCode: '',
          status: subscription.status
        });
        tenantLookup.set(subscription.tenantId, options[options.length - 1]);
      }
    }

    return options.sort((left, right) => left.tenantName.localeCompare(right.tenantName));
  });
  protected readonly filteredProducts = computed(() => {
    const tenantId = this.selectedTenantId();
    if (!tenantId) {
      return [];
    }

    const productIds = new Set(
      this.subscriptions()
        .filter((subscription) => subscription.tenantId === tenantId)
        .map((subscription) => subscription.productId)
    );
    const productLookup = new Map(this.products().map((product) => [product.id, product]));
    const options = this.products().filter((product) => productIds.has(product.id));

    for (const subscription of this.subscriptions()) {
      if (subscription.tenantId !== tenantId || productLookup.has(subscription.productId)) {
        continue;
      }

      options.push({
        id: subscription.productId,
        productPublicId: '',
        productCode: subscription.productCode,
        productName: subscription.productName,
        description: null,
        defaultCurrency: subscription.currency,
        isActive: true
      });
      productLookup.set(subscription.productId, options[options.length - 1]);
    }

    return options.sort((left, right) => left.productName.localeCompare(right.productName));
  });
  protected readonly filteredSubscriptions = computed(() => {
    const tenantId = this.selectedTenantId();
    const productId = this.selectedProductId();

    if (!tenantId) {
      return [];
    }

    return this.subscriptions().filter(
      (subscription) =>
        subscription.tenantId === tenantId
        && (!productId || subscription.productId === productId)
    );
  });
  protected readonly tenantSelectOptions = computed<SearchableSelectOption[]>(() =>
    this.tenantOptions().map((tenant) => ({
      value: tenant.id,
      label: tenant.tenantName,
      hint: tenant.countryName || undefined,
      searchText: `${tenant.legalName} ${tenant.email} ${tenant.phone}`
    }))
  );
  protected readonly productSelectOptions = computed<SearchableSelectOption[]>(() => [
    { value: 0, label: 'All products', hint: 'Optional filter' },
    ...this.filteredProducts().map((product) => ({
      value: product.id,
      label: `${this.getProductCode(product.id) || product.productCode} | ${product.productName}`,
      searchText: product.productCode
    }))
  ]);
  protected readonly subscriptionSelectOptions = computed<SearchableSelectOption[]>(() => {
    if (!this.selectedTenantId()) {
      return [{ value: 0, label: 'Select a tenant first', disabled: true }];
    }

    const subscriptions = this.filteredSubscriptions();
    if (!subscriptions.length) {
      return [{ value: 0, label: 'No payable subscriptions found', disabled: true }];
    }

    return subscriptions.map((subscription) => ({
      value: subscription.id,
      label: `${subscription.productCode} / ${subscription.planCode} / ${subscription.instanceKey}`,
      hint: `${subscription.status} | ${subscription.commercialModel} | ${subscription.currency}`,
      searchText: `${subscription.tenantName} ${subscription.productName} ${subscription.planName}`
    }));
  });
  protected readonly paymentModeSelectOptions: SearchableSelectOption[] = PAYMENT_MODE_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    hint: option.hint
  }));
  protected readonly selectedSubscription = computed(
    () => this.subscriptions().find((subscription) => subscription.id === this.selectedSubscriptionId()) ?? null
  );
  protected readonly selectedCharges = computed(() =>
    this.chargeSelections().filter((entry) => entry.isSelected)
  );
  protected readonly hasChargeOptions = computed(() => this.chargeSelections().length > 0);
  protected readonly selectedChargeCount = computed(() => this.selectedCharges().length);
  protected readonly selectedChargeTotal = computed(() =>
    this.selectedCharges().reduce((total, entry) => total + entry.amount, 0)
  );
  protected readonly hasSelectedCharges = computed(() => this.selectedChargeCount() > 0);
  protected readonly isBankReferenceMode = computed(() => {
    const mode = Number(this.form.controls.paymentMode.getRawValue());
    return mode === 2 || mode === 4 || mode === 5;
  });
  protected readonly isChequeMode = computed(() => Number(this.form.controls.paymentMode.getRawValue()) === 3);
  protected readonly referenceLabel = computed(() => {
    if (this.isChequeMode()) {
      return 'Cheque number';
    }

    return 'Reference number';
  });
  protected readonly referenceHint = computed(() => {
    if (this.isChequeMode()) {
      return 'Cheque number is required.';
    }

    if (this.isBankReferenceMode()) {
      return 'Bank, UPI, and card collections require a reference.';
    }

    return 'Optional for cash and other manual collections.';
  });
  protected readonly subscriptionChargeHint = computed(() => {
    const subscription = this.selectedSubscription();
    if (!subscription) {
      return 'Select a subscription to choose the charges being settled.';
    }

    if (!subscription.hasAnyDueCharge) {
      return 'No due charge rows are open for this subscription right now.';
    }

    if (subscription.supportCoverageMode === 'AMC' && subscription.firstAmcCycleIncluded) {
      return `First AMC cycle is included until ${subscription.amcValidUntil || 'the configured AMC end date'}. Select AMC later for renewal collections.`;
    }

    if (subscription.supportCoverageMode === 'AMC' && subscription.commercialModel === 'OneTime') {
      return 'You can settle the one-time charge and AMC together in one save action.';
    }

    return 'Select one or more charge rows to record in this payment session.';
  });

  protected readonly form = this.formBuilder.nonNullable.group({
    tenantId: [0, [Validators.required, Validators.min(1)]],
    productId: [0],
    subscriptionId: [0, [Validators.required, Validators.min(1)]],
    currency: ['', [Validators.required, Validators.maxLength(3)]],
    paymentDateLocal: ['', [Validators.required]],
    paymentMode: [2, [Validators.required]],
    referenceNumber: ['', [Validators.maxLength(100)]],
    chequeDate: [''],
    collectedBy: ['', [Validators.required, Validators.maxLength(200)]],
    notes: ['', [Validators.maxLength(1000)]]
  });

  constructor() {
    effect(() => {
      const opened = this.opened();
      const requestedSubscriptionId = this.initialSubscriptionId();
      const subscriptions = this.subscriptions();

      if (!opened) {
        this.isInitializedForCurrentOpen.set(false);
        return;
      }

      if (this.isInitializedForCurrentOpen()) {
        return;
      }

      if (requestedSubscriptionId && subscriptions.length === 0) {
        return;
      }

      this.initializeDrawer(requestedSubscriptionId);
      this.isInitializedForCurrentOpen.set(true);
    });

    this.form.controls.tenantId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((tenantId) => {
        this.selectedTenantId.set(Number(tenantId));
        this.selectedProductId.set(0);
        this.selectedSubscriptionId.set(0);
        this.chargeSelections.set([]);
        this.form.patchValue(
          {
            productId: 0,
            subscriptionId: 0,
            currency: 'AED'
          },
          { emitEvent: false }
        );
      });

    this.form.controls.productId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((productId) => {
        this.selectedProductId.set(Number(productId));
        this.selectedSubscriptionId.set(0);
        this.chargeSelections.set([]);
        this.form.patchValue(
          {
            subscriptionId: 0,
            currency: 'AED'
          },
          { emitEvent: false }
        );
      });

    this.form.controls.subscriptionId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((subscriptionId) => {
        this.selectedSubscriptionId.set(Number(subscriptionId));
        const selectedSubscription = this.subscriptions().find((subscription) => subscription.id === Number(subscriptionId));

        if (!selectedSubscription) {
          this.chargeSelections.set([]);
          this.form.patchValue({ currency: 'AED' }, { emitEvent: false });
          return;
        }

        this.applyChargeDefaults(selectedSubscription);
      });

    this.form.controls.paymentMode.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((paymentMode) => this.applyConditionalValidation(paymentMode));
  }

  protected submit() {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const selectedEntries = this.selectedCharges()
      .map<PaymentBatchEntryFormValue>((entry) => ({
        paymentPurpose: entry.paymentPurpose,
        amount: Number(entry.amount)
      }))
      .filter((entry) => entry.amount > 0);

    if (!selectedEntries.length) {
      return;
    }

    if (this.isChequeMode() && !this.pendingAttachment) {
      this.form.controls.chequeDate.markAsTouched();
      return;
    }

    this.save.emit({
      subscriptionId: this.form.controls.subscriptionId.getRawValue(),
      entries: selectedEntries,
      currency: this.form.controls.currency.getRawValue(),
      paymentDateLocal: this.form.controls.paymentDateLocal.getRawValue(),
      paymentMode: Number(this.form.controls.paymentMode.getRawValue()),
      referenceNumber: this.form.controls.referenceNumber.getRawValue(),
      chequeDate: this.form.controls.chequeDate.getRawValue(),
      collectedBy: this.form.controls.collectedBy.getRawValue(),
      attachmentFile: this.selectedAttachmentName() ? this.pendingAttachment : null,
      notes: this.form.controls.notes.getRawValue()
    });
  }

  protected toggleChargeSelection(paymentPurpose: PaymentPurposeCode, checked: boolean) {
    this.chargeSelections.update((entries) =>
      entries.map((entry) =>
        entry.paymentPurpose === paymentPurpose
          ? {
              ...entry,
              isSelected: checked
            }
          : entry
      )
    );
  }

  protected updateChargeAmount(paymentPurpose: PaymentPurposeCode, amount: number) {
    this.chargeSelections.update((entries) =>
      entries.map((entry) =>
        entry.paymentPurpose === paymentPurpose
          ? {
              ...entry,
              amount: Number.isFinite(amount) ? amount : 0
            }
          : entry
      )
    );
  }

  protected trackByCharge = (_index: number, charge: PaymentChargeSelection) => charge.paymentPurpose;

  private pendingAttachment: File | null = null;

  protected onAttachmentSelected(event: Event) {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0] ?? null;
    this.pendingAttachment = file;
    this.selectedAttachmentName.set(file?.name ?? '');
  }

  protected getProductCode(productId: number) {
    return this.subscriptions().find((subscription) => subscription.productId === productId)?.productCode || '';
  }

  protected getSubscriptionEndCaption(subscription: SubscriptionLookupItem) {
    if (subscription.currentPeriodEnd) {
      return 'Current paid period end date';
    }

    if (subscription.trialEnd) {
      return 'Trial end date';
    }

    if (subscription.graceUntil) {
      return 'Grace period end date';
    }

    return 'No paid period is active yet';
  }

  protected getSubscriptionEndDate(subscription: SubscriptionLookupItem) {
    return subscription.currentPeriodEnd
      || subscription.trialEnd
      || subscription.graceUntil
      || 'Not set';
  }

  private getPaymentPurposeOptions(subscription: SubscriptionLookupItem): PaymentPurposeOption[] {
    const options: PaymentPurposeOption[] = [];

    if (subscription.isPlanChargeDue) {
      options.push({
        value: 1,
        label: subscription.commercialModel === 'OneTime' ? 'One-time licence charge' : 'Subscription plan charge',
        hint: `${subscription.agreedAmount} ${subscription.currency}`
      });
    }

    if (subscription.isSetupChargeDue && (subscription.setupCostAmount ?? 0) > 0) {
      options.push({
        value: 2,
        label: 'Setup / installation',
        hint: `${subscription.setupCostAmount} ${subscription.currency}`
      });
    }

    if (subscription.isAmcChargeDue && subscription.supportCoverageMode === 'AMC' && (subscription.amcAmount ?? 0) > 0) {
      options.push({
        value: 3,
        label: subscription.firstAmcCycleIncluded ? 'AMC renewal payment' : 'AMC payment',
        hint: subscription.firstAmcCycleIncluded
          ? `First AMC cycle is included. Next renewal amount: ${subscription.amcAmount} ${subscription.currency}`
          : `${subscription.amcAmount} ${subscription.currency}`
      });
    }

    if (subscription.isServerCostDue && (subscription.serverCostAmount ?? 0) > 0) {
      options.push({
        value: 4,
        label: 'Server cost',
        hint: `${subscription.serverCostAmount} ${subscription.currency}`
      });
    }

    return options;
  }

  private applyChargeDefaults(subscription: SubscriptionLookupItem) {
    const defaultSelectedPurposes = new Set<PaymentPurposeCode>();

    if (
      subscription.isPlanChargeDue
    ) {
      defaultSelectedPurposes.add(1);
    }

    if (
      subscription.commercialModel === 'OneTime'
      && subscription.supportCoverageMode === 'AMC'
      && subscription.isAmcChargeDue
      && !subscription.firstAmcCycleIncluded
      && (subscription.amcAmount ?? 0) > 0
    ) {
      defaultSelectedPurposes.add(3);
    }

    const options = this.getPaymentPurposeOptions(subscription);
    if (defaultSelectedPurposes.size === 0 && options.length > 0) {
      defaultSelectedPurposes.add(options[0].value);
    }

    const nextSelections = options.map<PaymentChargeSelection>((option) => ({
      paymentPurpose: option.value,
      label: option.label,
      hint: option.hint,
      amount: this.getConfiguredPurposeAmount(subscription, option.value) ?? 0,
      isSelected: defaultSelectedPurposes.has(option.value),
      isAmountEditable: option.value === 5,
      dueLabel: this.getPurposeDateLabel(subscription, option.value),
      dueValue: this.getPurposeDateValue(subscription, option.value)
    }));

    this.chargeSelections.set(nextSelections);
    this.form.patchValue(
      {
        currency: subscription.currency
      },
      { emitEvent: false }
    );
  }

  private initializeDrawer(requestedSubscriptionId: number | null) {
    const defaults = createDefaultPaymentFormValue(this.defaultCollectedBy());
    const preselectedSubscription = requestedSubscriptionId
      ? this.subscriptions().find((subscription) => subscription.id === requestedSubscriptionId) ?? null
      : null;

    this.form.reset(
      {
        tenantId: preselectedSubscription?.tenantId ?? 0,
        productId: preselectedSubscription?.productId ?? 0,
        subscriptionId: preselectedSubscription?.id ?? defaults.subscriptionId,
        currency: preselectedSubscription?.currency ?? defaults.currency,
        paymentDateLocal: defaults.paymentDateLocal,
        paymentMode: defaults.paymentMode,
        referenceNumber: defaults.referenceNumber,
        chequeDate: defaults.chequeDate,
        collectedBy: defaults.collectedBy,
        notes: defaults.notes
      },
      { emitEvent: false }
    );

    this.selectedTenantId.set(preselectedSubscription?.tenantId ?? 0);
    this.selectedProductId.set(preselectedSubscription?.productId ?? 0);
    this.selectedSubscriptionId.set(preselectedSubscription?.id ?? defaults.subscriptionId);
    this.pendingAttachment = null;
    this.selectedAttachmentName.set('');
    this.applyConditionalValidation(defaults.paymentMode);

    if (preselectedSubscription) {
      this.applyChargeDefaults(preselectedSubscription);
      return;
    }

    this.chargeSelections.set([]);
  }

  private getConfiguredPurposeAmount(subscription: SubscriptionLookupItem, paymentPurpose: PaymentPurposeCode) {
    switch (paymentPurpose) {
      case 1:
        return subscription.agreedAmount;
      case 2:
        return subscription.setupCostAmount ?? null;
      case 3:
        return subscription.amcAmount ?? null;
      case 4:
        return subscription.serverCostAmount ?? null;
      case 5:
        return 0;
      default:
        return null;
    }
  }

  private getPurposeDateLabel(subscription: SubscriptionLookupItem, paymentPurpose: PaymentPurposeCode) {
    switch (paymentPurpose) {
      case 1:
        return subscription.commercialModel === 'OneTime' ? 'Commercial start date' : 'Current licence end';
      case 3:
        return 'AMC valid until';
      case 4:
        return 'Server billing next due';
      case 5:
        return 'Support coverage';
      default:
        return 'Reference date';
    }
  }

  private getPurposeDateValue(subscription: SubscriptionLookupItem, paymentPurpose: PaymentPurposeCode) {
    switch (paymentPurpose) {
      case 1:
        return subscription.commercialModel === 'OneTime'
          ? subscription.startDate
          : this.getSubscriptionEndDate(subscription);
      case 3:
        return subscription.amcValidUntil || 'Not set';
      case 4:
        return subscription.serverCostNextDueDate || 'Not set';
      case 5:
        return subscription.supportCoverageMode;
      default:
        return 'Not set';
    }
  }

  private applyConditionalValidation(paymentMode: number) {
    const referenceControl = this.form.controls.referenceNumber;
    const chequeDateControl = this.form.controls.chequeDate;

    const referenceValidators = [Validators.maxLength(100)];
    if (paymentMode === 2 || paymentMode === 3 || paymentMode === 4 || paymentMode === 5) {
      referenceValidators.unshift(Validators.required);
    }

    referenceControl.setValidators(referenceValidators);
    referenceControl.updateValueAndValidity({ emitEvent: false });

    if (paymentMode === 3) {
      chequeDateControl.setValidators([Validators.required]);
    } else {
      chequeDateControl.clearValidators();
      chequeDateControl.setValue('', { emitEvent: false });
      this.pendingAttachment = null;
      this.selectedAttachmentName.set('');
    }

    chequeDateControl.updateValueAndValidity({ emitEvent: false });
  }
}
