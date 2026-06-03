import { CommonModule, CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject, input, output, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { PAYMENT_MODE_OPTIONS } from '../../payments/data-access/payment.models';
import {
  SupportTicket,
  SupportTicketPaymentFormValue,
  createDefaultSupportTicketPaymentFormValue
} from '../data-access/support-ticket.models';
import { SearchableSelectComponent } from '../../../shared/ui/searchable-select/searchable-select.component';

@Component({
  selector: 'app-support-ticket-payment-drawer',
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
  templateUrl: './support-ticket-payment-drawer.component.html',
  styleUrl: './support-ticket-payment-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SupportTicketPaymentDrawerComponent {
  private readonly formBuilder = inject(FormBuilder);

  readonly opened = input(false);
  readonly ticket = input<SupportTicket | null>(null);
  readonly defaultCollectedBy = input('');
  readonly submitting = input(false);

  readonly save = output<SupportTicketPaymentFormValue>();
  readonly cancel = output<void>();

  protected readonly paymentModeOptions = PAYMENT_MODE_OPTIONS
    .filter((option) => option.value !== 3)
    .map((option) => ({
      value: option.value,
      label: option.label,
      hint: option.hint
    }));

  protected readonly form = this.formBuilder.nonNullable.group({
    paymentDateLocal: ['', Validators.required],
    paymentMode: [2, Validators.required],
    referenceNumber: ['', Validators.maxLength(100)],
    collectedBy: ['', [Validators.required, Validators.maxLength(150)]],
    notes: ['', Validators.maxLength(1000)]
  });

  constructor() {
    effect(() => {
      if (!this.opened()) {
        return;
      }

      untracked(() => {
        this.form.reset(createDefaultSupportTicketPaymentFormValue(this.defaultCollectedBy()), { emitEvent: false });
        this.form.markAsPristine();
        this.form.markAsUntouched();
      });
    });
  }

  protected submit() {
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      return;
    }

    this.save.emit(this.form.getRawValue());
  }
}
