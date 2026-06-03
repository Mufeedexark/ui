export const NO_PAGINATION_PAGE_SIZE = 0;

export function isPaginationDisabled(pageSize: number | null | undefined): boolean {
  return (pageSize ?? 0) === NO_PAGINATION_PAGE_SIZE;
}

export function getTotalPages(totalCount: number, pageSize: number | null | undefined): number {
  return isPaginationDisabled(pageSize) ? 1 : Math.max(1, Math.ceil(totalCount / Math.max(1, pageSize ?? 1)));
}

export function getPageRangeLabel(
  totalCount: number,
  pageNumber: number,
  pageSize: number | null | undefined,
  emptyLabel: string,
  allRowsLabel: string
): string {
  if (!totalCount) {
    return emptyLabel;
  }

  if (isPaginationDisabled(pageSize)) {
    return allRowsLabel.replace('{count}', `${totalCount}`);
  }

  const normalizedPageSize = Math.max(1, pageSize ?? 1);
  const start = (Math.max(1, pageNumber) - 1) * normalizedPageSize + 1;
  const end = Math.min(totalCount, Math.max(1, pageNumber) * normalizedPageSize);
  return `${start}-${end} of ${totalCount}`;
}
