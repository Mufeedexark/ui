import {
  ScreenColumnDefinition,
  ScreenColumnPreference,
  ScreenGridPreference,
  ScreenSortOption
} from '../../../core/screen-preferences/screen-grid-preference.models';
import { createDefaultScreenGridPreference } from '../../../core/screen-preferences/screen-grid-preference.utils';

export interface Subscription {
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
  supportCoverageStatus: string;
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
  amcSoftWarningDays?: number | null;
  amcFinalWarningDays?: number | null;
  serverHostingMode?: string | null;
  serverCostAmount?: number | null;
  serverCostBillingCycle?: string | null;
  serverCostBillingCycleInMonths?: number | null;
  serverCostNextDueDate?: string | null;
  blockApplication: boolean;
  softWarningDays: number;
  finalWarningDays: number;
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
  hasConfiguration: boolean;
  remarks?: string | null;
}

export const SUBSCRIPTIONS_SCREEN_KEY = 'subscriptions.list';

export type SupportCoverageModeCode = 1 | 2 | 3;
export type BillingCycleCode = 1 | 2 | 3;
export type ServerHostingModeCode = 1 | 2;

export type SubscriptionColumnKey =
  | 'tenantName'
  | 'productName'
  | 'planName'
  | 'commercialModel'
  | 'supportCoverageMode'
  | 'supportCoverageStatus'
  | 'instanceKey'
  | 'subscriptionKey'
  | 'status'
  | 'agreedAmount'
  | 'currency'
  | 'blockApplication'
  | 'amcValidUntil'
  | 'serverCostNextDueDate'
  | 'startDate'
  | 'currentPeriodEnd'
  | 'trialEnd'
  | 'graceUntil'
  | 'hasConfiguration'
  | 'remarks';

export type SubscriptionSortOption =
  | 'recent'
  | 'tenantname'
  | 'productname'
  | 'planname'
  | 'commercialmodel'
  | 'supportcoveragemode'
  | 'supportcoveragestatus'
  | 'instancekey'
  | 'subscriptionkey'
  | 'status'
  | 'amount'
  | 'currency'
  | 'startdate'
  | 'currentperiodend'
  | 'trialend'
  | 'graceuntil';

export type SubscriptionColumnDefinition = ScreenColumnDefinition<SubscriptionColumnKey>;
export type SubscriptionColumnPreference = ScreenColumnPreference<SubscriptionColumnKey>;
export type SubscriptionGridPreference = ScreenGridPreference<SubscriptionColumnKey, SubscriptionSortOption>;

export const SUBSCRIPTION_SORT_OPTIONS: ScreenSortOption<SubscriptionSortOption>[] = [
  { value: 'recent', label: 'Newest first' },
  { value: 'tenantname', label: 'Tenant' },
  { value: 'productname', label: 'Product' },
  { value: 'planname', label: 'Plan' },
  { value: 'commercialmodel', label: 'Commercial model' },
  { value: 'supportcoveragemode', label: 'Support model' },
  { value: 'supportcoveragestatus', label: 'Support coverage' },
  { value: 'instancekey', label: 'Instance key' },
  { value: 'status', label: 'Status' },
  { value: 'amount', label: 'Amount' },
  { value: 'startdate', label: 'Start date' },
  { value: 'currentperiodend', label: 'Current period end' }
];

