import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';

import {
  ConfirmationDialogComponent,
  ConfirmationDialogData
} from '../../shared/ui/confirmation-dialog/confirmation-dialog.component';

@Injectable({ providedIn: 'root' })
export class ConfirmationDialogService {
  private readonly dialog = inject(MatDialog);

  confirm(data: ConfirmationDialogData) {
    return this.dialog.open(ConfirmationDialogComponent, {
      data,
      width: '36rem',
      maxWidth: 'calc(100vw - 2rem)',
      panelClass: 'app-confirmation-dialog-panel',
      autoFocus: false,
      restoreFocus: true
    }).afterClosed();
  }
}
