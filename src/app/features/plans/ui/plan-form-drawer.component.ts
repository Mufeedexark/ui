import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { ProductLookupItem } from '../../../core/services/product-catalog.service';
import { Country } from '../../../core/services/country-api.service';
import {
  SearchableSelectComponent,
  SearchableSelectOption
} from '../../../shared/ui/searchable-select/searchable-select.component';
import {
  BILLING_CYCLE_OPTIONS,
  Plan,
  PlanFormValue,
  PlanPricingFormValue,
  toPlanFormValue
} from '../data-access/plan.models';

@Component({
  selector: 'app-plan-form-drawer',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatDividerModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    SearchableSelectComponent
  ],
  templateUrl: './plan-form-drawer.component.html',
  styleUrl: './plan-form-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlanFormDrawerComponent {
  private readonly formBuilder = inject(FormBuilder);

  readonly opened = input(false);
  readonly mode = input<'create' | 'edit'>('create');
  readonly plan = input<Plan | null>(null);
  readonly products = input<ProductLookupItem[]>([]);
  readonly countries = input<Country[]>([]);
  readonly submitting = input(false);

  readonly save = output<PlanFormValue>();
  readonly cancel = output<void>();

  protected readonly billingCycleOptions = BILLING_CYCLE_OPTIONS;
  protected readonly productSelectOptions = computed<SearchableSelectOption[]>(() =>
    this.products().map((product) => ({
      value: product.id,
      label: `${product.productName} (${product.productCode})`,
      searchText: product.productCode
    }))
  );
  protected readonly billingCycleSelectOptions: SearchableSelectOption[] = BILLING_CYCLE_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label
  }));
  protected readonly countrySelectOptions = computed<SearchableSelectOption[]>(() => [
    { value: 0, label: 'Select country' },
    ...this.countries().map((country) => ({
      value: country.id,
      label: country.name,
      hint: country.currencyCode,
      searchText: `${country.iso2Code} ${country.iso3Code} ${country.currencySymbol}`
    }))
  ]);

  protected readonly form = this.formBuilder.nonNullable.group({
    productId: [0, [Validators.required, Validators.min(1)]],
    planName: ['', [Validators.required, Validators.maxLength(200)]],
    planCode: ['', [Validators.required, Validators.maxLength(50)]],
    description: ['', [Validators.maxLength(1000)]],
    billingCycle: ['Monthly', [Validators.required]],
    billingCycleInMonths: [null as number | null],
    defaultPrice: [0, [Validators.required, Validators.min(0)]],
    defaultCurrency: ['AED', [Validators.required, Validators.maxLength(3)]],
    gracePeriodDays: [0, [Validators.required, Validators.min(0), Validators.max(365)]],
    isActive: [true],
    countryPrices: this.formBuilder.array([])
  });

  constructor() {
    effect(() => {
      const opened = this.opened();
      const plan = this.plan();

      if (!opened) {
        return;
      }

      const formValue = toPlanFormValue(plan);

      this.form.patchValue({
        productId: formValue.productId,
        planName: formValue.planName,
        planCode: formValue.planCode,
        description: formValue.description,
        billingCycle: formValue.billingCycle,
        billingCycleInMonths: formValue.billingCycleInMonths,
        defaultPrice: formValue.defaultPrice,
        defaultCurrency: formValue.defaultCurrency,
        gracePeriodDays: formValue.gracePeriodDays,
        isActive: formValue.isActive
      });

      this.pricingRows.clear();
      for (const price of formValue.countryPrices) {
        this.pricingRows.push(this.createPricingGroup(price, true));
      }

      if (this.mode() === 'edit') {
        this.form.controls.productId.disable({ emitEvent: false });
      } else {
        this.form.controls.productId.enable({ emitEvent: false });
      }

      this.form.markAsPristine();
      this.form.markAsUntouched();
    });
  }

  protected get pricingRows() {
    return this.form.controls.countryPrices as FormArray;
  }

  protected get pricingGroups() {
    return this.pricingRows.controls as FormGroup[];
  }

  protected addPricingRow() {
    this.pricingRows.push(
      this.createPricingGroup(
        {
          countryId: 0,
          price: 0,
          currency: this.form.controls.defaultCurrency.getRawValue(),
          isActive: true
        },
        false
      )
    );
  }

  protected removePricingRow(index: number) {
    const row = this.pricingRows.at(index);
    if (row.get('persisted')?.value) {
      return;
    }

    this.pricingRows.removeAt(index);
  }

  protected submit() {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const pricing = this.pricingRows.controls.map((row) => ({
      countryId: Number(row.get('countryId')?.value ?? 0),
      price: Number(row.get('price')?.value ?? 0),
      currency: String(row.get('currency')?.value ?? ''),
      isActive: Boolean(row.get('isActive')?.value)
    })) as PlanPricingFormValue[];

    this.save.emit({
      productId: Number(this.form.controls.productId.getRawValue()),
      planName: this.form.controls.planName.getRawValue(),
      planCode: this.form.controls.planCode.getRawValue(),
      description: this.form.controls.description.getRawValue(),
      billingCycle: this.form.controls.billingCycle.getRawValue(),
      billingCycleInMonths: this.form.controls.billingCycleInMonths.getRawValue(),
      defaultPrice: Number(this.form.controls.defaultPrice.getRawValue()),
      defaultCurrency: this.form.controls.defaultCurrency.getRawValue(),
      gracePeriodDays: Number(this.form.controls.gracePeriodDays.getRawValue()),
      isActive: this.form.controls.isActive.getRawValue(),
      countryPrices: pricing
    });
  }

  private createPricingGroup(value: PlanPricingFormValue, persisted: boolean) {
    return this.formBuilder.group({
      countryId: [value.countryId, [Validators.min(0)]],
      price: [value.price, [Validators.min(0)]],
      currency: [value.currency, [Validators.maxLength(3)]],
      isActive: [value.isActive],
      persisted: [persisted]
    });
  }
}