export const SUBSCRIPTION_COLUMN_DEFINITIONS: SubscriptionColumnDefinition[] = [
  { key: 'tenantName', label: 'Tenant', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 220, sortKey: 'tenantname', isExportable: true, defaultExportEnabled: true },
  { key: 'productName', label: 'Product', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 180, sortKey: 'productname', isExportable: true, defaultExportEnabled: true },
  { key: 'planName', label: 'Plan', dataType: 'text', defaultVisible: true, defaultOrder: 30, defaultWidth: 170, sortKey: 'planname', isExportable: true, defaultExportEnabled: true },
  { key: 'commercialModel', label: 'Commercial Model', dataType: 'text', defaultVisible: false, defaultOrder: 40, defaultWidth: 170, sortKey: 'commercialmodel', isExportable: true, defaultExportEnabled: false },
  { key: 'supportCoverageMode', label: 'Support Model', dataType: 'text', defaultVisible: false, defaultOrder: 50, defaultWidth: 160, sortKey: 'supportcoveragemode', isExportable: true, defaultExportEnabled: false },
  { key: 'supportCoverageStatus', label: 'Support Coverage', dataType: 'status', defaultVisible: false, defaultOrder: 60, defaultWidth: 170, sortKey: 'supportcoveragestatus', isExportable: true, defaultExportEnabled: false },
  { key: 'instanceKey', label: 'Instance Key', dataType: 'text', defaultVisible: true, defaultOrder: 70, defaultWidth: 180, sortKey: 'instancekey', isExportable: true, defaultExportEnabled: true },
  { key: 'subscriptionKey', label: 'Subscription Key', dataType: 'text', defaultVisible: true, defaultOrder: 80, defaultWidth: 240, sortKey: 'subscriptionkey', isExportable: true, defaultExportEnabled: true },
  { key: 'status', label: 'Status', dataType: 'status', defaultVisible: true, defaultOrder: 90, defaultWidth: 150, sortKey: 'status', isExportable: true, defaultExportEnabled: true },
  { key: 'agreedAmount', label: 'Agreed Amount', dataType: 'currency', defaultVisible: true, defaultOrder: 100, defaultWidth: 160, sortKey: 'amount', isExportable: true, defaultExportEnabled: true },
  { key: 'currency', label: 'Currency', dataType: 'text', defaultVisible: false, defaultOrder: 110, defaultWidth: 110, sortKey: 'currency', isExportable: true, defaultExportEnabled: false },
  { key: 'blockApplication', label: 'Block App', dataType: 'boolean', defaultVisible: false, defaultOrder: 120, defaultWidth: 120, isExportable: true, defaultExportEnabled: false },
  { key: 'amcValidUntil', label: 'AMC Valid Until', dataType: 'date', defaultVisible: false, defaultOrder: 130, defaultWidth: 150, isExportable: true, defaultExportEnabled: false },
  { key: 'serverCostNextDueDate', label: 'Server Cost Due', dataType: 'date', defaultVisible: false, defaultOrder: 140, defaultWidth: 160, isExportable: true, defaultExportEnabled: false },
  { key: 'startDate', label: 'Start Date', dataType: 'date', defaultVisible: true, defaultOrder: 150, defaultWidth: 140, sortKey: 'startdate', isExportable: true, defaultExportEnabled: true },
  { key: 'currentPeriodEnd', label: 'Current Period End', dataType: 'date', defaultVisible: true, defaultOrder: 160, defaultWidth: 170, sortKey: 'currentperiodend', isExportable: true, defaultExportEnabled: true },
  { key: 'trialEnd', label: 'Trial End', dataType: 'date', defaultVisible: false, defaultOrder: 170, defaultWidth: 150, sortKey: 'trialend', isExportable: true, defaultExportEnabled: false },
  { key: 'graceUntil', label: 'Grace Until', dataType: 'date', defaultVisible: false, defaultOrder: 180, defaultWidth: 150, sortKey: 'graceuntil', isExportable: true, defaultExportEnabled: false },
  { key: 'hasConfiguration', label: 'Configured', dataType: 'boolean', defaultVisible: false, defaultOrder: 190, defaultWidth: 130, isExportable: true, defaultExportEnabled: false },
  { key: 'remarks', label: 'Remarks', dataType: 'text', defaultVisible: false, defaultOrder: 200, defaultWidth: 220, isExportable: true, defaultExportEnabled: false }
];

export type SubscriptionSupportCoverageQuickFilter =
  | 'all'
  | 'included-support'
  | 'amc-active'
  | 'amc-expired'
  | 'incident-support';

export interface SubscriptionSupportCoverageQuickFilterOption {
  value: SubscriptionSupportCoverageQuickFilter;
  label: string;
}

export const SUBSCRIPTION_SUPPORT_COVERAGE_QUICK_FILTER_OPTIONS: readonly SubscriptionSupportCoverageQuickFilterOption[] = [
  { value: 'all', label: 'All subscriptions' },
  { value: 'included-support', label: 'Included support' },
  { value: 'amc-active', label: 'AMC active' },
  { value: 'amc-expired', label: 'AMC expired' },
  { value: 'incident-support', label: 'Incident support' }
] as const;

export interface SubscriptionPagedQuery {
  pageNumber: number;
  pageSize: number;
  searchTerm?: string;
  sortBy?: string;
  sortDirection?: string;
  supportCoverageStatusFilter?: Exclude<SubscriptionSupportCoverageQuickFilter, 'all'>;
}

