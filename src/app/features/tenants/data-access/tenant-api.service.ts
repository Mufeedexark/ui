import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { ApiResponse, PagedQueryRequest, PagedResult } from '../../../core/models/api-response.model';
import {
  ChangeTenantStatusRequest,
  CreateTenantRequest,
  Tenant,
  TenantAssignmentUser,
  UpdateTenantRequest
} from './tenant.models';

@Injectable({ providedIn: 'root' })
export class TenantApiService {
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

    return this.http.get<ApiResponse<PagedResult<Tenant>>>('/tenants', { params });
  }

  getById(id: number) {
    return this.http.get<ApiResponse<Tenant>>(`/tenants/${id}`);
  }

  getAssignmentUsers() {
    return this.http.get<ApiResponse<TenantAssignmentUser[]>>('/tenants/assignment-users');
  }

  create(payload: CreateTenantRequest) {
    return this.http.post<ApiResponse<Tenant>>('/tenants', payload);
  }

  update(id: number, payload: UpdateTenantRequest) {
    return this.http.put<ApiResponse<Tenant>>(`/tenants/${id}`, payload);
  }

  changeStatus(id: number, payload: ChangeTenantStatusRequest) {
    return this.http.patch<ApiResponse<Tenant>>(`/tenants/${id}/status`, payload);
  }
}
