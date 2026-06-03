import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { ApiResponse, PagedResult } from '../../../core/models/api-response.model';
import {
  AmcExpiryReportQuery,
  AmcExpiryReportRow,
  AuditLogReportQuery,
  AuditLogReportRow,
  CollectionsReportQuery,
  CollectionsReportRow,
  FinancialSummaryReport,
  FinancialSummaryReportQuery,
  NearExpiryReportQuery,
  NearExpiryReportRow,
  PaymentDueReportQuery,
  PaymentDueReportRow,
  ReceivablesAgingReport,
  ReceivablesAgingReportQuery,
  RenewalDueReportQuery,
  RenewalDueReportRow,
  ServerCostDueReportQuery,
  ServerCostDueReportRow,
  SupportChargePendingReportQuery,
  SupportChargePendingReportRow,
  TenantListReportQuery,
  TenantListReportRow,
  TrialEndingReportQuery,
  TrialEndingReportRow
} from './reports.models';

@Injectable({ providedIn: 'root' })
export class ReportsApiService {
  private readonly http = inject(HttpClient);

  getPaymentDueSubscriptions(query: PaymentDueReportQuery) {
    let params = this.createPagedParams(query.pageNumber, query.pageSize, query.searchTerm, query.sortBy, query.sortDirection);
    if (query.overdueOnly) {
      params = params.set('overdueOnly', true);
    }

    params = this.appendCountryCurrencyParams(params, query.countryId, query.currencyCode);

    return this.http.get<ApiResponse<PagedResult<PaymentDueReportRow>>>('/reports/subscriptions/payment-due', { params });
  }

  getNearExpirySubscriptions(query: NearExpiryReportQuery) {
    let params = this.createPagedParams(query.pageNumber, query.pageSize, query.searchTerm, query.sortBy, query.sortDirection);
    if (query.days) {
      params = params.set('days', query.days);
    }

    params = this.appendCountryCurrencyParams(params, query.countryId, query.currencyCode);

    return this.http.get<ApiResponse<PagedResult<NearExpiryReportRow>>>('/reports/subscriptions/near-expiry', { params });
  }

  getTrialEndingSubscriptions(query: TrialEndingReportQuery) {
    let params = this.createPagedParams(query.pageNumber, query.pageSize, query.searchTerm, query.sortBy, query.sortDirection);
    if (query.days) {
      params = params.set('days', query.days);
    }

    return this.http.get<ApiResponse<PagedResult<TrialEndingReportRow>>>('/reports/subscriptions/trial-ending', { params });
  }

  getRenewalDueSubscriptions(query: RenewalDueReportQuery) {
    let params = this.createPagedParams(query.pageNumber, query.pageSize, query.searchTerm, query.sortBy, query.sortDirection);
    if (query.days) {
      params = params.set('days', query.days);
    }

    return this.http.get<ApiResponse<PagedResult<RenewalDueReportRow>>>('/reports/subscriptions/renewal-due', { params });
  }

  getAmcExpirySubscriptions(query: AmcExpiryReportQuery) {
    let params = this.createPagedParams(query.pageNumber, query.pageSize, query.searchTerm, query.sortBy, query.sortDirection);
    if (query.days) {
      params = params.set('days', query.days);
    }

    params = this.appendCountryCurrencyParams(params, query.countryId, query.currencyCode);

    return this.http.get<ApiResponse<PagedResult<AmcExpiryReportRow>>>('/reports/subscriptions/amc-expiry', { params });
  }

  getServerCostDueSubscriptions(query: ServerCostDueReportQuery) {
    let params = this.createPagedParams(query.pageNumber, query.pageSize, query.searchTerm, query.sortBy, query.sortDirection);
    if (query.days) {
      params = params.set('days', query.days);
    }

    params = this.appendCountryCurrencyParams(params, query.countryId, query.currencyCode);

    return this.http.get<ApiResponse<PagedResult<ServerCostDueReportRow>>>('/reports/subscriptions/server-cost-due', { params });
  }

