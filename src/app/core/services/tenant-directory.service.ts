import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';

import { ApiResponse, PagedResult } from '../models/api-response.model';

export interface TenantLookupItem {
  id: number;
  tenantPublicId: string;
  tenantName: string;
  legalName: string;
  contactPerson: string;
  email: string;
  phone: string;
  countryId: number;
  countryName: string;
  supportEngineerId?: number | null;
  supportEngineerName?: string | null;
  salesAccountManagerId?: number | null;
  salesAccountManagerName?: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  stateOrProvince: string;
  postalCode: string;
  status: string;
  notes?: string | null;
}

@Injectable({ providedIn: 'root' })
export class TenantDirectoryService {
  private readonly http = inject(HttpClient);

  getTenants() {
    const params = new HttpParams()
      .set('pageNumber', 1)
      .set('pageSize', 200)
      .set('sortBy', 'tenantname')
      .set('sortDirection', 'asc');

    return this.http
      .get<ApiResponse<PagedResult<TenantLookupItem>>>('/tenants', { params })
      .pipe(map((response) => response.data?.items ?? []));
  }
}
