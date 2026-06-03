import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { HttpParams } from '@angular/common/http';

import { ApiResponse } from '../../../core/models/api-response.model';
import { DashboardSummary, DashboardSummaryQuery } from './dashboard.models';

@Injectable({ providedIn: 'root' })
export class DashboardApiService {
  private readonly http = inject(HttpClient);

  getSummary(query: DashboardSummaryQuery = {}) {
    let params = new HttpParams();

    if (query.countryId) {
      params = params.set('countryId', query.countryId);
    }

    if (query.currencyCode?.trim()) {
      params = params.set('currencyCode', query.currencyCode.trim());
    }

    return this.http.get<ApiResponse<DashboardSummary>>('/dashboard/summary', { params });
  }
}
