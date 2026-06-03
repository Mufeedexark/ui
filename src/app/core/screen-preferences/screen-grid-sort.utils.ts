import { ScreenColumnPreference } from './screen-grid-preference.models';

export type GridSortDirection = 'asc' | 'desc';

export function getColumnSortKey<TSort extends string>(
  column: Pick<ScreenColumnPreference, 'isSortable' | 'sortKey'>
): TSort | null {
  return column.isSortable && column.sortKey ? (column.sortKey as TSort) : null;
}

export function getNextGridSortDirection(
  currentSortBy: string,
  columnSortBy: string,
  currentDirection: GridSortDirection,
  defaultDirection: GridSortDirection = 'asc'
): GridSortDirection {
  if (currentSortBy !== columnSortBy) {
    return defaultDirection;
  }

  return currentDirection === 'asc' ? 'desc' : 'asc';
}

export function isGridColumnSorted(
  column: Pick<ScreenColumnPreference, 'isSortable' | 'sortKey'>,
  currentSortBy: string
) {
  return !!column.isSortable && !!column.sortKey && column.sortKey === currentSortBy;
}
