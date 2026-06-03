import { PagedResult } from '../../../core/models/api-response.model';
import { AmountByCurrency } from '../../../core/models/amount-by-currency.model';
import {
  ScreenColumnDefinition,
  ScreenColumnPreference,
  ScreenGridPreference,
  ScreenSortOption
} from '../../../core/screen-preferences/screen-grid-preference.models';
import { createDefaultScreenGridPreference } from '../../../core/screen-preferences/screen-grid-preference.utils';

export interface PaymentDueReportRow {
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
  agreedAmount: number;
  currency: string;
  startDate: string;
  dueDate: string;
  currentPeriodEnd?: string | null;
  trialEnd?: string | null;
  graceUntil?: string | null;
  daysUntilDue: number;
  isOverdue: boolean;
}

export interface NearExpiryReportRow {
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
  agreedAmount: number;
  currency: string;
  expiryDate: string;
  currentPeriodEnd?: string | null;
  trialEnd?: string | null;
  graceUntil?: string | null;
  daysUntilExpiry: number;
}

export interface TrialEndingReportRow {
  subscriptionId: number;
  subscriptionPublicId: string;
  tenantId: number;
  tenantName: string;
  productId: number;
  productName: string;
  planId: number;
  planName: string;
  instanceKey: string;
  agreedAmount: number;
  currency: string;
  trialStart: string;
  trialEnd: string;
  daysUntilTrialEnd: number;
}

export interface RenewalDueReportRow {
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
  agreedAmount: number;
  currency: string;
  dueDate: string;
  currentPeriodEnd?: string | null;
  graceUntil?: string | null;
  daysUntilRenewal: number;
}

export interface AmcExpiryReportRow {
  subscriptionId: number;
  subscriptionPublicId: string;
  tenantId: number;
  tenantName: string;
  productId: number;
  productName: string;
  planId: number;
  planName: string;
  instanceKey: string;
  subscriptionStatus: string;
  supportCoverageMode: string;
  amcAmount: number;
  currency: string;
  billingCycle: string;
  amcStartDate?: string | null;
  amcValidUntil: string;
  daysUntilExpiry: number;
}

export interface ServerCostDueReportRow {
  subscriptionId: number;
  subscriptionPublicId: string;
  tenantId: number;
  tenantName: string;
  productId: number;
  productName: string;
  planId: number;
  planName: string;
  instanceKey: string;
  subscriptionStatus: string;
  hostingMode: string;
  serverCostAmount: number;
  currency: string;
  billingCycle: string;
  serverCostNextDueDate: string;
  daysUntilDue: number;
}

export interface FinancialBreakdownItem {
  label: string;
  count: number;
  amount: number;
  amountsByCurrency: AmountByCurrency[];
}

export interface FinancialSummaryReport {
  fromDate: string;
  toDate: string;
  paymentRecordCount: number;
  confirmedPaymentCount: number;
  confirmedCollectionsAmount: number;
  confirmedCollectionsByCurrency: AmountByCurrency[];
  firstPaymentCount: number;
  renewalPaymentCount: number;
  outstandingReceivablesAmount: number;
  outstandingReceivablesByCurrency: AmountByCurrency[];
  averageConfirmedCollectionAmount: number;
  averageConfirmedCollectionByCurrency: AmountByCurrency[];
  paymentModeBreakdown: FinancialBreakdownItem[];
  paymentStatusBreakdown: FinancialBreakdownItem[];
}

export interface CollectionsReportRow {
  paymentId: number;
  paymentPublicId: string;
  subscriptionId: number;
  subscriptionPublicId: string;
  tenantId: number;
  tenantName: string;
  productName: string;
  planName: string;
  instanceKey: string;
  paymentPurpose: string;
  amount: number;
  currency: string;
  paymentDateUtc: string;
  paymentMode: string;
  status: string;
  referenceNumber: string;
  collectedBy: string;
  isRenewalPayment: boolean;
}

export interface ReceivablesAgingReportRow {
  tenantId: number;
  tenantPublicId: string;
  tenantName: string;
  countryName: string;
  outstandingSubscriptionCount: number;
  currentAmount: number;
  days0To30Amount: number;
  days31To60Amount: number;
  days61To90Amount: number;
  days90PlusAmount: number;
  totalOutstandingAmount: number;
  maxDaysPastDue: number;
}

export interface ReceivablesAgingReport {
  tenantCount: number;
  outstandingSubscriptionCount: number;
  totalOutstandingAmount: number;
  currentAmount: number;
  days0To30Amount: number;
  days31To60Amount: number;
  days61To90Amount: number;
  days90PlusAmount: number;
  rows: PagedResult<ReceivablesAgingReportRow>;
}

export interface TenantListReportRow {
  tenantId: number;
  tenantPublicId: string;
  tenantName: string;
  legalName: string;
  contactPerson: string;
  email: string;
  phone: string;
  countryId: number;
  countryName: string;
  status: string;
  subscriptionCount: number;
  activeSubscriptionCount: number;
  paymentPendingSubscriptionCount: number;
  outstandingReceivablesAmount: number;
  outstandingReceivablesByCurrency: AmountByCurrency[];
  lastPaymentDateUtc?: string | null;
}

export interface SupportChargePendingReportRow {
  supportTicketId: number;
  supportTicketPublicId: string;
  ticketNumber: string;
  tenantId: number;
  tenantName: string;
  subscriptionId: number;
  subscriptionPublicId: string;
  productName: string;
  planName: string;
  instanceKey: string;
  title: string;
  priority: string;
  status: string;
  chargeReason: string;
  chargeAmount: number;
  currency: string;
  assignedToUserName: string;
  createdAtUtc: string;
  daysWaiting: number;
}

export interface AuditLogReportRow {
  auditLogId: number;
  createdAtUtc: string;
  entityName: string;
  actionName: string;
  entityId: string;
  performedBy: string;
  correlationId?: string | null;
  changesJson?: string | null;
  metadataJson?: string | null;
}

export const PAYMENT_DUE_REPORT_SCREEN_KEY = 'reports.subscriptions.payment-due';
export const NEAR_EXPIRY_REPORT_SCREEN_KEY = 'reports.subscriptions.near-expiry';
export const TRIAL_ENDING_REPORT_SCREEN_KEY = 'reports.subscriptions.trial-ending';
export const RENEWAL_DUE_REPORT_SCREEN_KEY = 'reports.subscriptions.renewal-due';
export const AMC_EXPIRY_REPORT_SCREEN_KEY = 'reports.subscriptions.amc-expiry';
export const SERVER_COST_DUE_REPORT_SCREEN_KEY = 'reports.subscriptions.server-cost-due';
export const COLLECTIONS_REPORT_SCREEN_KEY = 'reports.finance.collections';
export const RECEIVABLES_AGING_REPORT_SCREEN_KEY = 'reports.finance.receivables-aging';
export const SUPPORT_CHARGE_PENDING_REPORT_SCREEN_KEY = 'reports.finance.support-charge-pending';
export const TENANT_LIST_REPORT_SCREEN_KEY = 'reports.tenants.list';
export const AUDIT_LOG_REPORT_SCREEN_KEY = 'reports.system.audit-log';

