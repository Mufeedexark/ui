import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { RoleOption } from '../../../core/auth/authorization.models';
import { ApiResponse, PagedQueryRequest, PagedResult } from '../../../core/models/api-response.model';
import { AdminUser } from './user-admin.models';

@Injectable({ providedIn: 'root' })
export class UserAdminApiService {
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

    return this.http.get<ApiResponse<PagedResult<AdminUser>>>('/users', { params });
  }

  getAssignableRoles() {
    return this.http.get<ApiResponse<RoleOption[]>>('/roles/active');
  }

  updateRole(id: number, roleId: number) {
    return this.http.patch<ApiResponse<AdminUser>>(`/users/${id}/role`, { roleId });
  }

  changeStatus(id: number, isActive: boolean) {
    return this.http.patch<ApiResponse<AdminUser>>(`/users/${id}/status`, { isActive });
  }
}
