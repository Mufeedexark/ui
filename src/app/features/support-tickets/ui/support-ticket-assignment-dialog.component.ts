import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import {
  SearchableSelectComponent,
  SearchableSelectOption
} from '../../../shared/ui/searchable-select/searchable-select.component';
import { TenantAssignmentUser } from '../../tenants/data-access/tenant.models';
import { SupportTicket } from '../data-access/support-ticket.models';

export interface SupportTicketAssignmentDialogData {
  ticket: SupportTicket;
  users: TenantAssignmentUser[];
}

export interface SupportTicketAssignmentDialogResult {
  assignedToUserId: number;
  note: string;
}

@Component({
  selector: 'app-support-ticket-assignment-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    SearchableSelectComponent
  ],
  templateUrl: './support-ticket-assignment-dialog.component.html',
  styleUrl: './support-ticket-assignment-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SupportTicketAssignmentDialogComponent {
  private readonly dialogRef = inject(MatDialogRef<SupportTicketAssignmentDialogComponent>);
  private readonly formBuilder = inject(FormBuilder);

  protected readonly data = inject<SupportTicketAssignmentDialogData>(MAT_DIALOG_DATA);
  protected readonly headerTitle = this.data.ticket.assignedToUserId ? 'Reassign ticket owner' : 'Assign ticket owner';
  protected readonly currentOwner = this.data.ticket.assignedToUserName || 'Unassigned';
  protected readonly assignmentOptions = computed<SearchableSelectOption[]>(() => [
    {
      value: 0,
      label: this.data.ticket.assignedToUserId ? 'Select a different owner' : 'Select ticket owner',
      disabled: true
    },
    ...this.data.users.map((user) => ({
      value: user.id,
      label: user.displayName,
      hint: [user.role, user.email].filter(Boolean).join(' | '),
      searchText: `${user.userName} ${user.email} ${user.role}`
    }))
  ]);

  protected readonly form = this.formBuilder.group({
    assignedToUserId: this.formBuilder.nonNullable.control(0, [Validators.required, Validators.min(1)]),
    note: this.formBuilder.nonNullable.control('', [Validators.required, Validators.maxLength(2000)])
  });

  protected formatLabel(value: string) {
    return value
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/\bAmc\b/g, 'AMC')
      .trim();
  }

  protected cancel() {
    this.dialogRef.close();
  }

  protected confirm() {
    this.form.controls.assignedToUserId.updateValueAndValidity({ emitEvent: false });
    this.form.markAllAsTouched();

    if (this.form.controls.assignedToUserId.value === (this.data.ticket.assignedToUserId ?? 0)) {
      this.form.controls.assignedToUserId.setErrors({ sameUser: true });
    }

    if (this.form.invalid) {
      return;
    }

    this.dialogRef.close({
      assignedToUserId: this.form.controls.assignedToUserId.value,
      note: this.form.controls.note.value.trim()
    } satisfies SupportTicketAssignmentDialogResult);
  }
}