export type PaymentDueReportColumnKey =
  | 'productPlan'
  | 'tenantName'
  | 'dueDate'
  | 'daysUntilDue'
  | 'accessWindow'
  | 'status'
  | 'agreedAmount'
  | 'currency'
  | 'instanceKey'
  | 'trialEnd'
  | 'graceUntil';

export type NearExpiryReportColumnKey =
  | 'productPlan'
  | 'tenantName'
  | 'expiryDate'
  | 'daysUntilExpiry'
  | 'accessWindow'
  | 'status'
  | 'agreedAmount'
  | 'currency'
  | 'instanceKey'
  | 'trialEnd'
  | 'graceUntil';

export type TrialEndingReportColumnKey =
  | 'tenantName'
  | 'productName'
  | 'planName'
  | 'instanceKey'
  | 'trialStart'
  | 'trialEnd'
  | 'daysUntilTrialEnd'
  | 'agreedAmount'
  | 'currency';

export type RenewalDueReportColumnKey =
  | 'tenantName'
  | 'productName'
  | 'planName'
  | 'instanceKey'
  | 'dueDate'
  | 'daysUntilRenewal'
  | 'currentPeriodEnd'
  | 'graceUntil'
  | 'status'
  | 'agreedAmount'
  | 'currency';

export type AmcExpiryReportColumnKey =
  | 'tenantName'
  | 'productName'
  | 'planName'
  | 'instanceKey'
  | 'amcValidUntil'
  | 'daysUntilExpiry'
  | 'amcAmount'
  | 'currency'
  | 'billingCycle'
  | 'supportCoverageMode'
  | 'subscriptionStatus'
  | 'amcStartDate';

export type ServerCostDueReportColumnKey =
  | 'tenantName'
  | 'productName'
  | 'planName'
  | 'instanceKey'
  | 'serverCostNextDueDate'
  | 'daysUntilDue'
  | 'serverCostAmount'
  | 'currency'
  | 'hostingMode'
  | 'billingCycle'
  | 'subscriptionStatus';

export type CollectionsReportColumnKey =
  | 'tenantName'
  | 'productName'
  | 'planName'
  | 'instanceKey'
  | 'paymentPurpose'
  | 'amount'
  | 'currency'
  | 'paymentDateUtc'
  | 'paymentMode'
  | 'status'
  | 'referenceNumber'
  | 'collectedBy'
  | 'isRenewalPayment';

export type ReceivablesAgingReportColumnKey =
  | 'tenantName'
  | 'countryName'
  | 'outstandingSubscriptionCount'
  | 'currentAmount'
  | 'days0To30Amount'
  | 'days31To60Amount'
  | 'days61To90Amount'
  | 'days90PlusAmount'
  | 'totalOutstandingAmount'
  | 'maxDaysPastDue';

export type TenantListReportColumnKey =
  | 'tenantName'
  | 'legalName'
  | 'contactPerson'
  | 'email'
  | 'phone'
  | 'countryName'
  | 'status'
  | 'subscriptionCount'
  | 'activeSubscriptionCount'
  | 'paymentPendingSubscriptionCount'
  | 'outstandingReceivablesAmount'
  | 'lastPaymentDateUtc';

export type SupportChargePendingReportColumnKey =
  | 'ticketNumber'
  | 'tenantName'
  | 'productName'
  | 'planName'
  | 'instanceKey'
  | 'title'
  | 'priority'
  | 'assignedToUserName'
  | 'chargeReason'
  | 'chargeAmount'
  | 'currency'
  | 'createdAtUtc'
  | 'daysWaiting'
  | 'status';

export type AuditLogReportColumnKey =
  | 'createdAtUtc'
  | 'entityName'
  | 'actionName'
  | 'entityId'
  | 'performedBy'
  | 'correlationId'
  | 'changesJson'
  | 'metadataJson';

export type PaymentDueReportSortOption = 'dueDate' | 'tenantName' | 'amount' | 'status';
export type NearExpiryReportSortOption = 'expiryDate' | 'tenantName' | 'amount' | 'status';
export type TrialEndingReportSortOption = 'trialEnd' | 'tenantName' | 'amount';
export type RenewalDueReportSortOption = 'dueDate' | 'tenantName' | 'amount' | 'status';
export type AmcExpiryReportSortOption = 'amcValidUntil' | 'tenantName' | 'amount' | 'subscriptionStatus';
export type ServerCostDueReportSortOption = 'serverCostNextDueDate' | 'tenantName' | 'amount' | 'hostingMode';
export type CollectionsReportSortOption =
  | 'paymentDateUtc'
  | 'tenantName'
  | 'paymentPurpose'
  | 'amount'
  | 'paymentMode'
  | 'status';
export type ReceivablesAgingReportSortOption =
  | 'totalOutstandingAmount'
  | 'maxDaysPastDue'
  | 'outstandingSubscriptionCount'
  | 'tenantName'
  | 'countryName';
export type TenantListReportSortOption =
  | 'tenantName'
  | 'countryName'
  | 'status'
  | 'subscriptionCount'
  | 'outstandingAmount'
  | 'lastPaymentDateUtc';
export type SupportChargePendingReportSortOption =
  | 'createdAtUtc'
  | 'tenantName'
  | 'amount'
  | 'priority'
  | 'assignedToUserName';
export type AuditLogReportSortOption = 'createdAtUtc' | 'entityName' | 'actionName' | 'performedBy';

export type PaymentDueReportColumnDefinition = ScreenColumnDefinition<PaymentDueReportColumnKey>;
export type NearExpiryReportColumnDefinition = ScreenColumnDefinition<NearExpiryReportColumnKey>;
export type TrialEndingReportColumnDefinition = ScreenColumnDefinition<TrialEndingReportColumnKey>;
export type RenewalDueReportColumnDefinition = ScreenColumnDefinition<RenewalDueReportColumnKey>;
export type AmcExpiryReportColumnDefinition = ScreenColumnDefinition<AmcExpiryReportColumnKey>;
export type ServerCostDueReportColumnDefinition = ScreenColumnDefinition<ServerCostDueReportColumnKey>;
export type CollectionsReportColumnDefinition = ScreenColumnDefinition<CollectionsReportColumnKey>;
export type ReceivablesAgingReportColumnDefinition = ScreenColumnDefinition<ReceivablesAgingReportColumnKey>;
export type TenantListReportColumnDefinition = ScreenColumnDefinition<TenantListReportColumnKey>;
export type SupportChargePendingReportColumnDefinition = ScreenColumnDefinition<SupportChargePendingReportColumnKey>;
export type AuditLogReportColumnDefinition = ScreenColumnDefinition<AuditLogReportColumnKey>;

