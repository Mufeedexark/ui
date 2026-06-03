import { PagedResult } from '../../../core/models/api-response.model';
import {
  ScreenColumnDefinition,
  ScreenColumnPreference,
  ScreenGridPreference,
  ScreenSortOption
} from '../../../core/screen-preferences/screen-grid-preference.models';
import { createDefaultScreenGridPreference } from '../../../core/screen-preferences/screen-grid-preference.utils';

export type NotificationReminderCategory =
  | 'payment-due'
  | 'overdue'
  | 'trial-ending'
  | 'renewal-due'
  | 'amc-expiry'
  | 'server-cost-due'
  | 'support-charge-pending'
  | 'grace-ending';

export type NotificationReminderSeverity = 'critical' | 'high' | 'medium';

export interface NotificationReminderSummaryCategory {
  category: NotificationReminderCategory;
  label: string;
  defaultSeverity: NotificationReminderSeverity;
  count: number;
}

export interface NotificationReminderSummary {
  totalCount: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  categories: NotificationReminderSummaryCategory[];
}

export interface NotificationReminder {
  reminderKey: string;
  category: NotificationReminderCategory;
  categoryDisplayName: string;
  severity: NotificationReminderSeverity;
  title: string;
  message: string;
  recommendedReportKey: string;
  subscriptionId: number;
  subscriptionPublicId: string;
  tenantId: number;
  tenantName: string;
  productId: number;
  productName: string;
  planId: number;
  planName: string;
  instanceKey: string;
  status: string;
  targetDate: string;
  daysUntilTargetDate: number;
  agreedAmount: number;
  currency: string;
  isOverdue: boolean;
}

export const NOTIFICATIONS_SCREEN_KEY = 'notifications.list';

export type NotificationListColumnKey =
  | 'severity'
  | 'categoryDisplayName'
  | 'title'
  | 'tenantName'
  | 'subscriptionLabel'
  | 'targetDate'
  | 'daysUntilTargetDate'
  | 'status'
  | 'agreedAmount'
  | 'message';

export type NotificationListSortOption = 'targetDate' | 'severity' | 'tenantName' | 'amount' | 'category';
export type NotificationListColumnDefinition = ScreenColumnDefinition<NotificationListColumnKey>;
export type NotificationListColumnPreference = ScreenColumnPreference<NotificationListColumnKey>;
export type NotificationListGridPreference = ScreenGridPreference<NotificationListColumnKey, NotificationListSortOption>;

export const NOTIFICATION_LIST_SORT_OPTIONS: ScreenSortOption<NotificationListSortOption>[] = [
  { value: 'targetDate', label: 'Target date' },
  { value: 'severity', label: 'Severity' },
  { value: 'tenantName', label: 'Tenant' },
  { value: 'amount', label: 'Amount' },
  { value: 'category', label: 'Category' }
];

export const NOTIFICATION_LIST_COLUMN_DEFINITIONS: NotificationListColumnDefinition[] = [
  { key: 'severity', label: 'Severity', dataType: 'status', defaultVisible: true, defaultOrder: 10, defaultWidth: 120, sortKey: 'severity', isExportable: true, defaultExportEnabled: true },
  { key: 'categoryDisplayName', label: 'Category', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 150, sortKey: 'category', isExportable: true, defaultExportEnabled: true },
  { key: 'title', label: 'Title', dataType: 'text', defaultVisible: true, defaultOrder: 30, defaultWidth: 240, isExportable: true, defaultExportEnabled: true },
  { key: 'tenantName', label: 'Tenant', dataType: 'text', defaultVisible: true, defaultOrder: 40, defaultWidth: 180, sortKey: 'tenantName', isExportable: true, defaultExportEnabled: true },
  { key: 'subscriptionLabel', label: 'Subscription', dataType: 'text', defaultVisible: true, defaultOrder: 50, defaultWidth: 220, isExportable: true, defaultExportEnabled: true },
  { key: 'targetDate', label: 'Target Date', dataType: 'date', defaultVisible: true, defaultOrder: 60, defaultWidth: 150, sortKey: 'targetDate', isExportable: true, defaultExportEnabled: true },
  { key: 'daysUntilTargetDate', label: 'Days To Target', dataType: 'number', defaultVisible: false, defaultOrder: 70, defaultWidth: 130, sortKey: 'targetDate', isExportable: true, defaultExportEnabled: false },
  { key: 'status', label: 'Status', dataType: 'status', defaultVisible: true, defaultOrder: 80, defaultWidth: 130, isExportable: true, defaultExportEnabled: true },
  { key: 'agreedAmount', label: 'Amount', dataType: 'currency', defaultVisible: true, defaultOrder: 90, defaultWidth: 140, sortKey: 'amount', isExportable: true, defaultExportEnabled: true },
  { key: 'message', label: 'Message', dataType: 'text', defaultVisible: false, defaultOrder: 100, defaultWidth: 300, isExportable: true, defaultExportEnabled: false }
];

export function createDefaultNotificationListGridPreference(): NotificationListGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: NOTIFICATIONS_SCREEN_KEY,
    displayName: 'Notifications list',
    defaultSortBy: 'targetDate',
    pageSize: 12,
    columns: NOTIFICATION_LIST_COLUMN_DEFINITIONS
  });
}

export interface NotificationReminderQuery {
  pageNumber: number;
  pageSize: number;
  searchTerm?: string;
  category?: NotificationReminderCategory | '';
  severity?: NotificationReminderSeverity | '';
  sortBy?: string;
  sortDirection?: string;
}

export interface NotificationReminderResult extends PagedResult<NotificationReminder> {}