export interface SubscriptionConfiguration {
  subscriptionId: number;
  apiBaseUrl?: string | null;
  metadata: SubscriptionConfigurationMetadataItem[];
  supportUserName?: string | null;
  supportPassword?: string | null;
}

export interface UpsertSubscriptionConfigurationRequest {
  apiBaseUrl?: string | null;
  metadata: SubscriptionConfigurationMetadataItemInput[];
  supportUserName?: string | null;
  supportPassword?: string | null;
}

export interface SubscriptionConfigurationMetadataItem {
  label: string;
  value: string;
  sortOrder: number;
}

export interface SubscriptionConfigurationMetadataItemInput {
  label: string;
  value: string;
}

export type SubscriptionValidationMode = 'Api' | 'UnixTimestamp' | 'None';

export interface GenerateSubscriptionClientSettingsRequest {
  subscriptionId: number;
  subscriptionSecret: string;
  mode: SubscriptionValidationMode;
  bypassEnabled: boolean;
  failClosed: boolean;
  baseUrl: string;
  validationPath: string;
  encryptionStaticValue: string;
  allowedCacheDurationMinutes: number;
  deniedCacheDurationMinutes: number;
  excludedPaths: string[];
  accessEndUnixTimestamp?: number | null;
}

export interface GenerateSubscriptionClientSettingsResponse {
  subscriptionId: number;
  subscriptionKey: string;
  mode: SubscriptionValidationMode;
  configurationProtectionKey: string;
  configurationFileContent: string;
  programRegistrationSnippet: string;
  generatedAtUtc: string;
}

export interface SubscriptionClientSettingsDefaults {
  baseUrl: string;
  validationPath: string;
  encryptionStaticValue: string;
  configurationProtectionKey: string;
  excludedPaths: string[];
}

export interface SubscriptionClientSecretResponse {
  subscriptionId: number;
  hasStoredSecret: boolean;
  subscriptionSecret?: string | null;
}

export interface CreateSubscriptionRequest {
  tenantId: number;
  productId: number;
  planId: number;
  supportCoverageMode: SupportCoverageModeCode;
  instanceKey: string;
  agreedAmount: number;
  currency: string;
  setupCostAmount?: number | null;
  amcAmount?: number | null;
  amcBillingCycle?: BillingCycleCode | null;
  amcBillingCycleInMonths?: number | null;
  amcStartDate?: string | null;
  amcValidUntil?: string | null;
  firstAmcCycleIncluded: boolean;
  amcSoftWarningDays?: number | null;
  amcFinalWarningDays?: number | null;
  serverHostingMode?: ServerHostingModeCode | null;
  serverCostAmount?: number | null;
  serverCostBillingCycle?: BillingCycleCode | null;
  serverCostBillingCycleInMonths?: number | null;
  serverCostNextDueDate?: string | null;
  blockApplication: boolean;
  softWarningDays: number;
  finalWarningDays: number;
  startDate: string;
  enableTrial: boolean;
  trialStart?: string | null;
  trialEnd?: string | null;
  remarks?: string | null;
}

export interface UpdateSubscriptionRequest {
  tenantId: number;
  productId: number;
  planId: number;
  supportCoverageMode: SupportCoverageModeCode;
  instanceKey: string;
  agreedAmount: number;
  currency: string;
  setupCostAmount?: number | null;
  amcAmount?: number | null;
  amcBillingCycle?: BillingCycleCode | null;
  amcBillingCycleInMonths?: number | null;
  amcStartDate?: string | null;
  amcValidUntil?: string | null;
  firstAmcCycleIncluded: boolean;
  amcSoftWarningDays?: number | null;
  amcFinalWarningDays?: number | null;
  serverHostingMode?: ServerHostingModeCode | null;
  serverCostAmount?: number | null;
  serverCostBillingCycle?: BillingCycleCode | null;
  serverCostBillingCycleInMonths?: number | null;
  serverCostNextDueDate?: string | null;
  blockApplication: boolean;
  softWarningDays: number;
  finalWarningDays: number;
  startDate: string;
  remarks?: string | null;
}

export interface IssueSubscriptionSecretResponse {
  subscriptionId: number;
  subscriptionKey: string;
  subscriptionSecret: string;
}

