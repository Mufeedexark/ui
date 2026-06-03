import {
  ScreenColumnDefinition,
  ScreenColumnPreference,
  ScreenGridPreference,
  ScreenSortOption
} from '../../../core/screen-preferences/screen-grid-preference.models';
import { createDefaultScreenGridPreference } from '../../../core/screen-preferences/screen-grid-preference.utils';

export interface PlanCountryPrice {
  countryId: number;
  countryName: string;
  price: number;
  currency: string;
  isActive: boolean;
}

export interface Plan {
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
  countryPrices: PlanCountryPrice[];
}

export const PLANS_SCREEN_KEY = 'plans.list';

export type PlanColumnKey =
  | 'planName'
  | 'planCode'
  | 'productName'
  | 'billingCycle'
  | 'billingCycleInMonths'
  | 'defaultPrice'
  | 'defaultCurrency'
  | 'gracePeriodDays'
  | 'countryPriceCount'
  | 'isActive';

export type PlanSortOption = 'recent' | 'planname' | 'plancode';

export type PlanColumnDefinition = ScreenColumnDefinition<PlanColumnKey>;
export type PlanColumnPreference = ScreenColumnPreference<PlanColumnKey>;
export type PlanGridPreference = ScreenGridPreference<PlanColumnKey, PlanSortOption>;

export const PLAN_SORT_OPTIONS: ScreenSortOption<PlanSortOption>[] = [
  { value: 'recent', label: 'Newest first' },
  { value: 'planname', label: 'Plan name' },
  { value: 'plancode', label: 'Plan code' }
];

export const PLAN_COLUMN_DEFINITIONS: PlanColumnDefinition[] = [
  { key: 'planName', label: 'Plan', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 220, sortKey: 'planname', isExportable: true, defaultExportEnabled: true },
  { key: 'planCode', label: 'Plan Code', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 160, sortKey: 'plancode', isExportable: true, defaultExportEnabled: true },
  { key: 'productName', label: 'Product', dataType: 'text', defaultVisible: true, defaultOrder: 30, defaultWidth: 180, isExportable: true, defaultExportEnabled: true },
  { key: 'billingCycle', label: 'Billing Cycle', dataType: 'text', defaultVisible: true, defaultOrder: 40, defaultWidth: 150, isExportable: true, defaultExportEnabled: true },
  { key: 'billingCycleInMonths', label: 'Cycle Months', dataType: 'number', defaultVisible: false, defaultOrder: 50, defaultWidth: 130, isExportable: true, defaultExportEnabled: false },
  { key: 'defaultPrice', label: 'Default Price', dataType: 'currency', defaultVisible: true, defaultOrder: 60, defaultWidth: 150, isExportable: true, defaultExportEnabled: true },
  { key: 'defaultCurrency', label: 'Currency', dataType: 'text', defaultVisible: true, defaultOrder: 70, defaultWidth: 110, isExportable: true, defaultExportEnabled: true },
  { key: 'gracePeriodDays', label: 'Grace Days', dataType: 'number', defaultVisible: false, defaultOrder: 80, defaultWidth: 120, isExportable: true, defaultExportEnabled: false },
  { key: 'countryPriceCount', label: 'Country Prices', dataType: 'number', defaultVisible: true, defaultOrder: 90, defaultWidth: 140, isExportable: true, defaultExportEnabled: true },
  { key: 'isActive', label: 'Active', dataType: 'boolean', defaultVisible: true, defaultOrder: 100, defaultWidth: 110, isExportable: true, defaultExportEnabled: true }
];

export interface CreatePlanRequest {
  productId: number;
  planName: string;
  planCode: string;
  description?: string | null;
  billingCycle: string;
  billingCycleInMonths?: number | null;
  defaultPrice: number;
  defaultCurrency: string;
  gracePeriodDays: number;
  isActive: boolean;
}

