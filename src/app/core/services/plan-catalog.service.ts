import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';

import { ApiResponse, PagedResult } from '../models/api-response.model';

export interface PlanCountryPriceLookupItem {
  countryId: number;
  countryName: string;
  price: number;
  currency: string;
  isActive: boolean;
}

export interface PlanLookupItem {
  id: number;
  planPublicId: string;
  productId: number;
  productName: string;
  planName: string;
  planCode: string;
  description?: string | null;
  billingCycle: string;
  billingCycleInMonths?: number | null;
  defaultPrice: number;
  defaultCurrency: string;
  gracePeriodDays: number;
  isActive: boolean;
  countryPrices: PlanCountryPriceLookupItem[];
}

@Injectable({ providedIn: 'root' })
export class PlanCatalogService {
  private readonly http = inject(HttpClient);

  getActivePlans() {
    const params = new HttpParams()
      .set('pageNumber', 1)
      .set('pageSize', 200)
      .set('sortBy', 'planname')
      .set('sortDirection', 'asc');

    return this.http
      .get<ApiResponse<PagedResult<PlanLookupItem>>>('/plans', { params })
      .pipe(map((response) => (response.data?.items ?? []).filter((plan) => plan.isActive)));
  }
}