  getFinancialSummary(query: FinancialSummaryReportQuery) {
    let params = new HttpParams();
    if (query.fromDate?.trim()) {
      params = params.set('fromDate', query.fromDate.trim());
    }

    if (query.toDate?.trim()) {
      params = params.set('toDate', query.toDate.trim());
    }

    params = this.appendCountryCurrencyParams(params, query.countryId, query.currencyCode);

    return this.http.get<ApiResponse<FinancialSummaryReport>>('/reports/finance/summary', { params });
  }

  getCollections(query: CollectionsReportQuery) {
    let params = this.createPagedParams(query.pageNumber, query.pageSize, query.searchTerm, query.sortBy, query.sortDirection);

    if (query.fromDate?.trim()) {
      params = params.set('fromDate', query.fromDate.trim());
    }

    if (query.toDate?.trim()) {
      params = params.set('toDate', query.toDate.trim());
    }

    if (query.status?.trim()) {
      params = params.set('status', query.status.trim());
    }

    if (query.paymentMode?.trim()) {
      params = params.set('paymentMode', query.paymentMode.trim());
    }

    return this.http.get<ApiResponse<PagedResult<CollectionsReportRow>>>('/reports/finance/collections', { params });
  }

  getReceivablesAging(query: ReceivablesAgingReportQuery) {
    const params = this.createPagedParams(query.pageNumber, query.pageSize, query.searchTerm, query.sortBy, query.sortDirection);
    return this.http.get<ApiResponse<ReceivablesAgingReport>>('/reports/finance/receivables-aging', { params });
  }

  getSupportChargePending(query: SupportChargePendingReportQuery) {
    let params = this.createPagedParams(query.pageNumber, query.pageSize, query.searchTerm, query.sortBy, query.sortDirection);
    params = this.appendCountryCurrencyParams(params, query.countryId, query.currencyCode);
    return this.http.get<ApiResponse<PagedResult<SupportChargePendingReportRow>>>('/reports/finance/support-charge-pending', { params });
  }

  getTenantList(query: TenantListReportQuery) {
    let params = this.createPagedParams(query.pageNumber, query.pageSize, query.searchTerm, query.sortBy, query.sortDirection);
    if (query.status?.trim()) {
      params = params.set('status', query.status.trim());
    }

    params = this.appendCountryCurrencyParams(params, query.countryId, query.currencyCode);

    return this.http.get<ApiResponse<PagedResult<TenantListReportRow>>>('/reports/tenants/list', { params });
  }

  getAuditLog(query: AuditLogReportQuery) {
    let params = this.createPagedParams(query.pageNumber, query.pageSize, query.searchTerm, query.sortBy, query.sortDirection);

    if (query.fromDate?.trim()) {
      params = params.set('fromDate', query.fromDate.trim());
    }

    if (query.toDate?.trim()) {
      params = params.set('toDate', query.toDate.trim());
    }

    if (query.entityName?.trim()) {
      params = params.set('entityName', query.entityName.trim());
    }

    if (query.actionName?.trim()) {
      params = params.set('actionName', query.actionName.trim());
    }

    if (query.performedBy?.trim()) {
      params = params.set('performedBy', query.performedBy.trim());
    }

    return this.http.get<ApiResponse<PagedResult<AuditLogReportRow>>>('/reports/system/audit-log', { params });
  }

  private createPagedParams(
    pageNumber: number,
    pageSize: number,
    searchTerm?: string,
    sortBy?: string,
    sortDirection?: string
  ) {
    let params = new HttpParams()
      .set('pageNumber', pageNumber)
      .set('pageSize', pageSize);

    if (searchTerm?.trim()) {
      params = params.set('searchTerm', searchTerm.trim());
    }

    if (sortBy?.trim()) {
      params = params.set('sortBy', sortBy.trim());
    }

    if (sortDirection?.trim()) {
      params = params.set('sortDirection', sortDirection.trim());
    }

    return params;
  }

  private appendCountryCurrencyParams(params: HttpParams, countryId?: number, currencyCode?: string) {
    let updated = params;

    if (countryId) {
      updated = updated.set('countryId', countryId);
    }

    if (currencyCode?.trim()) {
      updated = updated.set('currencyCode', currencyCode.trim());
    }

    return updated;
  }
}
