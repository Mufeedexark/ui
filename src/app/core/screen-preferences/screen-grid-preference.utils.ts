import {
  UIScreenPreference,
  UpdateUIScreenPreferenceRequest
} from '../services/ui-screen-preference-api.service';
import {
  ScreenColumnDefinition,
  ScreenColumnPreference,
  ScreenGridPreference,
  ScreenGridPreferenceFormValue,
  ScreenSortOption
} from './screen-grid-preference.models';

export function createDefaultScreenGridPreference<TKey extends string, TSort extends string>(options: {
  screenKey: string;
  displayName: string;
  defaultSortBy: TSort;
  columns: readonly ScreenColumnDefinition<TKey>[];
  pageSize?: number;
}): ScreenGridPreference<TKey, TSort> {
  return {
    screenKey: options.screenKey,
    displayName: options.displayName,
    pageSize: options.pageSize ?? 10,
    defaultSortBy: options.defaultSortBy,
    columns: options.columns.map((column) => ({
      columnKey: column.key,
      label: column.label,
      dataType: column.dataType,
      isVisible: column.defaultVisible,
      displayOrder: column.defaultOrder,
      width: column.defaultWidth,
      sortKey: column.sortKey ?? null,
      isSortable: column.isSortable ?? !!column.sortKey,
      isExportable: column.isExportable,
      isExportEnabled: column.isExportable && column.defaultExportEnabled
    }))
  };
}

export function mapApiScreenPreference<TKey extends string, TSort extends string>(
  preference: UIScreenPreference | null | undefined,
  defaults: ScreenGridPreference<TKey, TSort>,
  sortOptions: readonly ScreenSortOption<TSort>[]
): ScreenGridPreference<TKey, TSort> {
  if (!preference) {
    return cloneScreenPreference(defaults);
  }

  const allowedSortValues = new Set(sortOptions.map((option) => option.value));
  const defaultColumns = defaults.columns.reduce<Record<string, ScreenColumnPreference<TKey>>>((lookup, column) => {
    lookup[column.columnKey] = column;
    return lookup;
  }, {});
  const mappedColumnKeys = new Set<string>();
  const mappedColumns = preference.columns
    .reduce<ScreenColumnPreference<TKey>[]>((result, column) => {
      const fallback = defaultColumns[column.columnKey];
      if (!fallback) {
        return result;
      }

      mappedColumnKeys.add(fallback.columnKey);
      result.push({
        columnKey: fallback.columnKey,
        label: column.label || fallback.label,
        dataType: fallback.dataType,
        isVisible: column.isVisible,
        displayOrder: column.displayOrder,
        width: column.width ?? fallback.width,
        sortKey: fallback.sortKey ?? null,
        isSortable: fallback.isSortable,
        isExportable: column.isExportable,
        isExportEnabled: column.isExportable && column.isExportEnabled
      });
      return result;
    }, []);

  const missingDefaultColumns = defaults.columns
    .filter((column) => !mappedColumnKeys.has(column.columnKey))
    .map((column) => ({ ...column }));

  return {
    screenKey: preference.screenKey,
    displayName: preference.displayName,
    pageSize: preference.pageSize ?? defaults.pageSize,
    defaultSortBy: allowedSortValues.has(preference.defaultSortBy as TSort)
      ? (preference.defaultSortBy as TSort)
      : defaults.defaultSortBy,
    columns: [...mappedColumns, ...missingDefaultColumns]
      .sort((left, right) => left.displayOrder - right.displayOrder)
  };
}

export function toUpdateScreenPreferenceRequest<TKey extends string, TSort extends string>(
  value: ScreenGridPreferenceFormValue<TKey, TSort>
): UpdateUIScreenPreferenceRequest {
  return {
    pageSize: value.pageSize,
    defaultSortBy: value.defaultSortBy,
    defaultSortDirection: 'asc',
    columns: value.columns.map((column, index) => ({
      columnKey: column.columnKey,
      isVisible: column.isVisible,
      displayOrder: (index + 1) * 10,
      width: normalizeColumnWidth(column.width),
      isExportEnabled: column.isExportEnabled
    }))
  };
}

export function cloneScreenPreference<TKey extends string, TSort extends string>(
  preference: ScreenGridPreference<TKey, TSort>
): ScreenGridPreference<TKey, TSort> {
  return {
    ...preference,
    columns: preference.columns
      .map((column) => ({ ...column }))
      .sort((left, right) => left.displayOrder - right.displayOrder)
  };
}

function normalizeColumnWidth(width: number | null | undefined) {
  if (width === null || width === undefined || !Number.isFinite(width)) {
    return null;
  }

  return Math.round(width);
}
