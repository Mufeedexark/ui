import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { ApiResponse, PagedQueryRequest, PagedResult } from '../../../core/models/api-response.model';
import {
  AssignSupportTicketRequest,
  ChangeSupportTicketStatusRequest,
  CreateSupportTicketRequest,
  RecordSupportTicketPaymentRequest,
  SupportTicket,
  SupportTicketEligibility,
  UpdateSupportTicketRequest
} from './support-ticket.models';

@Injectable({ providedIn: 'root' })
export class SupportTicketApiService {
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

    return this.http.get<ApiResponse<PagedResult<SupportTicket>>>('/support-tickets', { params });
  }

  getById(id: number) {
    return this.http.get<ApiResponse<SupportTicket>>(`/support-tickets/${id}`);
  }

  getEligibility(subscriptionId: number) {
    const params = new HttpParams().set('subscriptionId', subscriptionId);
    return this.http.get<ApiResponse<SupportTicketEligibility>>('/support-tickets/eligibility', { params });
  }

  create(payload: CreateSupportTicketRequest) {
    return this.http.post<ApiResponse<SupportTicket>>('/support-tickets', payload);
  }

  update(id: number, payload: UpdateSupportTicketRequest) {
    return this.http.put<ApiResponse<SupportTicket>>(`/support-tickets/${id}`, payload);
  }

  assign(id: number, payload: AssignSupportTicketRequest) {
    return this.http.patch<ApiResponse<SupportTicket>>(`/support-tickets/${id}/assignment`, payload);
  }

  changeStatus(id: number, payload: ChangeSupportTicketStatusRequest) {
    return this.http.patch<ApiResponse<SupportTicket>>(`/support-tickets/${id}/status`, payload);
  }

  recordPayment(id: number, payload: RecordSupportTicketPaymentRequest) {
    return this.http.post<ApiResponse<SupportTicket>>(`/support-tickets/${id}/payment`, payload);
  }
}