export type PaymentDueReportColumnPreference = ScreenColumnPreference<PaymentDueReportColumnKey>;
export type NearExpiryReportColumnPreference = ScreenColumnPreference<NearExpiryReportColumnKey>;
export type TrialEndingReportColumnPreference = ScreenColumnPreference<TrialEndingReportColumnKey>;
export type RenewalDueReportColumnPreference = ScreenColumnPreference<RenewalDueReportColumnKey>;
export type AmcExpiryReportColumnPreference = ScreenColumnPreference<AmcExpiryReportColumnKey>;
export type ServerCostDueReportColumnPreference = ScreenColumnPreference<ServerCostDueReportColumnKey>;
export type CollectionsReportColumnPreference = ScreenColumnPreference<CollectionsReportColumnKey>;
export type ReceivablesAgingReportColumnPreference = ScreenColumnPreference<ReceivablesAgingReportColumnKey>;
export type TenantListReportColumnPreference = ScreenColumnPreference<TenantListReportColumnKey>;
export type SupportChargePendingReportColumnPreference = ScreenColumnPreference<SupportChargePendingReportColumnKey>;
export type AuditLogReportColumnPreference = ScreenColumnPreference<AuditLogReportColumnKey>;

export type PaymentDueReportGridPreference = ScreenGridPreference<PaymentDueReportColumnKey, PaymentDueReportSortOption>;
export type NearExpiryReportGridPreference = ScreenGridPreference<NearExpiryReportColumnKey, NearExpiryReportSortOption>;
export type TrialEndingReportGridPreference = ScreenGridPreference<TrialEndingReportColumnKey, TrialEndingReportSortOption>;
export type RenewalDueReportGridPreference = ScreenGridPreference<RenewalDueReportColumnKey, RenewalDueReportSortOption>;
export type AmcExpiryReportGridPreference = ScreenGridPreference<AmcExpiryReportColumnKey, AmcExpiryReportSortOption>;
export type ServerCostDueReportGridPreference = ScreenGridPreference<ServerCostDueReportColumnKey, ServerCostDueReportSortOption>;
export type CollectionsReportGridPreference = ScreenGridPreference<CollectionsReportColumnKey, CollectionsReportSortOption>;
export type ReceivablesAgingReportGridPreference = ScreenGridPreference<ReceivablesAgingReportColumnKey, ReceivablesAgingReportSortOption>;
export type TenantListReportGridPreference = ScreenGridPreference<TenantListReportColumnKey, TenantListReportSortOption>;
export type SupportChargePendingReportGridPreference = ScreenGridPreference<
  SupportChargePendingReportColumnKey,
  SupportChargePendingReportSortOption
>;
export type AuditLogReportGridPreference = ScreenGridPreference<AuditLogReportColumnKey, AuditLogReportSortOption>;

export const PAYMENT_DUE_REPORT_SORT_OPTIONS: ScreenSortOption<PaymentDueReportSortOption>[] = [
  { value: 'dueDate', label: 'Due date' },
  { value: 'tenantName', label: 'Tenant' },
  { value: 'amount', label: 'Amount' },
  { value: 'status', label: 'Status' }
];

export const NEAR_EXPIRY_REPORT_SORT_OPTIONS: ScreenSortOption<NearExpiryReportSortOption>[] = [
  { value: 'expiryDate', label: 'Expiry date' },
  { value: 'tenantName', label: 'Tenant' },
  { value: 'amount', label: 'Amount' },
  { value: 'status', label: 'Status' }
];

export const TRIAL_ENDING_REPORT_SORT_OPTIONS: ScreenSortOption<TrialEndingReportSortOption>[] = [
  { value: 'trialEnd', label: 'Trial end' },
  { value: 'tenantName', label: 'Tenant' },
  { value: 'amount', label: 'Amount' }
];

export const RENEWAL_DUE_REPORT_SORT_OPTIONS: ScreenSortOption<RenewalDueReportSortOption>[] = [
  { value: 'dueDate', label: 'Due date' },
  { value: 'tenantName', label: 'Tenant' },
  { value: 'amount', label: 'Amount' },
  { value: 'status', label: 'Status' }
];

export const AMC_EXPIRY_REPORT_SORT_OPTIONS: ScreenSortOption<AmcExpiryReportSortOption>[] = [
  { value: 'amcValidUntil', label: 'AMC valid until' },
  { value: 'tenantName', label: 'Tenant' },
  { value: 'amount', label: 'AMC amount' },
  { value: 'subscriptionStatus', label: 'Subscription status' }
];

export const SERVER_COST_DUE_REPORT_SORT_OPTIONS: ScreenSortOption<ServerCostDueReportSortOption>[] = [
  { value: 'serverCostNextDueDate', label: 'Next due date' },
  { value: 'tenantName', label: 'Tenant' },
  { value: 'amount', label: 'Server cost amount' },
  { value: 'hostingMode', label: 'Hosting mode' }
];

export const COLLECTIONS_REPORT_SORT_OPTIONS: ScreenSortOption<CollectionsReportSortOption>[] = [
  { value: 'paymentDateUtc', label: 'Payment date' },
  { value: 'tenantName', label: 'Tenant' },
  { value: 'paymentPurpose', label: 'Payment purpose' },
  { value: 'amount', label: 'Amount' },
  { value: 'paymentMode', label: 'Payment mode' },
  { value: 'status', label: 'Status' }
];

export const RECEIVABLES_AGING_REPORT_SORT_OPTIONS: ScreenSortOption<ReceivablesAgingReportSortOption>[] = [
  { value: 'totalOutstandingAmount', label: 'Total outstanding' },
  { value: 'maxDaysPastDue', label: 'Max days past due' },
  { value: 'outstandingSubscriptionCount', label: 'Outstanding subscriptions' },
  { value: 'tenantName', label: 'Tenant' },
  { value: 'countryName', label: 'Country' }
];

export const TENANT_LIST_REPORT_SORT_OPTIONS: ScreenSortOption<TenantListReportSortOption>[] = [
  { value: 'tenantName', label: 'Tenant' },
  { value: 'countryName', label: 'Country' },
  { value: 'status', label: 'Status' },
  { value: 'subscriptionCount', label: 'Subscription count' },
  { value: 'outstandingAmount', label: 'Outstanding amount' },
  { value: 'lastPaymentDateUtc', label: 'Last payment date' }
];