export interface UpdatePlanRequest {
  planName: string;
  planCode: string;
  description?: string | null;
  billingCycle: string;
  billingCycleInMonths?: number | null;
  defaultPrice: number;
  defaultCurrency: string;
  gracePeriodDays: number;
  isActive: boolean;
  confirmLinkedSubscriptionImpact?: boolean;
}

export interface UpsertPlanCountryPricingRequest {
  prices: PlanCountryPricingUpsertItem[];
}

export interface PlanCountryPricingUpsertItem {
  countryId: number;
  price: number;
  currency: string;
  isActive: boolean;
}

export interface PlanPricingFormValue {
  countryId: number;
  price: number;
  currency: string;
  isActive: boolean;
}

export interface PlanFormValue {
  productId: number;
  planName: string;
  planCode: string;
  description: string;
  billingCycle: string;
  billingCycleInMonths: number | null;
  defaultPrice: number;
  defaultCurrency: string;
  gracePeriodDays: number;
  isActive: boolean;
  countryPrices: PlanPricingFormValue[];
}

export interface PlanEditorState {
  mode: 'create' | 'edit';
  plan: Plan | null;
}

export interface BillingCycleOption {
  label: string;
  value: string;
}

export const BILLING_CYCLE_OPTIONS: BillingCycleOption[] = [
  { label: 'One-time', value: 'OneTime' },
  { label: 'Monthly', value: 'Monthly' },
  { label: 'Yearly', value: 'Yearly' },
  { label: 'Custom', value: 'Custom' }
];

export function toPlanFormValue(plan: Plan | null): PlanFormValue {
  return {
    productId: plan?.productId ?? 0,
    planName: plan?.planName ?? '',
    planCode: plan?.planCode ?? '',
    description: plan?.description ?? '',
    billingCycle: plan?.billingCycle ?? 'Monthly',
    billingCycleInMonths: plan?.billingCycleInMonths ?? null,
    defaultPrice: plan?.defaultPrice ?? 0,
    defaultCurrency: plan?.defaultCurrency ?? 'AED',
    gracePeriodDays: plan?.gracePeriodDays ?? 0,
    isActive: plan?.isActive ?? true,
    countryPrices:
      plan?.countryPrices.map((price) => ({
        countryId: price.countryId,
        price: price.price,
        currency: price.currency,
        isActive: price.isActive
      })) ?? []
  };
}

export function toCreatePlanRequest(value: PlanFormValue): CreatePlanRequest {
  return {
    productId: value.productId,
    planName: value.planName.trim(),
    planCode: value.planCode.trim().toUpperCase(),
    description: value.description.trim() || null,
    billingCycle: value.billingCycle,
    billingCycleInMonths: value.billingCycle === 'Custom' ? value.billingCycleInMonths : null,
    defaultPrice: value.defaultPrice,
    defaultCurrency: value.defaultCurrency.trim().toUpperCase(),
    gracePeriodDays: value.gracePeriodDays,
    isActive: value.isActive
  };
}

export function toUpdatePlanRequest(value: PlanFormValue): UpdatePlanRequest {
  return {
    planName: value.planName.trim(),
    planCode: value.planCode.trim().toUpperCase(),
    description: value.description.trim() || null,
    billingCycle: value.billingCycle,
    billingCycleInMonths: value.billingCycle === 'Custom' ? value.billingCycleInMonths : null,
    defaultPrice: value.defaultPrice,
    defaultCurrency: value.defaultCurrency.trim().toUpperCase(),
    gracePeriodDays: value.gracePeriodDays,
    isActive: value.isActive
  };
}

export function toCountryPricingRequest(
  prices: PlanPricingFormValue[]
): UpsertPlanCountryPricingRequest {
  return {
    prices: prices.map((price) => ({
      countryId: price.countryId,
      price: price.price,
      currency: price.currency.trim().toUpperCase(),
      isActive: price.isActive
    }))
  };
}

export function createDefaultPlanGridPreference(): PlanGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: PLANS_SCREEN_KEY,
    displayName: 'Plans list',
    defaultSortBy: 'recent',
    pageSize: 10,
    columns: PLAN_COLUMN_DEFINITIONS
  });
}
