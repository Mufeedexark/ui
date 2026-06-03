import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { ApiResponse, PagedQueryRequest, PagedResult } from '../../../core/models/api-response.model';
import {
  CreatePlanRequest,
  Plan,
  UpdatePlanRequest,
  UpsertPlanCountryPricingRequest
} from './plan.models';

@Injectable({ providedIn: 'root' })
export class PlanApiService {
  private readonly http = inject(HttpClient);

  getPaged(query: PagedQueryRequest) {
    let params = new HttpParams()
      .set('pageNumber', query.pageNumber)
      .set('pageSize', query.pageSize);

    if (query.searchTerm?.trim()) {
      params = params.set('searchTerm', query.searchTerm.trim());
    }

    if (query.sortBy?.trim()) {
      params = params.set('sortBy', query.sortBy.trim());
    }

    if (query.sortDirection?.trim()) {
      params = params.set('sortDirection', query.sortDirection.trim());
    }

    return this.http.get<ApiResponse<PagedResult<Plan>>>('/plans', { params });
  }

  create(payload: CreatePlanRequest) {
    return this.http.post<ApiResponse<Plan>>('/plans', payload);
  }

  update(id: number, payload: UpdatePlanRequest) {
    return this.http.put<ApiResponse<Plan>>(`/plans/${id}`, payload);
  }

  upsertCountryPricing(id: number, payload: UpsertPlanCountryPricingRequest) {
    return this.http.put<ApiResponse<Plan>>(`/plans/${id}/country-pricing`, payload);
  }
}