export interface ActivateTrialRequest {
  trialStart: string;
  trialEnd: string;
  remarks?: string | null;
}

export interface CancelSubscriptionRequest {
  remarks?: string | null;
  endImmediately: boolean;
}

export interface SubscriptionFormValue {
  supportCoverageMode: SupportCoverageModeCode;
  tenantId: number;
  productId: number;
  planId: number;
  instanceKey: string;
  agreedAmount: number | null;
  currency: string;
  setupCostAmount: number | null;
  amcAmount: number | null;
  amcBillingCycle: BillingCycleCode | null;
  amcBillingCycleInMonths: number | null;
  amcStartDate: Date | null;
  amcValidUntil: Date | null;
  firstAmcCycleIncluded: boolean;
  amcSoftWarningDays: number | null;
  amcFinalWarningDays: number | null;
  serverHostingMode: ServerHostingModeCode | null;
  serverCostAmount: number | null;
  serverCostBillingCycle: BillingCycleCode | null;
  serverCostBillingCycleInMonths: number | null;
  serverCostNextDueDate: Date | null;
  blockApplication: boolean;
  softWarningDays: number;
  finalWarningDays: number;
  startDate: Date | null;
  enableTrial: boolean;
  trialStart: Date | null;
  trialEnd: Date | null;
  remarks: string;
}

export interface SubscriptionEditorState {
  mode: 'create' | 'edit';
  subscription: Subscription | null;
}

export interface SubscriptionAnalysisLookupQuery {
  pageNumber: number;
  pageSize: number;
  searchTerm?: string;
  tenantId?: number | null;
  productId?: number | null;
  planId?: number | null;
}

export interface SubscriptionAnalysisLookupItem {
  id: number;
  subscriptionPublicId: string;
  tenantId: number;
  tenantName: string;
  productId: number;
  productName: string;
  planId: number;
  planName: string;
  instanceKey: string;
  subscriptionKey: string;
  commercialModel: string;
  supportCoverageMode: string;
  status: string;
  agreedAmount: number;
  currency: string;
  startDate: string;
  currentPeriodEnd?: string | null;
  amcValidUntil?: string | null;
}

export interface SubscriptionAnalysis {
  subscription: Subscription;
  tenantCountryName: string;
  supportEngineerName: string;
  salesAccountManagerName: string;
  supportCoverageStatus: string;
  supportCoverageValidUntil?: string | null;
  nextAction: string;
  commercial: SubscriptionAnalysisCommercialSummary;
  support: SubscriptionAnalysisSupportSummary;
  insights: SubscriptionAnalysisInsight[];
  paymentPurposeBreakdown: SubscriptionAnalysisPurposeAmount[];
  monthlyActivity: SubscriptionAnalysisMonthlyActivity[];
  payments: SubscriptionAnalysisPayment[];
  supportTickets: SubscriptionAnalysisSupportTicket[];
  timeline: SubscriptionAnalysisTimelineEvent[];
}

export interface SubscriptionAnalysisCommercialSummary {
  paymentCount: number;
  firstPaymentDateUtc?: string | null;
  lastPaymentDateUtc?: string | null;
  totalCollectedAmount: number;
  totalCollectedByCurrency: SubscriptionAnalysisAmountByCurrency[];
  hasPlanChargeRecorded: boolean;
  hasSetupChargeRecorded: boolean;
  hasAmcPaymentRecorded: boolean;
  hasServerCostPaymentRecorded: boolean;
  outstandingPlanChargeAmount: number;
  outstandingSetupAmount: number;
  hasPendingRecurringCollection: boolean;
  hasPendingSetupCollection: boolean;
  hasAmcRenewalRisk: boolean;
  hasServerBillingRisk: boolean;
  pendingSupportChargeAmount: number;
  pendingSupportChargeByCurrency: SubscriptionAnalysisAmountByCurrency[];
  nextCommercialAction: string;
}

export interface SubscriptionAnalysisSupportSummary {
  totalTicketCount: number;
  openTicketCount: number;
  waitingForPaymentTicketCount: number;
  chargeableTicketCount: number;
  freeTicketCount: number;
  incidentTicketCount: number;
  amcTicketCount: number;
  includedTicketCount: number;
  collectedSupportChargeAmount: number;
  pendingSupportChargeAmount: number;
  incidentChargesCollectedAmount: number;
  incidentChargesPendingAmount: number;
  hasAmcUpsellOpportunity: boolean;
  upsellMessage: string;
}

