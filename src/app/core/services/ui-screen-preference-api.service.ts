import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { ApiResponse } from '../models/api-response.model';

export interface UIScreenColumnPreference {
  columnKey: string;
  label: string;
  dataType: string;
  isVisible: boolean;
  displayOrder: number;
  width?: number | null;
  isSortable: boolean;
  isFilterable: boolean;
  isExportable: boolean;
  isExportEnabled: boolean;
}

export interface UIScreenPreference {
  screenKey: string;
  displayName: string;
  pageSize: number;
  defaultSortBy?: string | null;
  defaultSortDirection?: string | null;
  columns: UIScreenColumnPreference[];
}

export interface UpdateUIScreenColumnPreferenceRequest {
  columnKey: string;
  isVisible: boolean;
  displayOrder: number;
  width?: number | null;
  isExportEnabled: boolean;
}

export interface UpdateUIScreenPreferenceRequest {
  pageSize?: number | null;
  defaultSortBy?: string | null;
  defaultSortDirection?: string | null;
  columns: UpdateUIScreenColumnPreferenceRequest[];
}

@Injectable({ providedIn: 'root' })
export class UIScreenPreferenceApiService {
  private readonly http = inject(HttpClient);

  getPreference(screenKey: string) {
    return this.http.get<ApiResponse<UIScreenPreference>>(`/ui/screens/${screenKey}/preferences`);
  }

  updatePreference(screenKey: string, payload: UpdateUIScreenPreferenceRequest) {
    return this.http.put<ApiResponse<UIScreenPreference>>(
      `/ui/screens/${screenKey}/preferences`,
      normalizeUpdatePreferenceRequest(payload)
    );
  }
}

function normalizeUpdatePreferenceRequest(
  payload: UpdateUIScreenPreferenceRequest
): UpdateUIScreenPreferenceRequest {
  return {
    pageSize: payload.pageSize ?? null,
    defaultSortBy: payload.defaultSortBy ?? null,
    defaultSortDirection: payload.defaultSortDirection ?? null,
    columns: (payload.columns ?? []).map((column) => ({
      ...column,
      width: normalizeColumnWidth(column.width)
    }))
  };
}

function normalizeColumnWidth(width: number | null | undefined) {
  if (width === null || width === undefined || !Number.isFinite(width)) {
    return null;
  }

  return Math.round(width);
}
