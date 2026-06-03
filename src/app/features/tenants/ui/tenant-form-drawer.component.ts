import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { Country } from '../../../core/services/country-api.service';
import {
  SearchableSelectComponent,
  SearchableSelectOption
} from '../../../shared/ui/searchable-select/searchable-select.component';
import {
  Tenant,
  TenantAssignmentUser,
  TenantFormValue,
  toTenantFormValue
} from '../data-access/tenant.models';

@Component({
  selector: 'app-tenant-form-drawer',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatDividerModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    SearchableSelectComponent
  ],
  templateUrl: './tenant-form-drawer.component.html',
  styleUrl: './tenant-form-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenantFormDrawerComponent {
  private readonly formBuilder = inject(FormBuilder);

  readonly opened = input(false);
  readonly mode = input<'create' | 'edit'>('create');
  readonly tenant = input<Tenant | null>(null);
  readonly countries = input<Country[]>([]);
  readonly assignmentUsers = input<TenantAssignmentUser[]>([]);
  readonly submitting = input(false);

  readonly save = output<TenantFormValue>();
  readonly cancel = output<void>();
  protected readonly countrySelectOptions = computed<SearchableSelectOption[]>(() =>
    this.countries().map((country) => ({
      value: country.id,
      label: `${country.name} (${country.currencyCode})`,
      hint: country.iso2Code,
      searchText: `${country.iso3Code} ${country.currencyCode} ${country.currencySymbol}`
    }))
  );
  protected readonly assignmentUserOptions = computed<SearchableSelectOption[]>(() => {
    const options = new Map<number, SearchableSelectOption>();

    for (const user of this.assignmentUsers()) {
      options.set(user.id, {
        value: user.id,
        label: user.displayName,
        hint: [user.role, user.email].filter(Boolean).join(' | '),
        searchText: `${user.userName} ${user.email} ${user.role}`
      });
    }

    const currentTenant = this.tenant();
    this.addSelectedAssigneeOption(options, currentTenant?.supportEngineerId ?? null, currentTenant?.supportEngineerName ?? null);
    this.addSelectedAssigneeOption(
      options,
      currentTenant?.salesAccountManagerId ?? null,
      currentTenant?.salesAccountManagerName ?? null
    );

    return [
      {
        value: 0,
        label: 'Unassigned',
        hint: 'No user assigned'
      },
      ...Array.from(options.values()).sort((left, right) => left.label.localeCompare(right.label))
    ];
  });

  protected readonly form = this.formBuilder.nonNullable.group({
    tenantName: ['', [Validators.required, Validators.maxLength(200)]],
    legalName: ['', [Validators.required, Validators.maxLength(200)]],
    contactPerson: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    phone: ['', [Validators.required, Validators.maxLength(50)]],
    countryId: [0, [Validators.required, Validators.min(1)]],
    supportEngineerId: [0],
    salesAccountManagerId: [0],
    addressLine1: ['', [Validators.required, Validators.maxLength(250)]],
    addressLine2: ['', [Validators.maxLength(250)]],
    city: ['', [Validators.maxLength(100)]],
    stateOrProvince: ['', [Validators.maxLength(100)]],
    postalCode: ['', [Validators.maxLength(25)]],
    notes: ['', [Validators.maxLength(1000)]]
  });

  constructor() {
    effect(() => {
      const opened = this.opened();
      const tenant = this.tenant();

      if (!opened) {
        return;
      }

      const formValue = toTenantFormValue(tenant);
      this.form.reset(formValue, { emitEvent: false });
      this.form.markAsPristine();
      this.form.markAsUntouched();
    });
  }

  protected submit() {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.save.emit(this.form.getRawValue());
  }

  private addSelectedAssigneeOption(
    options: Map<number, SearchableSelectOption>,
    id: number | null | undefined,
    name: string | null | undefined
  ) {
    if (!id || id <= 0 || options.has(id)) {
      return;
    }

    options.set(id, {
      value: id,
      label: name?.trim() || `User ${id}`,
      hint: 'Previously assigned'
    });
  }
}
