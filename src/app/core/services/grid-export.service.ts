import { Injectable } from '@angular/core';

export interface CsvExportColumn<T> {
  header: string;
  value: (row: T) => string | number | boolean | null | undefined;
}

@Injectable({ providedIn: 'root' })
export class GridExportService {
  exportCsv<T>(options: {
    fileName: string;
    rows: readonly T[];
    columns: readonly CsvExportColumn<T>[];
  }) {
    const { rows, columns } = options;
    if (!rows.length || !columns.length || typeof window === 'undefined') {
      return 0;
    }

    const header = columns.map((column) => this.escapeCell(column.header)).join(',');
    const body = rows.map((row) =>
      columns
        .map((column) => this.escapeCell(this.formatValue(column.value(row))))
        .join(','));

    const csv = ['\uFEFF' + header, ...body].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');

    anchor.href = url;
    anchor.download = this.buildFileName(options.fileName);
    anchor.style.display = 'none';

    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => window.URL.revokeObjectURL(url), 0);

    return rows.length;
  }

  private buildFileName(fileName: string) {
    const normalized = fileName.trim().toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/-+/g, '-');
    const value = new Date();
    const stamp = [
      value.getFullYear(),
      `${value.getMonth() + 1}`.padStart(2, '0'),
      `${value.getDate()}`.padStart(2, '0')
    ].join('') + '-' + [
      `${value.getHours()}`.padStart(2, '0'),
      `${value.getMinutes()}`.padStart(2, '0'),
      `${value.getSeconds()}`.padStart(2, '0')
    ].join('');

    return `${normalized || 'export'}-${stamp}.csv`;
  }

  private formatValue(value: string | number | boolean | null | undefined) {
    if (value === null || value === undefined) {
      return '';
    }

    if (typeof value === 'boolean') {
      return value ? 'Yes' : 'No';
    }

    return `${value}`;
  }

  private escapeCell(value: string) {
    const normalized = value.replace(/\r?\n/g, ' ').trim();
    const escaped = normalized.replace(/"/g, '""');
    return `"${escaped}"`;
  }
}