export interface SubscriptionAnalysisInsight {
  category: string;
  title: string;
  message: string;
  tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' | string;
}

export interface SubscriptionAnalysisPurposeAmount {
  purpose: string;
  currency: string;
  count: number;
  amount: number;
}

export interface SubscriptionAnalysisMonthlyActivity {
  monthLabel: string;
  paymentCount: number;
  supportTicketCount: number;
}

export interface SubscriptionAnalysisTimelineEvent {
  eventType: string;
  tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' | string;
  occurredAtUtc: string;
  title: string;
  description: string;
  actor: string;
  referenceLabel: string;
  paymentId?: number | null;
  supportTicketId?: number | null;
}

export interface SubscriptionAnalysisAmountByCurrency {
  currencyCode: string;
  amount: number;
}

export interface SubscriptionAnalysisPayment {
  id: number;
  paymentPublicId: string;
  subscriptionId: number;
  tenantId: number;
  supportTicketId?: number | null;
  supportTicketNumber: string;
  tenantName: string;
  productCode: string;
  productName: string;
  planCode: string;
  planName: string;
  paymentPurpose: string;
  amount: number;
  currency: string;
  paymentDateUtc: string;
  paymentMode: string;
  referenceNumber: string;
  chequeDate?: string | null;
  collectedBy: string;
  attachmentPath?: string | null;
  notes?: string | null;
  status: string;
  isRenewalPayment: boolean;
}

export interface SubscriptionAnalysisSupportTicket {
  id: number;
  supportTicketPublicId: string;
  ticketNumber: string;
  tenantId: number;
  tenantName: string;
  subscriptionId: number;
  productCode: string;
  productName: string;
  planCode: string;
  planName: string;
  instanceKey: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  assignedToUserId?: number | null;
  assignedToUserName: string;
  supportCoverageMode: string;
  coverageStatus: string;
  coverageValidUntil?: string | null;
  isChargeable: boolean;
  chargeAmount?: number | null;
  currency: string;
  chargeReason: string;
  paymentCollectionId?: number | null;
  createdAtUtc: string;
  assignedAtUtc?: string | null;
  resolvedAtUtc?: string | null;
  closedAtUtc?: string | null;
}

export interface SubscriptionSelectOption<TValue extends string | number> {
  value: TValue;
  label: string;
  hint?: string;
  searchText?: string;
}

export const SUPPORT_COVERAGE_OPTIONS: readonly SubscriptionSelectOption<SupportCoverageModeCode>[] = [
  {
    value: 1,
    label: 'Included',
    hint: 'Support included with the recurring subscription.',
    searchText: 'included subscription support'
  },
  {
    value: 2,
    label: 'AMC',
    hint: 'Periodic AMC renewal controls support access.',
    searchText: 'amc annual maintenance contract renewal'
  },
  {
    value: 3,
    label: 'Incident',
    hint: 'Support is handled payment by payment.',
    searchText: 'incident support paid ticket'
  }
] as const;

export const BILLING_CYCLE_OPTIONS: readonly SubscriptionSelectOption<BillingCycleCode>[] = [
  {
    value: 1,
    label: 'Monthly',
    searchText: 'monthly every month'
  },
  {
    value: 2,
    label: 'Yearly',
    searchText: 'yearly annual every year'
  },
  {
    value: 3,
    label: 'Custom',
    hint: 'Use when the cycle is a fixed number of months.',
    searchText: 'custom months'
  }
] as const;

export const SERVER_HOSTING_MODE_OPTIONS: readonly SubscriptionSelectOption<ServerHostingModeCode>[] = [
  {
    value: 1,
    label: 'Standalone',
    searchText: 'standalone local server'
  },
  {
    value: 2,
    label: 'Cloud',
    searchText: 'cloud hosted azure aws'
  }
] as const;

export interface SubscriptionConfigurationFormValue {
  apiBaseUrl: string;
  metadata: SubscriptionConfigurationMetadataItemFormValue[];
  supportUserName: string;
  supportPassword: string;
}

export interface SubscriptionConfigurationMetadataItemFormValue {
  label: string;
  value: string;
}

export interface SubscriptionStatusOption {
  value: string;
  tone: 'success' | 'warning' | 'neutral' | 'danger' | 'info';
}