export const SUPPORT_CHARGE_PENDING_REPORT_SORT_OPTIONS: ScreenSortOption<SupportChargePendingReportSortOption>[] = [
  { value: 'createdAtUtc', label: 'Created at' },
  { value: 'tenantName', label: 'Tenant' },
  { value: 'amount', label: 'Charge amount' },
  { value: 'priority', label: 'Priority' },
  { value: 'assignedToUserName', label: 'Assigned to' }
];

export const AUDIT_LOG_REPORT_SORT_OPTIONS: ScreenSortOption<AuditLogReportSortOption>[] = [
  { value: 'createdAtUtc', label: 'Created at' },
  { value: 'entityName', label: 'Entity' },
  { value: 'actionName', label: 'Action' },
  { value: 'performedBy', label: 'Performed by' }
];

export const PAYMENT_DUE_REPORT_COLUMN_DEFINITIONS: PaymentDueReportColumnDefinition[] = [
  { key: 'productPlan', label: 'Subscription', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 220, isExportable: true, defaultExportEnabled: true },
  { key: 'tenantName', label: 'Tenant', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 180, sortKey: 'tenantName', isExportable: true, defaultExportEnabled: true },
  { key: 'dueDate', label: 'Due Date', dataType: 'date', defaultVisible: true, defaultOrder: 30, defaultWidth: 150, sortKey: 'dueDate', isExportable: true, defaultExportEnabled: true },
  { key: 'daysUntilDue', label: 'Days Until Due', dataType: 'number', defaultVisible: false, defaultOrder: 40, defaultWidth: 130, sortKey: 'dueDate', isExportable: true, defaultExportEnabled: false },
  { key: 'accessWindow', label: 'Access Window', dataType: 'text', defaultVisible: true, defaultOrder: 50, defaultWidth: 220, isExportable: true, defaultExportEnabled: true },
  { key: 'status', label: 'Status', dataType: 'status', defaultVisible: true, defaultOrder: 60, defaultWidth: 140, sortKey: 'status', isExportable: true, defaultExportEnabled: true },
  { key: 'agreedAmount', label: 'Amount', dataType: 'currency', defaultVisible: true, defaultOrder: 70, defaultWidth: 140, sortKey: 'amount', isExportable: true, defaultExportEnabled: true },
  { key: 'currency', label: 'Currency', dataType: 'text', defaultVisible: false, defaultOrder: 80, defaultWidth: 100, isExportable: true, defaultExportEnabled: false },
  { key: 'instanceKey', label: 'Instance Key', dataType: 'text', defaultVisible: false, defaultOrder: 90, defaultWidth: 170, isExportable: true, defaultExportEnabled: false },
  { key: 'trialEnd', label: 'Trial End', dataType: 'date', defaultVisible: false, defaultOrder: 100, defaultWidth: 150, isExportable: true, defaultExportEnabled: false },
  { key: 'graceUntil', label: 'Grace Until', dataType: 'date', defaultVisible: false, defaultOrder: 110, defaultWidth: 150, isExportable: true, defaultExportEnabled: false }
];

export const NEAR_EXPIRY_REPORT_COLUMN_DEFINITIONS: NearExpiryReportColumnDefinition[] = [
  { key: 'productPlan', label: 'Subscription', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 220, isExportable: true, defaultExportEnabled: true },
  { key: 'tenantName', label: 'Tenant', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 180, sortKey: 'tenantName', isExportable: true, defaultExportEnabled: true },
  { key: 'expiryDate', label: 'Expiry Date', dataType: 'date', defaultVisible: true, defaultOrder: 30, defaultWidth: 150, sortKey: 'expiryDate', isExportable: true, defaultExportEnabled: true },
  { key: 'daysUntilExpiry', label: 'Days Until Expiry', dataType: 'number', defaultVisible: false, defaultOrder: 40, defaultWidth: 140, sortKey: 'expiryDate', isExportable: true, defaultExportEnabled: false },
  { key: 'accessWindow', label: 'Access Window', dataType: 'text', defaultVisible: true, defaultOrder: 50, defaultWidth: 220, isExportable: true, defaultExportEnabled: true },
  { key: 'status', label: 'Status', dataType: 'status', defaultVisible: true, defaultOrder: 60, defaultWidth: 140, sortKey: 'status', isExportable: true, defaultExportEnabled: true },
  { key: 'agreedAmount', label: 'Amount', dataType: 'currency', defaultVisible: true, defaultOrder: 70, defaultWidth: 140, sortKey: 'amount', isExportable: true, defaultExportEnabled: true },
  { key: 'currency', label: 'Currency', dataType: 'text', defaultVisible: false, defaultOrder: 80, defaultWidth: 100, isExportable: true, defaultExportEnabled: false },
  { key: 'instanceKey', label: 'Instance Key', dataType: 'text', defaultVisible: false, defaultOrder: 90, defaultWidth: 170, isExportable: true, defaultExportEnabled: false },
  { key: 'trialEnd', label: 'Trial End', dataType: 'date', defaultVisible: false, defaultOrder: 100, defaultWidth: 150, isExportable: true, defaultExportEnabled: false },
  { key: 'graceUntil', label: 'Grace Until', dataType: 'date', defaultVisible: false, defaultOrder: 110, defaultWidth: 150, isExportable: true, defaultExportEnabled: false }
];

export const TRIAL_ENDING_REPORT_COLUMN_DEFINITIONS: TrialEndingReportColumnDefinition[] = [
  { key: 'tenantName', label: 'Tenant', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 180, sortKey: 'tenantName', isExportable: true, defaultExportEnabled: true },
  { key: 'productName', label: 'Product', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 170, isExportable: true, defaultExportEnabled: true },
  { key: 'planName', label: 'Plan', dataType: 'text', defaultVisible: true, defaultOrder: 30, defaultWidth: 160, isExportable: true, defaultExportEnabled: true },
  { key: 'instanceKey', label: 'Instance Key', dataType: 'text', defaultVisible: true, defaultOrder: 40, defaultWidth: 170, isExportable: true, defaultExportEnabled: true },
  { key: 'trialStart', label: 'Trial Start', dataType: 'date', defaultVisible: true, defaultOrder: 50, defaultWidth: 140, isExportable: true, defaultExportEnabled: true },
  { key: 'trialEnd', label: 'Trial End', dataType: 'date', defaultVisible: true, defaultOrder: 60, defaultWidth: 140, sortKey: 'trialEnd', isExportable: true, defaultExportEnabled: true },
  { key: 'daysUntilTrialEnd', label: 'Days Remaining', dataType: 'number', defaultVisible: true, defaultOrder: 70, defaultWidth: 130, sortKey: 'trialEnd', isExportable: true, defaultExportEnabled: true },
  { key: 'agreedAmount', label: 'Amount', dataType: 'currency', defaultVisible: true, defaultOrder: 80, defaultWidth: 140, sortKey: 'amount', isExportable: true, defaultExportEnabled: true },
  { key: 'currency', label: 'Currency', dataType: 'text', defaultVisible: false, defaultOrder: 90, defaultWidth: 100, isExportable: true, defaultExportEnabled: false }
];

