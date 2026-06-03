import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ControlValueAccessor, FormControl, NgControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

export type SearchableSelectValue = string | number | boolean | null;

export interface SearchableSelectOption {
  value: SearchableSelectValue;
  label: string;
  hint?: string;
  searchText?: string;
  disabled?: boolean;
}

@Component({
  selector: 'app-searchable-select',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <mat-form-field
      appearance="outline"
      class="app-searchable-select"
      [subscriptSizing]="subscriptSizing()"
    >
      <mat-label>{{ label() }}</mat-label>
      <mat-select
        [value]="value()"
        [disabled]="isDisabled()"
        [required]="required()"
        [placeholder]="placeholder()"
        panelClass="app-searchable-select-panel"
        (selectionChange)="selectValue($event.value)"
        (openedChange)="handleOpenedChange($event)"
      >
        <mat-select-trigger>{{ selectedOption()?.label ?? '' }}</mat-select-trigger>

        <mat-option class="app-searchable-select__search-option" disabled>
          <input
            matInput
            type="text"
            [formControl]="searchControl"
            [placeholder]="searchPlaceholder()"
            autocomplete="off"
            (click)="$event.stopPropagation()"
            (keydown)="$event.stopPropagation()"
          />
        </mat-option>

        @if (allowClear() && hasSelection()) {
          <mat-option [value]="resolvedClearValue()">{{ clearLabel() }}</mat-option>
        }

        @for (option of filteredOptions(); track trackByOption($index, option)) {
          <mat-option [value]="option.value" [disabled]="option.disabled">
            <span class="app-searchable-select__option">
              <span>{{ option.label }}</span>
              @if (option.hint) {
                <small>{{ option.hint }}</small>
              }
            </span>
          </mat-option>
        }

        @if (!filteredOptions().length) {
          <mat-option disabled>No matching records</mat-option>
        }
      </mat-select>

      @if (allowClear() && hasSelection() && !isDisabled()) {
        <button
          mat-icon-button
          matSuffix
          type="button"
          class="app-searchable-select__clear"
          aria-label="Clear selection"
          (click)="clearSelection($event)"
        >
          <span class="material-symbols-outlined">close</span>
        </button>
      }

      @if (hint()) {
        <mat-hint>{{ hint() }}</mat-hint>
      }
      @if (hasError()) {
        <mat-error>{{ errorText() || label() + ' is required.' }}</mat-error>
      }
    </mat-form-field>
  `,
  styles: [`
    :host {
      display: block;
      min-width: 0;
    }

    .app-searchable-select {
      width: 100%;
    }

    .app-searchable-select__option {
      display: grid;
      gap: 0.1rem;
      min-width: 0;
    }

    .app-searchable-select__option small {
      color: var(--text-muted);
      font-size: 0.72rem;
      line-height: 1.25;
    }

    .app-searchable-select__clear {
      width: 1.8rem;
      height: 1.8rem;
      margin-right: 1.2rem;
      color: var(--text-muted);
    }

    .app-searchable-select__clear .material-symbols-outlined {
      font-size: 1rem;
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SearchableSelectComponent implements ControlValueAccessor {
  private readonly destroyRef = inject(DestroyRef);
  private readonly ngControl = inject(NgControl, { optional: true, self: true });

  readonly label = input('');
  readonly placeholder = input('');
  readonly searchPlaceholder = input('Search...');
  readonly hint = input('');
  readonly errorText = input('');
  readonly required = input(false);
  readonly disabled = input(false);
  readonly allowClear = input(true);
  readonly clearLabel = input('Clear selection');
  readonly clearValue = input<SearchableSelectValue | undefined>(undefined);
  readonly subscriptSizing = input<'fixed' | 'dynamic'>('fixed');
  readonly options = input<SearchableSelectOption[]>([]);

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly searchTerm = signal('');
  protected readonly value = signal<SearchableSelectValue>(null);
  private readonly formDisabled = signal(false);
  protected readonly isDisabled = computed(() => this.formDisabled() || this.disabled());
  protected readonly selectedOption = computed(() =>
    this.options().find((option) => option.value === this.value()) ?? null
  );
  protected readonly resolvedClearValue = computed<SearchableSelectValue>(() => {
    const explicit = this.clearValue();
    if (explicit !== undefined) {
      return explicit;
    }

    const options = this.options();
    if (options.some((option) => option.value === null)) {
      return null;
    }

    if (options.some((option) => option.value === 0)) {
      return 0;
    }

    const values = options
      .map((option) => option.value)
      .filter((value): value is Exclude<SearchableSelectValue, null> => value !== null);

    if (typeof this.value() === 'number' || values.every((value) => typeof value === 'number')) {
      return 0;
    }

    if (options.some((option) => option.value === '')) {
      return '';
    }

    if (typeof this.value() === 'string' || values.every((value) => typeof value === 'string')) {
      return '';
    }

    return null;
  });
  protected readonly hasSelection = computed(() => {
    const currentValue = this.value();
    if (currentValue === null || currentValue === undefined) {
      return false;
    }

    return !Object.is(currentValue, this.resolvedClearValue());
  });
  protected readonly filteredOptions = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const options = this.options();

    if (!search) {
      return options;
    }

    return options.filter((option) => {
      const text = `${option.label} ${option.hint ?? ''} ${option.searchText ?? ''}`.toLowerCase();
      return text.includes(search);
    });
  });

  private onChange: (value: SearchableSelectValue) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  constructor() {
    if (this.ngControl) {
      this.ngControl.valueAccessor = this;
    }

    this.searchControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.searchTerm.set(value));
  }

  writeValue(value: SearchableSelectValue): void {
    this.value.set(value);
  }

  registerOnChange(fn: (value: SearchableSelectValue) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.formDisabled.set(isDisabled);
  }

  protected selectValue(value: SearchableSelectValue) {
    this.value.set(value);
    this.onChange(value);
    this.onTouched();
  }

  protected handleOpenedChange(opened: boolean) {
    if (opened) {
      this.searchControl.setValue('', { emitEvent: false });
      this.searchTerm.set('');
      return;
    }

    this.onTouched();
  }

  protected hasError() {
    const control = this.ngControl?.control;
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  protected trackByOption(_index: number, option: SearchableSelectOption) {
    return `${option.value}`;
  }

  protected clearSelection(event: Event) {
    event.preventDefault();
    event.stopPropagation();
    const clearedValue = this.resolvedClearValue();
    this.value.set(clearedValue);
    this.onChange(clearedValue);
    this.onTouched();
  }
}
