import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { SubscriptionLookupItem } from '../../../core/services/subscription-catalog.service';
import { TenantLookupItem } from '../../../core/services/tenant-directory.service';
import {
  SearchableSelectComponent,
  SearchableSelectOption
} from '../../../shared/ui/searchable-select/searchable-select.component';
import { TenantAssignmentUser } from '../../tenants/data-access/tenant.models';
import {
  SUPPORT_TICKET_CATEGORY_OPTIONS,
  SUPPORT_TICKET_CHARGE_REASON_OPTIONS,
  SUPPORT_TICKET_PRIORITY_OPTIONS,
  SupportTicket,
  SupportTicketFormValue,
  evaluateSupportTicketDefaults,
  toSupportTicketFormValue
} from '../data-access/support-ticket.models';

@Component({
  selector: 'app-support-ticket-form-drawer',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatDividerModule,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
    SearchableSelectComponent
  ],
  templateUrl: './support-ticket-form-drawer.component.html',
  styleUrl: './support-ticket-form-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SupportTicketFormDrawerComponent {
  private readonly formBuilder = inject(FormBuilder);

  readonly opened = input(false);
  readonly mode = input<'create' | 'edit'>('create');
  readonly ticket = input<SupportTicket | null>(null);
  readonly tenants = input<TenantLookupItem[]>([]);
  readonly subscriptions = input<SubscriptionLookupItem[]>([]);
  readonly assignmentUsers = input<TenantAssignmentUser[]>([]);
  readonly submitting = input(false);
  readonly canOverrideCharge = input(false);

  readonly save = output<SupportTicketFormValue>();
  readonly cancel = output<void>();

  protected readonly selectedTenantId = signal(0);
  protected readonly selectedSubscriptionId = signal(0);
  protected readonly coverageMessage = signal('Select a subscription to evaluate support coverage.');
  protected readonly categoryOptions = SUPPORT_TICKET_CATEGORY_OPTIONS;
  protected readonly priorityOptions = SUPPORT_TICKET_PRIORITY_OPTIONS;
  protected readonly chargeReasonOptions = SUPPORT_TICKET_CHARGE_REASON_OPTIONS;
  protected readonly selectedTenant = computed(
    () => this.tenants().find((tenant) => tenant.id === this.selectedTenantId()) ?? null
  );
  protected readonly assignmentHint = computed(() => {
    const tenant = this.selectedTenant();
    if (tenant?.supportEngineerName) {
      return `Defaults to ${tenant.supportEngineerName}. You can reassign if needed.`;
    }

    return 'Select the ticket owner before saving.';
  });

  protected readonly form = this.formBuilder.group({
    tenantId: this.formBuilder.nonNullable.control(0, [Validators.required, Validators.min(1)]),
    subscriptionId: this.formBuilder.nonNullable.control(0, [Validators.required, Validators.min(1)]),
    title: this.formBuilder.nonNullable.control('', [Validators.required, Validators.maxLength(200)]),
    description: this.formBuilder.nonNullable.control('', [Validators.required, Validators.maxLength(2000)]),
    category: this.formBuilder.nonNullable.control(1, Validators.required),
    priority: this.formBuilder.nonNullable.control(2, Validators.required),
    assignedToUserId: this.formBuilder.nonNullable.control(0),
    isChargeable: this.formBuilder.nonNullable.control(false),
    chargeAmount: this.formBuilder.control<number | null>(null),
    currency: this.formBuilder.nonNullable.control('AED', [Validators.required, Validators.maxLength(3)]),
    chargeReason: this.formBuilder.nonNullable.control(0)
  });

  protected readonly headerTitle = computed(() =>
    this.mode() === 'edit' ? 'Update support ticket' : 'Create support ticket'
  );
  protected readonly submitLabel = computed(() => {
    if (this.submitting()) {
      return this.mode() === 'edit' ? 'Saving...' : 'Creating...';
    }

    return this.mode() === 'edit' ? 'Save changes' : 'Create ticket';
  });
  protected readonly filteredSubscriptions = computed(() => {
    const tenantId = this.selectedTenantId();
    return this.subscriptions().filter((subscription) => subscription.tenantId === tenantId);
  });
  protected readonly tenantOptions = computed<SearchableSelectOption[]>(() =>
    this.tenants().map((tenant) => ({
      value: tenant.id,
      label: tenant.tenantName,
      hint: tenant.countryName,
      searchText: `${tenant.legalName} ${tenant.email} ${tenant.phone}`
    }))
  );
  protected readonly subscriptionOptions = computed<SearchableSelectOption[]>(() => {
    if (!this.selectedTenantId()) {
      return [{ value: 0, label: 'Select tenant first', disabled: true }];
    }

    return this.filteredSubscriptions().map((subscription) => ({
      value: subscription.id,
      label: `${subscription.productCode} | ${subscription.planCode}`,
      hint: `${subscription.instanceKey} | ${subscription.status}`,
      searchText: `${subscription.productName} ${subscription.planName} ${subscription.subscriptionKey}`
    }));
  });
  protected readonly assignmentUserOptions = computed<SearchableSelectOption[]>(() => [
    ...this.assignmentUsers().map((user) => ({
      value: user.id,
      label: user.displayName,
      hint: [user.role, user.email].filter(Boolean).join(' | '),
      searchText: `${user.userName} ${user.email} ${user.role}`
    }))
  ]);

  constructor() {
    effect(() => {
      if (!this.opened()) {
        return;
      }

      const mode = this.mode();
      const ticket = this.ticket();

      untracked(() => {
        this.resetFormState(mode, mode === 'edit' ? ticket : null);
      });
    });

    this.form.controls.tenantId.valueChanges.subscribe((tenantId) => {
      this.selectedTenantId.set(tenantId);
      if (this.mode() === 'create') {
        this.form.controls.subscriptionId.setValue(0, { emitEvent: false });
        this.selectedSubscriptionId.set(0);
        this.syncAssignmentDefaults(true);
        this.syncCoverageDefaults(true);
      }

      this.syncIdentityControls();
    });

    this.form.controls.subscriptionId.valueChanges.subscribe((subscriptionId) => {
      this.selectedSubscriptionId.set(subscriptionId);
      this.syncCoverageDefaults(this.mode() === 'create');
    });

    this.form.controls.isChargeable.valueChanges.subscribe((isChargeable) => {
      this.syncChargeValidators(isChargeable);
    });
  }

  protected clearForm() {
    if (this.mode() !== 'create') {
      return;
    }

    this.resetFormState('create', null);
  }

  protected submit() {
    this.syncAssignmentValidators();
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      return;
    }

    const value = this.form.getRawValue();
    this.save.emit({
      tenantId: value.tenantId,
      subscriptionId: value.subscriptionId,
      title: value.title,
      description: value.description,
      category: value.category as SupportTicketFormValue['category'],
      priority: value.priority as SupportTicketFormValue['priority'],
      assignedToUserId: value.assignedToUserId,
      isChargeable: value.isChargeable,
      chargeAmount: value.chargeAmount,
      currency: value.currency,
      chargeReason: value.chargeReason as SupportTicketFormValue['chargeReason']
    });
  }

  private syncCoverageDefaults(applyDefaults: boolean) {
    const subscription = this.subscriptions().find((item) => item.id === this.selectedSubscriptionId()) ?? null;
    const defaults = evaluateSupportTicketDefaults(subscription);
    this.coverageMessage.set(defaults.message);

    if (!applyDefaults) {
      this.syncChargeValidators(this.form.controls.isChargeable.getRawValue());
      return;
    }

    this.form.patchValue(
      {
        isChargeable: defaults.isChargeable,
        currency: defaults.currency,
        chargeReason: defaults.chargeReason,
        chargeAmount: defaults.isChargeable ? this.form.controls.chargeAmount.getRawValue() : null
      },
      { emitEvent: false }
    );
    this.syncChargeValidators(defaults.isChargeable);
  }

  private syncChargeValidators(isChargeable: boolean) {
    this.form.controls.chargeAmount.setValidators(isChargeable ? [Validators.required, Validators.min(0.01)] : []);
    this.form.controls.chargeReason.setValidators(isChargeable ? [Validators.required, Validators.min(1)] : []);
    this.form.controls.currency.setValidators(isChargeable ? [Validators.required, Validators.maxLength(3)] : []);
    this.form.controls.chargeAmount.updateValueAndValidity({ emitEvent: false });
    this.form.controls.chargeReason.updateValueAndValidity({ emitEvent: false });
    this.form.controls.currency.updateValueAndValidity({ emitEvent: false });
  }

  private syncAssignmentDefaults(applyDefaults: boolean) {
    if (!applyDefaults) {
      this.syncAssignmentValidators();
      return;
    }

    const supportEngineerId = this.selectedTenant()?.supportEngineerId ?? 0;
    this.form.controls.assignedToUserId.setValue(supportEngineerId, { emitEvent: false });
    this.syncAssignmentValidators();
  }

  private syncAssignmentValidators() {
    const validators = this.mode() === 'create' ? [Validators.required, Validators.min(1)] : [];
    this.form.controls.assignedToUserId.setValidators(validators);
    this.form.controls.assignedToUserId.updateValueAndValidity({ emitEvent: false });
  }

  private syncIdentityControls() {
    if (this.mode() === 'edit') {
      this.form.controls.tenantId.disable({ emitEvent: false });
      this.form.controls.subscriptionId.disable({ emitEvent: false });
      return;
    }

    this.form.controls.tenantId.enable({ emitEvent: false });
    if (this.selectedTenantId()) {
      this.form.controls.subscriptionId.enable({ emitEvent: false });
    } else {
      this.form.controls.subscriptionId.disable({ emitEvent: false });
    }
  }

  private resetFormState(mode: 'create' | 'edit', ticket: SupportTicket | null) {
    const value = toSupportTicketFormValue(mode === 'edit' ? ticket : null);
    this.form.reset(value, { emitEvent: false });
    this.selectedTenantId.set(value.tenantId);
    this.selectedSubscriptionId.set(value.subscriptionId);
    this.syncAssignmentDefaults(mode === 'create');
    this.syncCoverageDefaults(mode === 'create');
    this.syncIdentityControls();
    this.form.markAsPristine();
    this.form.markAsUntouched();
  }
}
