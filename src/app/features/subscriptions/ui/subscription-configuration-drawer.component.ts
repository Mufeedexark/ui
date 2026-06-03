import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTabsModule } from '@angular/material/tabs';

import {
  Subscription,
  SubscriptionConfiguration,
  SubscriptionConfigurationFormValue,
  SubscriptionConfigurationMetadataItemFormValue,
  toSubscriptionConfigurationFormValue
} from '../data-access/subscription.models';

type MetadataFormGroup = FormGroup<{
  label: FormControl<string>;
  value: FormControl<string>;
}>;

@Component({
  selector: 'app-subscription-configuration-drawer',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatDividerModule,
    MatFormFieldModule,
    MatInputModule,
    MatTabsModule
  ],
  templateUrl: './subscription-configuration-drawer.component.html',
  styleUrl: './subscription-configuration-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubscriptionConfigurationDrawerComponent {
  private readonly formBuilder = inject(FormBuilder);

  readonly opened = input(false);
  readonly subscription = input<Subscription | null>(null);
  readonly configuration = input<SubscriptionConfiguration | null>(null);
  readonly loading = input(false);
  readonly submitting = input(false);
  readonly canEdit = input(true);

  readonly save = output<SubscriptionConfigurationFormValue>();
  readonly cancel = output<void>();

  protected readonly showSupportPassword = signal(false);

  protected readonly form = this.formBuilder.nonNullable.group({
    apiBaseUrl: ['', [Validators.maxLength(500)]],
    metadata: this.formBuilder.array<MetadataFormGroup>([]),
    supportUserName: ['', [Validators.maxLength(200)]],
    supportPassword: ['', [Validators.maxLength(200)]]
  });

  constructor() {
    effect(() => {
      if (!this.opened()) {
        return;
      }

      this.resetForm(toSubscriptionConfigurationFormValue(this.configuration()));
    });
  }

  protected get metadataRows() {
    return this.form.controls.metadata.controls;
  }

  protected get hasMetadataRows() {
    return this.form.controls.metadata.length > 0;
  }

  protected addMetadataRow() {
    this.form.controls.metadata.push(this.createMetadataGroup());
  }

  protected removeMetadataRow(index: number) {
    this.form.controls.metadata.removeAt(index);
  }

  protected toggleSupportPasswordVisibility() {
    this.showSupportPassword.update((value) => !value);
  }

  protected submit() {
    if (!this.canEdit() || this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.save.emit({
      apiBaseUrl: this.form.controls.apiBaseUrl.getRawValue(),
      metadata: this.form.controls.metadata.getRawValue(),
      supportUserName: this.form.controls.supportUserName.getRawValue(),
      supportPassword: this.form.controls.supportPassword.getRawValue()
    });
  }

  private resetForm(value: SubscriptionConfigurationFormValue) {
    this.form.patchValue(
      {
        apiBaseUrl: value.apiBaseUrl,
        supportUserName: value.supportUserName,
        supportPassword: value.supportPassword
      },
      { emitEvent: false }
    );

    this.form.controls.metadata.clear({ emitEvent: false });
    for (const item of value.metadata) {
      this.form.controls.metadata.push(this.createMetadataGroup(item), { emitEvent: false });
    }

    this.showSupportPassword.set(false);
  }

  private createMetadataGroup(
    value: SubscriptionConfigurationMetadataItemFormValue = { label: '', value: '' }
  ): MetadataFormGroup {
    return this.formBuilder.nonNullable.group({
      label: [value.label, [Validators.maxLength(150)]],
      value: [value.value, [Validators.maxLength(2000)]]
    });
  }
}