export const RENEWAL_DUE_REPORT_COLUMN_DEFINITIONS: RenewalDueReportColumnDefinition[] = [
  { key: 'tenantName', label: 'Tenant', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 180, sortKey: 'tenantName', isExportable: true, defaultExportEnabled: true },
  { key: 'productName', label: 'Product', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 170, isExportable: true, defaultExportEnabled: true },
  { key: 'planName', label: 'Plan', dataType: 'text', defaultVisible: true, defaultOrder: 30, defaultWidth: 160, isExportable: true, defaultExportEnabled: true },
  { key: 'instanceKey', label: 'Instance Key', dataType: 'text', defaultVisible: true, defaultOrder: 40, defaultWidth: 170, isExportable: true, defaultExportEnabled: true },
  { key: 'dueDate', label: 'Due Date', dataType: 'date', defaultVisible: true, defaultOrder: 50, defaultWidth: 140, sortKey: 'dueDate', isExportable: true, defaultExportEnabled: true },
  { key: 'daysUntilRenewal', label: 'Days Until Renewal', dataType: 'number', defaultVisible: true, defaultOrder: 60, defaultWidth: 140, sortKey: 'dueDate', isExportable: true, defaultExportEnabled: true },
  { key: 'currentPeriodEnd', label: 'Current Period End', dataType: 'date', defaultVisible: false, defaultOrder: 70, defaultWidth: 170, isExportable: true, defaultExportEnabled: false },
  { key: 'graceUntil', label: 'Grace Until', dataType: 'date', defaultVisible: false, defaultOrder: 80, defaultWidth: 150, isExportable: true, defaultExportEnabled: false },
  { key: 'status', label: 'Status', dataType: 'status', defaultVisible: true, defaultOrder: 90, defaultWidth: 140, sortKey: 'status', isExportable: true, defaultExportEnabled: true },
  { key: 'agreedAmount', label: 'Amount', dataType: 'currency', defaultVisible: true, defaultOrder: 100, defaultWidth: 140, sortKey: 'amount', isExportable: true, defaultExportEnabled: true },
  { key: 'currency', label: 'Currency', dataType: 'text', defaultVisible: false, defaultOrder: 110, defaultWidth: 100, isExportable: true, defaultExportEnabled: false }
];

export const AMC_EXPIRY_REPORT_COLUMN_DEFINITIONS: AmcExpiryReportColumnDefinition[] = [
  { key: 'tenantName', label: 'Tenant', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 180, sortKey: 'tenantName', isExportable: true, defaultExportEnabled: true },
  { key: 'productName', label: 'Product', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 170, isExportable: true, defaultExportEnabled: true },
  { key: 'planName', label: 'Plan', dataType: 'text', defaultVisible: true, defaultOrder: 30, defaultWidth: 160, isExportable: true, defaultExportEnabled: true },
  { key: 'instanceKey', label: 'Instance Key', dataType: 'text', defaultVisible: true, defaultOrder: 40, defaultWidth: 170, isExportable: true, defaultExportEnabled: true },
  { key: 'amcValidUntil', label: 'AMC Valid Until', dataType: 'date', defaultVisible: true, defaultOrder: 50, defaultWidth: 150, sortKey: 'amcValidUntil', isExportable: true, defaultExportEnabled: true },
  { key: 'daysUntilExpiry', label: 'Days Until Expiry', dataType: 'number', defaultVisible: true, defaultOrder: 60, defaultWidth: 140, sortKey: 'amcValidUntil', isExportable: true, defaultExportEnabled: true },
  { key: 'amcAmount', label: 'AMC Amount', dataType: 'currency', defaultVisible: true, defaultOrder: 70, defaultWidth: 140, sortKey: 'amount', isExportable: true, defaultExportEnabled: true },
  { key: 'currency', label: 'Currency', dataType: 'text', defaultVisible: false, defaultOrder: 80, defaultWidth: 100, isExportable: true, defaultExportEnabled: false },
  { key: 'billingCycle', label: 'Billing Cycle', dataType: 'text', defaultVisible: true, defaultOrder: 90, defaultWidth: 140, isExportable: true, defaultExportEnabled: true },
  { key: 'supportCoverageMode', label: 'Support Mode', dataType: 'text', defaultVisible: false, defaultOrder: 100, defaultWidth: 130, isExportable: true, defaultExportEnabled: false },
  { key: 'subscriptionStatus', label: 'Subscription Status', dataType: 'status', defaultVisible: true, defaultOrder: 110, defaultWidth: 160, sortKey: 'subscriptionStatus', isExportable: true, defaultExportEnabled: true },
  { key: 'amcStartDate', label: 'AMC Start Date', dataType: 'date', defaultVisible: false, defaultOrder: 120, defaultWidth: 140, isExportable: true, defaultExportEnabled: false }
];

