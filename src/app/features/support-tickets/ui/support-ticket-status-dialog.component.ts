import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import {
  SUPPORT_TICKET_STATUS_OPTIONS,
  SupportTicket,
  SupportTicketStatusCode,
  getSupportTicketStatusCode
} from '../data-access/support-ticket.models';

export interface SupportTicketStatusDialogData {
  ticket: SupportTicket;
  canRecordPayment: boolean;
}

export type SupportTicketStatusDialogResult =
  | {
      action: 'change-status';
      status: SupportTicketStatusCode;
      note: string;
    }
  | {
      action: 'record-payment';
    };

@Component({
  selector: 'app-support-ticket-status-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule
  ],
  templateUrl: './support-ticket-status-dialog.component.html',
  styleUrl: './support-ticket-status-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SupportTicketStatusDialogComponent {
  private readonly dialogRef = inject(
    MatDialogRef<SupportTicketStatusDialogComponent, SupportTicketStatusDialogResult | null>
  );
  protected readonly data = inject<SupportTicketStatusDialogData>(MAT_DIALOG_DATA);
  protected readonly currentStatusCode = getSupportTicketStatusCode(this.data.ticket.status);
  protected readonly currentStatusLabel = this.formatLabel(this.data.ticket.status);
  protected readonly isWaitingForPayment = this.normalizeStatus(this.data.ticket.status) === 'waitingforpayment';
  protected readonly isTerminalStatus = ['resolved', 'closed', 'cancelled'].includes(
    this.normalizeStatus(this.data.ticket.status)
  );
  protected readonly hasAssignedEngineer = !!this.data.ticket.assignedToUserId;
  protected readonly canRecordPayment = this.data.canRecordPayment
    && this.isWaitingForPayment
    && this.data.ticket.isChargeable
    && !this.data.ticket.paymentCollectionId;
  protected readonly statusControl = new FormControl<SupportTicketStatusCode | 0>(0, {
    nonNullable: true,
    validators: [Validators.required, Validators.min(1)]
  });
  protected readonly noteControl = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(2000)]
  });
  protected readonly statusOptions = computed(() =>
    SUPPORT_TICKET_STATUS_OPTIONS.filter((option) => {
      if (option.value === this.currentStatusCode || this.isTerminalStatus) {
        return false;
      }

      if (this.isWaitingForPayment) {
        return option.value === 8;
      }

      if (!this.hasAssignedEngineer && option.value === 3) {
        return false;
      }

      return true;
    })
  );

  protected confirm() {
    if (this.isTerminalStatus) {
      this.dialogRef.close(null);
      return;
    }

    if (this.statusControl.invalid || this.noteControl.invalid) {
      this.statusControl.markAsTouched();
      this.noteControl.markAsTouched();
      return;
    }

    this.dialogRef.close({
      action: 'change-status',
      status: this.statusControl.value as SupportTicketStatusCode,
      note: this.noteControl.value.trim()
    });
  }

  protected recordPayment() {
    this.dialogRef.close({ action: 'record-payment' });
  }

  protected cancel() {
    this.dialogRef.close(null);
  }

  protected formatLabel(value: string) {
    return value
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/\bAmc\b/g, 'AMC')
      .trim();
  }

  private normalizeStatus(value: string) {
    return value.replace(/\s+/g, '').toLowerCase();
  }
}
