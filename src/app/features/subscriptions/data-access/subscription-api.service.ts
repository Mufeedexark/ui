import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { ApiResponse, PagedResult } from '../../../core/models/api-response.model';
import {
  ActivateTrialRequest,
  CancelSubscriptionRequest,
  CreateSubscriptionRequest,
  GenerateSubscriptionClientSettingsRequest,
  GenerateSubscriptionClientSettingsResponse,
  IssueSubscriptionSecretResponse,
  SubscriptionClientSecretResponse,
  SubscriptionClientSettingsDefaults,
  SubscriptionAnalysis,
  SubscriptionAnalysisLookupItem,
  SubscriptionAnalysisLookupQuery,
  SubscriptionPagedQuery,
  Subscription,
  SubscriptionConfiguration,
  UpdateSubscriptionRequest,
  UpsertSubscriptionConfigurationRequest
} from './subscription.models';

@Injectable({ providedIn: 'root' })
export class SubscriptionApiService {
  private readonly http = inject(HttpClient);

  getPaged(query: SubscriptionPagedQuery) {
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

    if (query.supportCoverageStatusFilter?.trim()) {
      params = params.set('supportCoverageStatusFilter', query.supportCoverageStatusFilter.trim());
    }

    return this.http.get<ApiResponse<PagedResult<Subscription>>>('/subscriptions', { params });
  }

  searchForAnalysis(query: SubscriptionAnalysisLookupQuery) {
    let params = new HttpParams()
      .set('pageNumber', query.pageNumber)
      .set('pageSize', query.pageSize);

    if (query.searchTerm?.trim()) {
      params = params.set('searchTerm', query.searchTerm.trim());
    }

    if (query.tenantId) {
      params = params.set('tenantId', query.tenantId);
    }

    if (query.productId) {
      params = params.set('productId', query.productId);
    }

    if (query.planId) {
      params = params.set('planId', query.planId);
    }

    return this.http.get<ApiResponse<PagedResult<SubscriptionAnalysisLookupItem>>>('/subscriptions/analysis/search', { params });
  }

  getAnalysis(id: number) {
    return this.http.get<ApiResponse<SubscriptionAnalysis>>(`/subscriptions/${id}/analysis`);
  }

  getById(id: number) {
    return this.http.get<ApiResponse<Subscription>>(`/subscriptions/${id}`);
  }

  getClientSettingsDefaults() {
    return this.http.get<ApiResponse<SubscriptionClientSettingsDefaults>>('/subscriptions/client-settings/defaults');
  }

  getStoredClientSecret(id: number) {
    return this.http.get<ApiResponse<SubscriptionClientSecretResponse>>(`/subscriptions/${id}/client-settings/secret`);
  }

  generateClientSettings(payload: GenerateSubscriptionClientSettingsRequest) {
    return this.http.post<ApiResponse<GenerateSubscriptionClientSettingsResponse>>(
      '/subscriptions/client-settings/generate',
      payload
    );
  }

  create(payload: CreateSubscriptionRequest) {
    return this.http.post<ApiResponse<IssueSubscriptionSecretResponse>>('/subscriptions', payload);
  }

  update(id: number, payload: UpdateSubscriptionRequest) {
    return this.http.put<ApiResponse<Subscription>>(`/subscriptions/${id}`, payload);
  }

  getConfiguration(id: number) {
    return this.http.get<ApiResponse<SubscriptionConfiguration>>(`/subscriptions/${id}/configuration`);
  }

  upsertConfiguration(id: number, payload: UpsertSubscriptionConfigurationRequest) {
    return this.http.put<ApiResponse<SubscriptionConfiguration>>(`/subscriptions/${id}/configuration`, payload);
  }

  reissueSecret(id: number) {
    return this.http.post<ApiResponse<IssueSubscriptionSecretResponse>>(`/subscriptions/${id}/reissue-secret`, {});
  }

  activateTrial(id: number, payload: ActivateTrialRequest) {
    return this.http.post<ApiResponse<Subscription>>(`/subscriptions/${id}/activate-trial`, payload);
  }

  cancel(id: number, payload: CancelSubscriptionRequest) {
    return this.http.post<ApiResponse<Subscription>>(`/subscriptions/${id}/cancel`, payload);
  }
}