export const SUBSCRIPTION_STATUS_OPTIONS: SubscriptionStatusOption[] = [
  { value: 'Draft', tone: 'neutral' },
  { value: 'Trial', tone: 'info' },
  { value: 'WaitingForPayment', tone: 'warning' },
  { value: 'Active', tone: 'success' },
  { value: 'PaymentDue', tone: 'warning' },
  { value: 'Suspended', tone: 'danger' },
  { value: 'Cancelled', tone: 'neutral' },
  { value: 'Expired', tone: 'danger' }
];

export function createDefaultSubscriptionGridPreference(): SubscriptionGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: SUBSCRIPTIONS_SCREEN_KEY,
    displayName: 'Subscriptions list',
    defaultSortBy: 'recent',
    pageSize: 10,
    columns: SUBSCRIPTION_COLUMN_DEFINITIONS
  });
}

export function createDefaultSubscriptionFormValue(): SubscriptionFormValue {
  const today = createTodayDate();
  return {
    supportCoverageMode: 1,
    tenantId: 0,
    productId: 0,
    planId: 0,
    instanceKey: '',
    agreedAmount: null,
    currency: 'AED',
    setupCostAmount: null,
    amcAmount: null,
    amcBillingCycle: 2,
    amcBillingCycleInMonths: null,
    amcStartDate: null,
    amcValidUntil: null,
    firstAmcCycleIncluded: false,
    amcSoftWarningDays: 30,
    amcFinalWarningDays: 7,
    serverHostingMode: 1,
    serverCostAmount: null,
    serverCostBillingCycle: null,
    serverCostBillingCycleInMonths: null,
    serverCostNextDueDate: null,
    blockApplication: true,
    softWarningDays: 7,
    finalWarningDays: 3,
    startDate: today,
    enableTrial: false,
    trialStart: today,
    trialEnd: today,
    remarks: ''
  };
}

export function toSubscriptionFormValue(subscription: Subscription | null): SubscriptionFormValue {
  const defaults = createDefaultSubscriptionFormValue();

  if (!subscription) {
    return defaults;
  }

  return {
    supportCoverageMode: parseSupportCoverageMode(subscription.supportCoverageMode),
    tenantId: subscription.tenantId,
    productId: subscription.productId,
    planId: subscription.planId,
    instanceKey: subscription.instanceKey,
    agreedAmount: subscription.agreedAmount,
    currency: subscription.currency || 'AED',
    setupCostAmount: subscription.setupCostAmount ?? null,
    amcAmount: subscription.amcAmount ?? null,
    amcBillingCycle: parseBillingCycle(subscription.amcBillingCycle),
    amcBillingCycleInMonths: subscription.amcBillingCycleInMonths ?? null,
    amcStartDate: parseDateOnly(subscription.amcStartDate),
    amcValidUntil: parseDateOnly(subscription.amcValidUntil),
    firstAmcCycleIncluded: subscription.firstAmcCycleIncluded,
    amcSoftWarningDays: subscription.amcSoftWarningDays ?? defaults.amcSoftWarningDays,
    amcFinalWarningDays: subscription.amcFinalWarningDays ?? defaults.amcFinalWarningDays,
    serverHostingMode: parseServerHostingMode(subscription.serverHostingMode) ?? defaults.serverHostingMode,
    serverCostAmount: subscription.serverCostAmount ?? null,
    serverCostBillingCycle: parseBillingCycle(subscription.serverCostBillingCycle),
    serverCostBillingCycleInMonths: subscription.serverCostBillingCycleInMonths ?? null,
    serverCostNextDueDate: parseDateOnly(subscription.serverCostNextDueDate),
    blockApplication: subscription.blockApplication,
    softWarningDays: subscription.softWarningDays,
    finalWarningDays: subscription.finalWarningDays,
    startDate: parseDateOnly(subscription.startDate) ?? defaults.startDate,
    enableTrial: !!(subscription.trialStart || subscription.trialEnd),
    trialStart: parseDateOnly(subscription.trialStart) ?? defaults.trialStart,
    trialEnd: parseDateOnly(subscription.trialEnd) ?? defaults.trialEnd,
    remarks: subscription.remarks ?? ''
  };
}

