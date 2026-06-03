import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

import { SupportTicket } from '../data-access/support-ticket.models';

export interface SupportTicketHistoryDialogData {
  ticket: SupportTicket;
}

@Component({
  selector: 'app-support-ticket-history-dialog',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DatePipe, MatButtonModule, MatDialogModule],
  templateUrl: './support-ticket-history-dialog.component.html',
  styleUrl: './support-ticket-history-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SupportTicketHistoryDialogComponent {
  private readonly dialogRef = inject(MatDialogRef<SupportTicketHistoryDialogComponent>);
  protected readonly data = inject<SupportTicketHistoryDialogData>(MAT_DIALOG_DATA);
  protected readonly assignmentHistory = this.data.ticket.assignmentHistory ?? [];
  protected readonly statusHistory = this.data.ticket.statusHistory ?? [];
  protected readonly notes = this.data.ticket.notes ?? [];

  protected formatLabel(value: string) {
    return value
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/\bAmc\b/g, 'AMC')
      .trim();
  }

  protected getStatusClass(status: string) {
    const normalized = this.normalizeLabel(status);
    if (normalized === 'waitingforpayment' || normalized === 'waitingforcustomer') {
      return 'status-pill--warning';
    }

    if (normalized === 'resolved') {
      return 'status-pill--success';
    }

    if (normalized === 'cancelled') {
      return 'status-pill--danger';
    }

    if (normalized === 'assigned' || normalized === 'inprogress') {
      return 'status-pill--info';
    }

    return 'status-pill--neutral';
  }

  protected getCoverageClass(coverageStatus: string) {
    const normalized = this.normalizeLabel(coverageStatus);
    if (normalized === 'subscriptionincluded' || normalized === 'amcactive') {
      return 'status-pill--success';
    }

    if (normalized === 'amcexpired' || normalized === 'amcnotconfigured') {
      return 'status-pill--danger';
    }

    return 'status-pill--warning';
  }

  protected getChargeClass() {
    return this.data.ticket.isChargeable ? 'status-pill--warning' : 'status-pill--success';
  }

  protected close() {
    this.dialogRef.close();
  }

  private normalizeLabel(value: string) {
    return value.replace(/\s+/g, '').toLowerCase();
  }
}
