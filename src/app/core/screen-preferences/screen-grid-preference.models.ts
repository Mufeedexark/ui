export type ScreenColumnDataType = 'text' | 'status' | 'currency' | 'date' | 'datetime' | 'boolean' | 'number';

export interface ScreenSortOption<TSort extends string = string> {
  value: TSort;
  label: string;
}

export interface ScreenColumnDefinition<TKey extends string = string> {
  key: TKey;
  label: string;
  dataType: ScreenColumnDataType;
  defaultVisible: boolean;
  defaultOrder: number;
  defaultWidth: number;
  sortKey?: string | null;
  isSortable?: boolean;
  isExportable: boolean;
  defaultExportEnabled: boolean;
}

export interface ScreenColumnPreference<TKey extends string = string> {
  columnKey: TKey;
  label: string;
  dataType: ScreenColumnDataType;
  isVisible: boolean;
  displayOrder: number;
  width?: number | null;
  sortKey?: string | null;
  isSortable: boolean;
  isExportable: boolean;
  isExportEnabled: boolean;
}

export interface ScreenGridPreference<TKey extends string = string, TSort extends string = string> {
  screenKey: string;
  displayName: string;
  pageSize: number;
  defaultSortBy: TSort;
  columns: ScreenColumnPreference<TKey>[];
}

export interface ScreenGridPreferenceFormValue<TKey extends string = string, TSort extends string = string> {
  pageSize: number;
  defaultSortBy: TSort;
  columns: ScreenColumnPreference<TKey>[];
}
