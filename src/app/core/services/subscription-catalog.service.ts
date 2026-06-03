import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';

import { ApiResponse, PagedResult } from '../models/api-response.model';

export interface SubscriptionLookupItem {
  id: number;
  subscriptionPublicId: string;
  tenantId: number;
  tenantName: string;
  productId: number;
  productCode: string;
  productName: string;
  planId: number;
  planCode: string;
  planName: string;
  commercialModel: string;
  supportCoverageMode: string;
  instanceKey: string;
  subscriptionKey: string;
  status: string;
  agreedAmount: number;
  currency: string;
  setupCostAmount?: number | null;
  amcAmount?: number | null;
  amcBillingCycle?: string | null;
  amcBillingCycleInMonths?: number | null;
  amcStartDate?: string | null;
  amcValidUntil?: string | null;
  firstAmcCycleIncluded: boolean;
  serverCostAmount?: number | null;
  serverCostBillingCycle?: string | null;
  serverCostBillingCycleInMonths?: number | null;
  serverCostNextDueDate?: string | null;
  startDate: string;
  currentPeriodStart?: string | null;
  currentPeriodEnd?: string | null;
  trialStart?: string | null;
  trialEnd?: string | null;
  graceUntil?: string | null;
  hasPlanChargeRecorded: boolean;
  hasSetupChargeRecorded: boolean;
  hasAmcPaymentRecorded: boolean;
  hasServerCostPaymentRecorded: boolean;
  isPlanChargeDue: boolean;
  isSetupChargeDue: boolean;
  isAmcChargeDue: boolean;
  isServerCostDue: boolean;
  hasAnyDueCharge: boolean;
  isActive: boolean;
  remarks?: string | null;
}

@Injectable({ providedIn: 'root' })
export class SubscriptionCatalogService {
  private readonly http = inject(HttpClient);

  getCollectableSubscriptions() {
    const params = new HttpParams()
      .set('pageNumber', 1)
      .set('pageSize', 200)
      .set('sortBy', 'tenantname')
      .set('sortDirection', 'asc');

    return this.http
      .get<ApiResponse<PagedResult<SubscriptionLookupItem>>>('/subscriptions', { params })
      .pipe(
        map((response) =>
          (response.data?.items ?? []).filter(
            (subscription) => subscription.status !== 'Cancelled' && subscription.hasAnyDueCharge
          )
        )
      );
  }
}