export const SERVER_COST_DUE_REPORT_COLUMN_DEFINITIONS: ServerCostDueReportColumnDefinition[] = [
  { key: 'tenantName', label: 'Tenant', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 180, sortKey: 'tenantName', isExportable: true, defaultExportEnabled: true },
  { key: 'productName', label: 'Product', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 170, isExportable: true, defaultExportEnabled: true },
  { key: 'planName', label: 'Plan', dataType: 'text', defaultVisible: true, defaultOrder: 30, defaultWidth: 160, isExportable: true, defaultExportEnabled: true },
  { key: 'instanceKey', label: 'Instance Key', dataType: 'text', defaultVisible: true, defaultOrder: 40, defaultWidth: 170, isExportable: true, defaultExportEnabled: true },
  { key: 'serverCostNextDueDate', label: 'Next Due Date', dataType: 'date', defaultVisible: true, defaultOrder: 50, defaultWidth: 150, sortKey: 'serverCostNextDueDate', isExportable: true, defaultExportEnabled: true },
  { key: 'daysUntilDue', label: 'Days Until Due', dataType: 'number', defaultVisible: true, defaultOrder: 60, defaultWidth: 130, sortKey: 'serverCostNextDueDate', isExportable: true, defaultExportEnabled: true },
  { key: 'serverCostAmount', label: 'Server Cost', dataType: 'currency', defaultVisible: true, defaultOrder: 70, defaultWidth: 140, sortKey: 'amount', isExportable: true, defaultExportEnabled: true },
  { key: 'currency', label: 'Currency', dataType: 'text', defaultVisible: false, defaultOrder: 80, defaultWidth: 100, isExportable: true, defaultExportEnabled: false },
  { key: 'hostingMode', label: 'Hosting Mode', dataType: 'text', defaultVisible: true, defaultOrder: 90, defaultWidth: 130, sortKey: 'hostingMode', isExportable: true, defaultExportEnabled: true },
  { key: 'billingCycle', label: 'Billing Cycle', dataType: 'text', defaultVisible: true, defaultOrder: 100, defaultWidth: 140, isExportable: true, defaultExportEnabled: true },
  { key: 'subscriptionStatus', label: 'Subscription Status', dataType: 'status', defaultVisible: true, defaultOrder: 110, defaultWidth: 160, isExportable: true, defaultExportEnabled: true }
];

export const COLLECTIONS_REPORT_COLUMN_DEFINITIONS: CollectionsReportColumnDefinition[] = [
  { key: 'tenantName', label: 'Tenant', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 180, sortKey: 'tenantName', isExportable: true, defaultExportEnabled: true },
  { key: 'productName', label: 'Product', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 170, isExportable: true, defaultExportEnabled: true },
  { key: 'planName', label: 'Plan', dataType: 'text', defaultVisible: true, defaultOrder: 30, defaultWidth: 160, isExportable: true, defaultExportEnabled: true },
  { key: 'instanceKey', label: 'Instance Key', dataType: 'text', defaultVisible: true, defaultOrder: 40, defaultWidth: 170, isExportable: true, defaultExportEnabled: true },
  { key: 'paymentPurpose', label: 'Payment Purpose', dataType: 'text', defaultVisible: true, defaultOrder: 50, defaultWidth: 170, sortKey: 'paymentPurpose', isExportable: true, defaultExportEnabled: true },
  { key: 'amount', label: 'Amount', dataType: 'currency', defaultVisible: true, defaultOrder: 60, defaultWidth: 130, sortKey: 'amount', isExportable: true, defaultExportEnabled: true },
  { key: 'currency', label: 'Currency', dataType: 'text', defaultVisible: false, defaultOrder: 70, defaultWidth: 100, isExportable: true, defaultExportEnabled: false },
  { key: 'paymentDateUtc', label: 'Payment Date', dataType: 'datetime', defaultVisible: true, defaultOrder: 80, defaultWidth: 190, sortKey: 'paymentDateUtc', isExportable: true, defaultExportEnabled: true },
  { key: 'paymentMode', label: 'Payment Mode', dataType: 'text', defaultVisible: true, defaultOrder: 90, defaultWidth: 150, sortKey: 'paymentMode', isExportable: true, defaultExportEnabled: true },
  { key: 'status', label: 'Status', dataType: 'status', defaultVisible: true, defaultOrder: 100, defaultWidth: 130, sortKey: 'status', isExportable: true, defaultExportEnabled: true },
  { key: 'referenceNumber', label: 'Reference Number', dataType: 'text', defaultVisible: false, defaultOrder: 110, defaultWidth: 180, isExportable: true, defaultExportEnabled: false },
  { key: 'collectedBy', label: 'Collected By', dataType: 'text', defaultVisible: false, defaultOrder: 120, defaultWidth: 160, isExportable: true, defaultExportEnabled: false },
  { key: 'isRenewalPayment', label: 'Renewal Payment', dataType: 'boolean', defaultVisible: false, defaultOrder: 130, defaultWidth: 140, isExportable: true, defaultExportEnabled: false }
];

export const RECEIVABLES_AGING_REPORT_COLUMN_DEFINITIONS: ReceivablesAgingReportColumnDefinition[] = [
  { key: 'tenantName', label: 'Tenant', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 200, sortKey: 'tenantName', isExportable: true, defaultExportEnabled: true },
  { key: 'countryName', label: 'Country', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 140, sortKey: 'countryName', isExportable: true, defaultExportEnabled: true },
  { key: 'outstandingSubscriptionCount', label: 'Outstanding Subscriptions', dataType: 'number', defaultVisible: true, defaultOrder: 30, defaultWidth: 160, sortKey: 'outstandingSubscriptionCount', isExportable: true, defaultExportEnabled: true },
  { key: 'currentAmount', label: 'Current Amount', dataType: 'currency', defaultVisible: true, defaultOrder: 40, defaultWidth: 140, isExportable: true, defaultExportEnabled: true },
  { key: 'days0To30Amount', label: '0 to 30 Days', dataType: 'currency', defaultVisible: true, defaultOrder: 50, defaultWidth: 140, isExportable: true, defaultExportEnabled: true },
  { key: 'days31To60Amount', label: '31 to 60 Days', dataType: 'currency', defaultVisible: true, defaultOrder: 60, defaultWidth: 140, isExportable: true, defaultExportEnabled: true },
  { key: 'days61To90Amount', label: '61 to 90 Days', dataType: 'currency', defaultVisible: false, defaultOrder: 70, defaultWidth: 140, isExportable: true, defaultExportEnabled: false },
  { key: 'days90PlusAmount', label: '90+ Days', dataType: 'currency', defaultVisible: false, defaultOrder: 80, defaultWidth: 140, isExportable: true, defaultExportEnabled: false },
  { key: 'totalOutstandingAmount', label: 'Total Outstanding', dataType: 'currency', defaultVisible: true, defaultOrder: 90, defaultWidth: 160, sortKey: 'totalOutstandingAmount', isExportable: true, defaultExportEnabled: true },
  { key: 'maxDaysPastDue', label: 'Max Days Past Due', dataType: 'number', defaultVisible: false, defaultOrder: 100, defaultWidth: 150, sortKey: 'maxDaysPastDue', isExportable: true, defaultExportEnabled: false }
];

