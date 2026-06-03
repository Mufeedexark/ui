import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnChanges, SimpleChanges, computed, input, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import {
  SubscriptionColumnPreference,
  SubscriptionGridPreference,
  SubscriptionSortOption,
  SUBSCRIPTION_SORT_OPTIONS
} from '../data-access/subscription.models';
import { SearchableSelectComponent } from '../../../shared/ui/searchable-select/searchable-select.component';
import {
  createPageSizeOptions,
  mapSortOptionsToSearchableSelectOptions
} from '../../../shared/ui/searchable-select/searchable-select.utils';

export interface SubscriptionGridPreferenceFormValue {
  pageSize: number;
  defaultSortBy: SubscriptionSortOption;
  columns: SubscriptionColumnPreference[];
}

@Component({
  selector: 'app-subscription-grid-preferences-panel',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    SearchableSelectComponent
  ],
  templateUrl: './subscription-grid-preferences-panel.component.html',
  styleUrl: './subscription-grid-preferences-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubscriptionGridPreferencesPanelComponent implements OnChanges {
  readonly preference = input.required<SubscriptionGridPreference>();
  readonly saving = input(false);
  readonly save = output<SubscriptionGridPreferenceFormValue>();
  readonly close = output<void>();
  readonly reset = output<void>();

  protected readonly sortOptions = SUBSCRIPTION_SORT_OPTIONS;
  protected readonly pageSizeControl = new FormControl(10, { nonNullable: true });
  protected readonly sortByControl = new FormControl<SubscriptionSortOption>('recent', { nonNullable: true });
  protected readonly editableColumns = signal<SubscriptionColumnPreference[]>([]);
  protected readonly visibleCount = computed(() => this.editableColumns().filter((column) => column.isVisible).length);
  protected readonly exportCount = computed(() =>
    this.editableColumns().filter((column) => column.isExportable && column.isExportEnabled).length
  );
  protected readonly sortByOptions = mapSortOptionsToSearchableSelectOptions(this.sortOptions);
  protected readonly pageSizeOptions = createPageSizeOptions([10, 20, 50, 100, 0]);

  ngOnChanges(changes: SimpleChanges) {
    if (changes['preference']) {
      this.resetFromPreference();
    }
  }

  protected moveColumn(index: number, direction: -1 | 1) {
    const columns = [...this.editableColumns()];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= columns.length) {
      return;
    }

    [columns[index], columns[targetIndex]] = [columns[targetIndex], columns[index]];
    this.editableColumns.set(this.withDisplayOrder(columns));
  }

  protected updateVisibility(index: number, isVisible: boolean) {
    this.editableColumns.update((columns) =>
      columns.map((column, columnIndex) =>
        columnIndex === index
          ? {
              ...column,
              isVisible
            }
          : column
      )
    );
  }

  protected updateExportEnabled(index: number, isExportEnabled: boolean) {
    this.editableColumns.update((columns) =>
      columns.map((column, columnIndex) =>
        columnIndex === index
          ? {
              ...column,
              isExportEnabled: column.isExportable ? isExportEnabled : false
            }
          : column
      )
    );
  }

  protected updateWidth(index: number, value: string) {
    const parsed = Number.parseInt(value, 10);
    this.editableColumns.update((columns) =>
      columns.map((column, columnIndex) =>
        columnIndex === index
          ? {
              ...column,
              width: Number.isFinite(parsed) ? Math.max(90, Math.min(420, parsed)) : null
            }
          : column
      )
    );
  }

  protected submit() {
    this.save.emit({
      pageSize: this.pageSizeControl.value,
      defaultSortBy: this.sortByControl.value,
      columns: this.editableColumns()
    });
  }

  protected restoreDefaults() {
    this.reset.emit();
  }

  protected restoreCurrent() {
    this.resetFromPreference();
  }

  private resetFromPreference() {
    const preference = this.preference();
    this.pageSizeControl.setValue(preference.pageSize, { emitEvent: false });
    this.sortByControl.setValue(preference.defaultSortBy, { emitEvent: false });
    this.editableColumns.set(
      [...preference.columns]
        .sort((left, right) => left.displayOrder - right.displayOrder)
        .map((column) => ({ ...column }))
    );
  }

  private withDisplayOrder(columns: SubscriptionColumnPreference[]) {
    return columns.map((column, index) => ({
      ...column,
      displayOrder: (index + 1) * 10
    }));
  }
}