export function toCreateSubscriptionRequest(
  value: SubscriptionFormValue
): CreateSubscriptionRequest {
  const hasServerBilling = hasServerBillingConfiguration(value);
  return {
    supportCoverageMode: value.supportCoverageMode,
    tenantId: value.tenantId,
    productId: value.productId,
    planId: value.planId,
    instanceKey: value.instanceKey.trim(),
    agreedAmount: value.agreedAmount ?? 0,
    currency: value.currency.trim().toUpperCase(),
    setupCostAmount: normalizeOptionalAmount(value.setupCostAmount),
    amcAmount: value.supportCoverageMode === 2 ? normalizeOptionalAmount(value.amcAmount) : null,
    amcBillingCycle: value.supportCoverageMode === 2 ? value.amcBillingCycle : null,
    amcBillingCycleInMonths: value.supportCoverageMode === 2 && value.amcBillingCycle === 3 ? value.amcBillingCycleInMonths : null,
    amcStartDate: value.supportCoverageMode === 2 ? normalizeOptionalDate(value.amcStartDate) : null,
    amcValidUntil: value.supportCoverageMode === 2 && value.firstAmcCycleIncluded ? normalizeOptionalDate(value.amcValidUntil) : null,
    firstAmcCycleIncluded: value.supportCoverageMode === 2 ? value.firstAmcCycleIncluded : false,
    amcSoftWarningDays: value.supportCoverageMode === 2 ? normalizeOptionalWholeNumber(value.amcSoftWarningDays) : null,
    amcFinalWarningDays: value.supportCoverageMode === 2 ? normalizeOptionalWholeNumber(value.amcFinalWarningDays) : null,
    serverHostingMode: value.serverHostingMode,
    serverCostAmount: hasServerBilling ? normalizeOptionalAmount(value.serverCostAmount) : null,
    serverCostBillingCycle: hasServerBilling ? value.serverCostBillingCycle : null,
    serverCostBillingCycleInMonths: hasServerBilling && value.serverCostBillingCycle === 3 ? value.serverCostBillingCycleInMonths : null,
    serverCostNextDueDate: hasServerBilling ? normalizeOptionalDate(value.serverCostNextDueDate) : null,
    blockApplication: value.blockApplication,
    softWarningDays: value.softWarningDays,
    finalWarningDays: value.finalWarningDays,
    startDate: formatDateOnly(value.startDate) ?? formatDateOnly(createTodayDate()) ?? '',
    enableTrial: value.enableTrial,
    trialStart: value.enableTrial ? normalizeOptionalDate(value.trialStart) : null,
    trialEnd: value.enableTrial ? normalizeOptionalDate(value.trialEnd) : null,
    remarks: value.remarks.trim() || null
  };
}

export function toUpdateSubscriptionRequest(
  value: SubscriptionFormValue
): UpdateSubscriptionRequest {
  const hasServerBilling = hasServerBillingConfiguration(value);
  return {
    supportCoverageMode: value.supportCoverageMode,
    tenantId: value.tenantId,
    productId: value.productId,
    planId: value.planId,
    instanceKey: value.instanceKey.trim(),
    agreedAmount: value.agreedAmount ?? 0,
    currency: value.currency.trim().toUpperCase(),
    setupCostAmount: normalizeOptionalAmount(value.setupCostAmount),
    amcAmount: value.supportCoverageMode === 2 ? normalizeOptionalAmount(value.amcAmount) : null,
    amcBillingCycle: value.supportCoverageMode === 2 ? value.amcBillingCycle : null,
    amcBillingCycleInMonths: value.supportCoverageMode === 2 && value.amcBillingCycle === 3 ? value.amcBillingCycleInMonths : null,
    amcStartDate: value.supportCoverageMode === 2 ? normalizeOptionalDate(value.amcStartDate) : null,
    amcValidUntil: value.supportCoverageMode === 2 && value.firstAmcCycleIncluded ? normalizeOptionalDate(value.amcValidUntil) : null,
    firstAmcCycleIncluded: value.supportCoverageMode === 2 ? value.firstAmcCycleIncluded : false,
    amcSoftWarningDays: value.supportCoverageMode === 2 ? normalizeOptionalWholeNumber(value.amcSoftWarningDays) : null,
    amcFinalWarningDays: value.supportCoverageMode === 2 ? normalizeOptionalWholeNumber(value.amcFinalWarningDays) : null,
    serverHostingMode: value.serverHostingMode,
    serverCostAmount: hasServerBilling ? normalizeOptionalAmount(value.serverCostAmount) : null,
    serverCostBillingCycle: hasServerBilling ? value.serverCostBillingCycle : null,
    serverCostBillingCycleInMonths: hasServerBilling && value.serverCostBillingCycle === 3 ? value.serverCostBillingCycleInMonths : null,
    serverCostNextDueDate: hasServerBilling ? normalizeOptionalDate(value.serverCostNextDueDate) : null,
    blockApplication: value.blockApplication,
    softWarningDays: value.softWarningDays,
    finalWarningDays: value.finalWarningDays,
    startDate: formatDateOnly(value.startDate) ?? formatDateOnly(createTodayDate()) ?? '',
    remarks: value.remarks.trim() || null
  };
}