export const TENANT_LIST_REPORT_COLUMN_DEFINITIONS: TenantListReportColumnDefinition[] = [
  { key: 'tenantName', label: 'Tenant', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 200, sortKey: 'tenantName', isExportable: true, defaultExportEnabled: true },
  { key: 'legalName', label: 'Legal Name', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 220, isExportable: true, defaultExportEnabled: true },
  { key: 'contactPerson', label: 'Contact Person', dataType: 'text', defaultVisible: true, defaultOrder: 30, defaultWidth: 170, isExportable: true, defaultExportEnabled: true },
  { key: 'email', label: 'Email', dataType: 'text', defaultVisible: true, defaultOrder: 40, defaultWidth: 220, isExportable: true, defaultExportEnabled: true },
  { key: 'phone', label: 'Phone', dataType: 'text', defaultVisible: false, defaultOrder: 50, defaultWidth: 150, isExportable: true, defaultExportEnabled: false },
  { key: 'countryName', label: 'Country', dataType: 'text', defaultVisible: true, defaultOrder: 60, defaultWidth: 150, sortKey: 'countryName', isExportable: true, defaultExportEnabled: true },
  { key: 'status', label: 'Status', dataType: 'status', defaultVisible: true, defaultOrder: 70, defaultWidth: 130, sortKey: 'status', isExportable: true, defaultExportEnabled: true },
  { key: 'subscriptionCount', label: 'Subscriptions', dataType: 'number', defaultVisible: true, defaultOrder: 80, defaultWidth: 130, sortKey: 'subscriptionCount', isExportable: true, defaultExportEnabled: true },
  { key: 'activeSubscriptionCount', label: 'Active Subscriptions', dataType: 'number', defaultVisible: true, defaultOrder: 90, defaultWidth: 160, isExportable: true, defaultExportEnabled: true },
  { key: 'paymentPendingSubscriptionCount', label: 'Payment Pending', dataType: 'number', defaultVisible: false, defaultOrder: 100, defaultWidth: 150, isExportable: true, defaultExportEnabled: false },
  { key: 'outstandingReceivablesAmount', label: 'Outstanding Receivables', dataType: 'currency', defaultVisible: true, defaultOrder: 110, defaultWidth: 180, sortKey: 'outstandingAmount', isExportable: true, defaultExportEnabled: true },
  { key: 'lastPaymentDateUtc', label: 'Last Payment Date', dataType: 'datetime', defaultVisible: false, defaultOrder: 120, defaultWidth: 190, sortKey: 'lastPaymentDateUtc', isExportable: true, defaultExportEnabled: false }
];

export const SUPPORT_CHARGE_PENDING_REPORT_COLUMN_DEFINITIONS: SupportChargePendingReportColumnDefinition[] = [
  { key: 'ticketNumber', label: 'Ticket', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 180, isExportable: true, defaultExportEnabled: true },
  { key: 'tenantName', label: 'Tenant', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 180, sortKey: 'tenantName', isExportable: true, defaultExportEnabled: true },
  { key: 'productName', label: 'Product', dataType: 'text', defaultVisible: true, defaultOrder: 30, defaultWidth: 170, isExportable: true, defaultExportEnabled: true },
  { key: 'planName', label: 'Plan', dataType: 'text', defaultVisible: true, defaultOrder: 40, defaultWidth: 160, isExportable: true, defaultExportEnabled: true },
  { key: 'instanceKey', label: 'Instance Key', dataType: 'text', defaultVisible: true, defaultOrder: 50, defaultWidth: 170, isExportable: true, defaultExportEnabled: true },
  { key: 'title', label: 'Ticket Title', dataType: 'text', defaultVisible: true, defaultOrder: 60, defaultWidth: 220, isExportable: true, defaultExportEnabled: true },
  { key: 'priority', label: 'Priority', dataType: 'status', defaultVisible: true, defaultOrder: 70, defaultWidth: 130, sortKey: 'priority', isExportable: true, defaultExportEnabled: true },
  { key: 'assignedToUserName', label: 'Assigned To', dataType: 'text', defaultVisible: true, defaultOrder: 80, defaultWidth: 170, sortKey: 'assignedToUserName', isExportable: true, defaultExportEnabled: true },
  { key: 'chargeReason', label: 'Charge Reason', dataType: 'text', defaultVisible: true, defaultOrder: 90, defaultWidth: 160, isExportable: true, defaultExportEnabled: true },
  { key: 'chargeAmount', label: 'Charge Amount', dataType: 'currency', defaultVisible: true, defaultOrder: 100, defaultWidth: 140, sortKey: 'amount', isExportable: true, defaultExportEnabled: true },
  { key: 'currency', label: 'Currency', dataType: 'text', defaultVisible: false, defaultOrder: 110, defaultWidth: 100, isExportable: true, defaultExportEnabled: false },
  { key: 'createdAtUtc', label: 'Created At', dataType: 'datetime', defaultVisible: true, defaultOrder: 120, defaultWidth: 180, sortKey: 'createdAtUtc', isExportable: true, defaultExportEnabled: true },
  { key: 'daysWaiting', label: 'Days Waiting', dataType: 'number', defaultVisible: false, defaultOrder: 130, defaultWidth: 120, isExportable: true, defaultExportEnabled: false },
  { key: 'status', label: 'Status', dataType: 'status', defaultVisible: true, defaultOrder: 140, defaultWidth: 150, isExportable: true, defaultExportEnabled: true }
];

export const AUDIT_LOG_REPORT_COLUMN_DEFINITIONS: AuditLogReportColumnDefinition[] = [
  { key: 'createdAtUtc', label: 'Created At', dataType: 'datetime', defaultVisible: true, defaultOrder: 10, defaultWidth: 190, sortKey: 'createdAtUtc', isExportable: true, defaultExportEnabled: true },
  { key: 'entityName', label: 'Entity', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 160, sortKey: 'entityName', isExportable: true, defaultExportEnabled: true },
  { key: 'actionName', label: 'Action', dataType: 'text', defaultVisible: true, defaultOrder: 30, defaultWidth: 160, sortKey: 'actionName', isExportable: true, defaultExportEnabled: true },
  { key: 'entityId', label: 'Entity Id', dataType: 'text', defaultVisible: true, defaultOrder: 40, defaultWidth: 170, isExportable: true, defaultExportEnabled: true },
  { key: 'performedBy', label: 'Performed By', dataType: 'text', defaultVisible: true, defaultOrder: 50, defaultWidth: 180, sortKey: 'performedBy', isExportable: true, defaultExportEnabled: true },
  { key: 'correlationId', label: 'Correlation Id', dataType: 'text', defaultVisible: false, defaultOrder: 60, defaultWidth: 190, isExportable: true, defaultExportEnabled: false },
  { key: 'changesJson', label: 'Changes', dataType: 'text', defaultVisible: false, defaultOrder: 70, defaultWidth: 320, isExportable: true, defaultExportEnabled: false },
  { key: 'metadataJson', label: 'Metadata', dataType: 'text', defaultVisible: false, defaultOrder: 80, defaultWidth: 320, isExportable: true, defaultExportEnabled: false }
];

