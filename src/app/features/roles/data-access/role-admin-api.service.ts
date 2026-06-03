import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { PermissionDefinition, RoleEditorFormValue, RoleSummary, toRoleRequest } from '../../../core/auth/authorization.models';
import { ApiResponse } from '../../../core/models/api-response.model';

@Injectable({ providedIn: 'root' })
export class RoleAdminApiService {
  private readonly http = inject(HttpClient);

  getRoles() {
    return this.http.get<ApiResponse<RoleSummary[]>>('/roles');
  }

  getPermissions() {
    return this.http.get<ApiResponse<PermissionDefinition[]>>('/roles/permissions');
  }

  createRole(payload: RoleEditorFormValue) {
    return this.http.post<ApiResponse<RoleSummary>>('/roles', toRoleRequest(payload));
  }

  updateRole(id: number, payload: RoleEditorFormValue) {
    return this.http.put<ApiResponse<RoleSummary>>(`/roles/${id}`, toRoleRequest(payload));
  }

  changeStatus(id: number, isActive: boolean) {
    return this.http.patch<ApiResponse<RoleSummary>>(`/roles/${id}/status`, { isActive });
  }

  deleteRole(id: number) {
    return this.http.delete<ApiResponse<string>>(`/roles/${id}`);
  }
}
