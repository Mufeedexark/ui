import { SearchableSelectOption, SearchableSelectValue } from './searchable-select.component';

export interface LabeledSelectOption<TValue extends SearchableSelectValue = SearchableSelectValue> {
  value: TValue;
  label: string;
  hint?: string;
  searchText?: string;
  disabled?: boolean;
}

export function toSearchableSelectOptions<TValue extends SearchableSelectValue>(
  options: readonly LabeledSelectOption<TValue>[]
): SearchableSelectOption[] {
  return options.map((option) => ({
    value: option.value,
    label: option.label,
    hint: option.hint,
    searchText: option.searchText,
    disabled: option.disabled
  }));
}

export function createPageSizeOptions(values: readonly number[]): SearchableSelectOption[] {
  return values.map((value) => ({
    value,
    label: value === 0 ? 'No pagination' : `${value}`,
    searchText: value === 0 ? 'all no pagination' : `${value}`
  }));
}

export function mapSortOptionsToSearchableSelectOptions<TValue extends string>(
  options: readonly LabeledSelectOption<TValue>[]
): SearchableSelectOption[] {
  return options.map((option) => ({
    value: option.value,
    label: option.label,
    hint: option.hint,
    searchText: `${option.value} ${option.label} ${option.searchText ?? ''}`.trim(),
    disabled: option.disabled
  }));
}

export function createCountrySelectOptions<TCountry extends { id: number; name: string; currencyCode?: string | null }>(
  countries: readonly TCountry[],
  allLabel = 'All countries'
): SearchableSelectOption[] {
  return toSearchableSelectOptions([
    { value: null, label: allLabel, searchText: allLabel.toLowerCase() },
    ...countries.map((country) => ({
      value: country.id,
      label: country.name,
      hint: country.currencyCode || undefined,
      searchText: `${country.name} ${country.currencyCode ?? ''}`.trim()
    }))
  ]);
}

export function createCurrencyCodeOptions(currencyCodes: readonly string[], allLabel = 'All currencies'): SearchableSelectOption[] {
  return toSearchableSelectOptions([
    { value: '', label: allLabel, searchText: allLabel.toLowerCase() },
    ...currencyCodes.map((currencyCode) => ({
      value: currencyCode,
      label: currencyCode,
      searchText: currencyCode
    }))
  ]);
}
