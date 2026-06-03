import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { ApiResponse, PagedResult } from '../../../core/models/api-response.model';
import {
  NotificationReminder,
  NotificationReminderQuery,
  NotificationReminderSummary
} from './notifications.models';

@Injectable({ providedIn: 'root' })
export class NotificationsApiService {
  private readonly http = inject(HttpClient);

  getSummary() {
    return this.http.get<ApiResponse<NotificationReminderSummary>>('/notifications/summary');
  }

  getReminders(query: NotificationReminderQuery) {
    let params = new HttpParams()
      .set('pageNumber', query.pageNumber)
      .set('pageSize', query.pageSize);

    if (query.searchTerm?.trim()) {
      params = params.set('searchTerm', query.searchTerm.trim());
    }

    if (query.category?.trim()) {
      params = params.set('category', query.category.trim());
    }

    if (query.severity?.trim()) {
      params = params.set('severity', query.severity.trim());
    }

    if (query.sortBy?.trim()) {
      params = params.set('sortBy', query.sortBy.trim());
    }

    if (query.sortDirection?.trim()) {
      params = params.set('sortDirection', query.sortDirection.trim());
    }

    return this.http.get<ApiResponse<PagedResult<NotificationReminder>>>('/notifications/reminders', { params });
  }
}
