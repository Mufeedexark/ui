import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnChanges,
  SimpleChanges,
  computed,
  input,
  output,
  signal
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';

import {
  ScreenColumnPreference,
  ScreenGridPreference,
  ScreenGridPreferenceFormValue,
  ScreenSortOption
} from '../../../core/screen-preferences/screen-grid-preference.models';
import { SearchableSelectComponent } from '../searchable-select/searchable-select.component';
import {
  createPageSizeOptions,
  mapSortOptionsToSearchableSelectOptions
} from '../searchable-select/searchable-select.utils';

export type { ScreenGridPreferenceFormValue } from '../../../core/screen-preferences/screen-grid-preference.models';

@Component({
  selector: 'app-screen-grid-preferences-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatTooltipModule,
    SearchableSelectComponent
  ],
  templateUrl: './screen-grid-preferences-dialog.component.html',
  styleUrl: './screen-grid-preferences-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ScreenGridPreferencesDialogComponent<TKey extends string = string, TSort extends string = string>
  implements OnChanges
{
  readonly opened = input(false);
  readonly preference = input.required<ScreenGridPreference<TKey, TSort>>();
  readonly defaultPreference = input.required<ScreenGridPreference<TKey, TSort>>();
  readonly sortOptions = input.required<readonly ScreenSortOption<TSort>[]>();
  readonly saving = input(false);

  readonly save = output<ScreenGridPreferenceFormValue<TKey, TSort>>();
  readonly cancel = output<void>();

  protected readonly pageSizeControl = new FormControl(10, { nonNullable: true });
  protected readonly sortByControl = new FormControl<TSort | ''>('' as TSort | '', { nonNullable: true });
  protected readonly editableColumns = signal<ScreenColumnPreference<TKey>[]>([]);
  protected readonly totalCount = computed(() => this.editableColumns().length);
  protected readonly visibleCount = computed(() => this.editableColumns().filter((column) => column.isVisible).length);
  protected readonly exportableCount = computed(() =>
    this.editableColumns().filter((column) => column.isExportable).length
  );
  protected readonly exportCount = computed(() =>
    this.editableColumns().filter((column) => column.isExportable && column.isExportEnabled).length
  );
  protected readonly allVisibleSelected = computed(() =>
    this.totalCount() > 0 && this.visibleCount() === this.totalCount()
  );
  protected readonly visibleSelectionPartial = computed(() =>
    this.visibleCount() > 0 && this.visibleCount() < this.totalCount()
  );
  protected readonly allExportSelected = computed(() =>
    this.exportableCount() > 0 && this.exportCount() === this.exportableCount()
  );
  protected readonly exportSelectionPartial = computed(() =>
    this.exportCount() > 0 && this.exportCount() < this.exportableCount()
  );
  protected readonly sortByOptions = computed(() =>
    mapSortOptionsToSearchableSelectOptions(this.sortOptions())
  );
  protected readonly pageSizeOptions = createPageSizeOptions([10, 20, 50, 100, 0]);

  ngOnChanges(changes: SimpleChanges) {
    const wasOpened = !!changes['opened']?.currentValue;
    if (wasOpened || changes['preference']) {
      this.resetFromPreference(this.preference());
    }
  }

  @HostListener('document:keydown.escape')
  protected handleEscapeKey() {
    if (this.opened()) {
      this.cancel.emit();
    }
  }

  protected updateVisibility(index: number, isVisible: boolean) {
    this.editableColumns.update((columns) =>
      columns.map((column, columnIndex) => (columnIndex === index ? { ...column, isVisible } : column))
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

  protected toggleAllVisible(isVisible: boolean) {
    this.editableColumns.update((columns) =>
      columns.map((column) => ({
        ...column,
        isVisible
      }))
    );
  }

  protected toggleAllExport(isExportEnabled: boolean) {
    this.editableColumns.update((columns) =>
      columns.map((column) => ({
        ...column,
        isExportEnabled: column.isExportable ? isExportEnabled : false
      }))
    );
  }

  protected restoreDefaults() {
    this.resetFromPreference(this.defaultPreference());
  }

  protected restoreCurrent() {
    this.resetFromPreference(this.preference());
  }

  protected getColumnLabel(column: ScreenColumnPreference<TKey>) {
    return column.label?.trim() || this.formatColumnKey(column.columnKey);
  }

  protected submit() {
    this.save.emit({
      pageSize: this.pageSizeControl.value,
      defaultSortBy: this.sortByControl.value as TSort,
      columns: this.editableColumns()
    });
  }

  protected trackByColumn = (_index: number, column: ScreenColumnPreference<TKey>) => column.columnKey;

  private resetFromPreference(preference: ScreenGridPreference<TKey, TSort>) {
    this.pageSizeControl.setValue(preference.pageSize, { emitEvent: false });
    this.sortByControl.setValue(preference.defaultSortBy, { emitEvent: false });
    this.editableColumns.set(
      [...preference.columns]
        .sort((left, right) => left.displayOrder - right.displayOrder)
        .map((column) => ({ ...column }))
    );
  }

  private formatColumnKey(columnKey: TKey) {
    return `${columnKey}`
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[-_.]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\b\w/g, (value) => value.toUpperCase());
  }
}