export interface PaymentDueReportQuery {
  pageNumber: number;
  pageSize: number;
  searchTerm?: string;
  sortBy?: string;
  sortDirection?: string;
  countryId?: number;
  currencyCode?: string;
  overdueOnly?: boolean;
}

export interface NearExpiryReportQuery {
  pageNumber: number;
  pageSize: number;
  searchTerm?: string;
  sortBy?: string;
  sortDirection?: string;
  countryId?: number;
  currencyCode?: string;
  days?: number;
}

export interface TrialEndingReportQuery {
  pageNumber: number;
  pageSize: number;
  searchTerm?: string;
  sortBy?: string;
  sortDirection?: string;
  days?: number;
}

export interface RenewalDueReportQuery {
  pageNumber: number;
  pageSize: number;
  searchTerm?: string;
  sortBy?: string;
  sortDirection?: string;
  days?: number;
}

export interface AmcExpiryReportQuery {
  pageNumber: number;
  pageSize: number;
  searchTerm?: string;
  sortBy?: string;
  sortDirection?: string;
  countryId?: number;
  currencyCode?: string;
  days?: number;
}

export interface ServerCostDueReportQuery {
  pageNumber: number;
  pageSize: number;
  searchTerm?: string;
  sortBy?: string;
  sortDirection?: string;
  countryId?: number;
  currencyCode?: string;
  days?: number;
}

export interface TenantListReportQuery {
  pageNumber: number;
  pageSize: number;
  searchTerm?: string;
  sortBy?: string;
  sortDirection?: string;
  status?: string;
  countryId?: number;
  currencyCode?: string;
}

export interface FinancialSummaryReportQuery {
  fromDate?: string;
  toDate?: string;
  countryId?: number;
  currencyCode?: string;
}

export interface CollectionsReportQuery {
  pageNumber: number;
  pageSize: number;
  searchTerm?: string;
  sortBy?: string;
  sortDirection?: string;
  fromDate?: string;
  toDate?: string;
  status?: string;
  paymentMode?: string;
}

export interface ReceivablesAgingReportQuery {
  pageNumber: number;
  pageSize: number;
  searchTerm?: string;
  sortBy?: string;
  sortDirection?: string;
}

export interface SupportChargePendingReportQuery {
  pageNumber: number;
  pageSize: number;
  searchTerm?: string;
  sortBy?: string;
  sortDirection?: string;
  countryId?: number;
  currencyCode?: string;
}

export interface AuditLogReportQuery {
  pageNumber: number;
  pageSize: number;
  searchTerm?: string;
  sortBy?: string;
  sortDirection?: string;
  fromDate?: string;
  toDate?: string;
  entityName?: string;
  actionName?: string;
  performedBy?: string;
}

export function createDefaultPaymentDueReportGridPreference(): PaymentDueReportGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: PAYMENT_DUE_REPORT_SCREEN_KEY,
    displayName: 'Payment due report',
    defaultSortBy: 'dueDate',
    pageSize: 10,
    columns: PAYMENT_DUE_REPORT_COLUMN_DEFINITIONS
  });
}

export function createDefaultNearExpiryReportGridPreference(): NearExpiryReportGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: NEAR_EXPIRY_REPORT_SCREEN_KEY,
    displayName: 'Near expiry report',
    defaultSortBy: 'expiryDate',
    pageSize: 10,
    columns: NEAR_EXPIRY_REPORT_COLUMN_DEFINITIONS
  });
}

export function createDefaultTrialEndingReportGridPreference(): TrialEndingReportGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: TRIAL_ENDING_REPORT_SCREEN_KEY,
    displayName: 'Trial ending report',
    defaultSortBy: 'trialEnd',
    pageSize: 10,
    columns: TRIAL_ENDING_REPORT_COLUMN_DEFINITIONS
  });
}

export function createDefaultRenewalDueReportGridPreference(): RenewalDueReportGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: RENEWAL_DUE_REPORT_SCREEN_KEY,
    displayName: 'Renewal due report',
    defaultSortBy: 'dueDate',
    pageSize: 10,
    columns: RENEWAL_DUE_REPORT_COLUMN_DEFINITIONS
  });
}

export function createDefaultAmcExpiryReportGridPreference(): AmcExpiryReportGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: AMC_EXPIRY_REPORT_SCREEN_KEY,
    displayName: 'AMC expiry report',
    defaultSortBy: 'amcValidUntil',
    pageSize: 10,
    columns: AMC_EXPIRY_REPORT_COLUMN_DEFINITIONS
  });
}

export function createDefaultServerCostDueReportGridPreference(): ServerCostDueReportGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: SERVER_COST_DUE_REPORT_SCREEN_KEY,
    displayName: 'Server cost due report',
    defaultSortBy: 'serverCostNextDueDate',
    pageSize: 10,
    columns: SERVER_COST_DUE_REPORT_COLUMN_DEFINITIONS
  });
}

export function createDefaultCollectionsReportGridPreference(): CollectionsReportGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: COLLECTIONS_REPORT_SCREEN_KEY,
    displayName: 'Collections report',
    defaultSortBy: 'paymentDateUtc',
    pageSize: 10,
    columns: COLLECTIONS_REPORT_COLUMN_DEFINITIONS
  });
}

export function createDefaultReceivablesAgingReportGridPreference(): ReceivablesAgingReportGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: RECEIVABLES_AGING_REPORT_SCREEN_KEY,
    displayName: 'Receivables aging report',
    defaultSortBy: 'totalOutstandingAmount',
    pageSize: 10,
    columns: RECEIVABLES_AGING_REPORT_COLUMN_DEFINITIONS
  });
}

export function createDefaultTenantListReportGridPreference(): TenantListReportGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: TENANT_LIST_REPORT_SCREEN_KEY,
    displayName: 'Tenant list report',
    defaultSortBy: 'tenantName',
    pageSize: 10,
    columns: TENANT_LIST_REPORT_COLUMN_DEFINITIONS
  });
}

export function createDefaultSupportChargePendingReportGridPreference(): SupportChargePendingReportGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: SUPPORT_CHARGE_PENDING_REPORT_SCREEN_KEY,
    displayName: 'Support charge pending report',
    defaultSortBy: 'createdAtUtc',
    pageSize: 10,
    columns: SUPPORT_CHARGE_PENDING_REPORT_COLUMN_DEFINITIONS
  });
}

export function createDefaultAuditLogReportGridPreference(): AuditLogReportGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: AUDIT_LOG_REPORT_SCREEN_KEY,
    displayName: 'Audit log report',
    defaultSortBy: 'createdAtUtc',
    pageSize: 10,
    columns: AUDIT_LOG_REPORT_COLUMN_DEFINITIONS
  });
}