export function toSubscriptionConfigurationFormValue(
  value: SubscriptionConfiguration | null
): SubscriptionConfigurationFormValue {
  return {
    apiBaseUrl: value?.apiBaseUrl ?? '',
    metadata: value?.metadata?.length
      ? value.metadata
          .slice()
          .sort((left, right) => left.sortOrder - right.sortOrder)
          .map((item) => ({ label: item.label, value: item.value }))
      : [],
    supportUserName: value?.supportUserName ?? '',
    supportPassword: value?.supportPassword ?? ''
  };
}

export function toUpsertSubscriptionConfigurationRequest(
  value: SubscriptionConfigurationFormValue
): UpsertSubscriptionConfigurationRequest {
  return {
    apiBaseUrl: value.apiBaseUrl.trim() || null,
    metadata: value.metadata
      .map((item) => ({
        label: item.label.trim(),
        value: item.value.trim()
      }))
      .filter((item) => item.label || item.value),
    supportUserName: value.supportUserName.trim() || null,
    supportPassword: value.supportPassword.trim() || null
  };
}

function parseSupportCoverageMode(value: string | null | undefined): SupportCoverageModeCode {
  switch (value) {
    case 'AMC':
      return 2;
    case 'Incident':
      return 3;
    default:
      return 1;
  }
}

function parseBillingCycle(value: string | null | undefined): BillingCycleCode | null {
  switch (value) {
    case 'Monthly':
      return 1;
    case 'Yearly':
      return 2;
    case 'Custom':
      return 3;
    default:
      return null;
  }
}

function parseServerHostingMode(value: string | null | undefined): ServerHostingModeCode | null {
  switch (value) {
    case 'OnPremise':
      return 1;
    case 'Cloud':
      return 2;
    default:
      return null;
  }
}

function hasServerBillingConfiguration(value: SubscriptionFormValue) {
  return !!(
    value.serverCostAmount
    || value.serverCostBillingCycle
    || value.serverCostBillingCycleInMonths
    || value.serverCostNextDueDate
  );
}

export function parseDateOnly(value: string | null | undefined): Date | null {
  if (!value?.trim()) {
    return null;
  }

  const [year, month, day] = value.split('-').map((part) => Number.parseInt(part, 10));
  if (!year || !month || !day) {
    return null;
  }

  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateOnly(value: Date | null | undefined) {
  if (!value) {
    return null;
  }

  const year = value.getFullYear();
  const month = `${value.getMonth() + 1}`.padStart(2, '0');
  const day = `${value.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function calculateBillingCycleEndDate(
  startDate: Date | null | undefined,
  billingCycle: BillingCycleCode | null | undefined,
  billingCycleInMonths?: number | null
) {
  if (!startDate || !billingCycle) {
    return null;
  }

  const months = billingCycle === 1
    ? 1
    : billingCycle === 2
      ? 12
      : billingCycle === 3 && billingCycleInMonths && billingCycleInMonths > 0
        ? billingCycleInMonths
        : 0;

  if (!months) {
    return null;
  }

  const calculated = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  calculated.setMonth(calculated.getMonth() + months);
  calculated.setDate(calculated.getDate() - 1);
  return calculated;
}

function createTodayDate() {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate());
}

function normalizeOptionalDate(value: Date | null | undefined) {
  return formatDateOnly(value);
}

function normalizeOptionalAmount(value: number | null | undefined) {
  return value && value > 0 ? value : null;
}

function normalizeOptionalWholeNumber(value: number | null | undefined) {
  return value !== null && value !== undefined ? Math.trunc(value) : null;
}
