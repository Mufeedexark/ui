import { AmountByCurrency } from '../../../core/models/amount-by-currency.model';

export interface DashboardRecentPayment {
  paymentId: number;
  paymentPublicId: string;
  subscriptionId: number;
  tenantId: number;
  tenantName: string;
  paymentPurpose: string;
  referenceNumber: string;
  amount: number;
  currency: string;
  paymentDateUtc: string;
  status: string;
  collectedBy: string;
  isRenewalPayment: boolean;
}

export interface DashboardRecentSubscription {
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
  trialEnd?: string | null;
  currentPeriodEnd?: string | null;
}

export interface DashboardRiskTenant {
  tenantId: number;
  tenantPublicId: string;
  tenantName: string;
  countryName: string;
  paymentPendingSubscriptionCount: number;
  overdueSubscriptionCount: number;
  nearExpirySubscriptionCount: number;
  outstandingReceivablesAmount: number;
}

export interface DashboardSummary {
  tenantCount: number;
  activeTenantCount: number;
  productCount: number;
  activeProductCount: number;
  planCount: number;
  activePlanCount: number;
  subscriptionCount: number;
  activeSubscriptionCount: number;
  trialSubscriptionCount: number;
  paymentPendingCount: number;
  overdueSubscriptionCount: number;
  nearExpiryIn7DaysCount: number;
  nearExpiryIn30DaysCount: number;
  renewalDueIn7DaysCount: number;
  renewalDueIn30DaysCount: number;
  amcExpiryIn7DaysCount: number;
  amcExpiryIn30DaysCount: number;
  serverCostDueIn7DaysCount: number;
  serverCostDueIn30DaysCount: number;
  supportChargePendingCount: number;
  trialEndingIn7DaysCount: number;
  graceEndingIn3DaysCount: number;
  paymentRecordCount: number;
  confirmedPaymentCount: number;
  confirmedCollectionsAmount: number;
  confirmedCollectionsByCurrency: AmountByCurrency[];
  outstandingReceivablesAmount: number;
  outstandingReceivablesByCurrency: AmountByCurrency[];
  userCount: number;
  activeUserCount: number;
  recentPayments: DashboardRecentPayment[];
  recentSubscriptions: DashboardRecentSubscription[];
  topRiskTenants: DashboardRiskTenant[];
}

export interface DashboardSummaryQuery {
  countryId?: number;
  currencyCode?: string;
}
