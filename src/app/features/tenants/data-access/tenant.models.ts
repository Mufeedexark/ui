import { Country } from '../../../core/services/country-api.service';
import {
  ScreenColumnDefinition,
  ScreenColumnPreference,
  ScreenGridPreference,
  ScreenSortOption
} from '../../../core/screen-preferences/screen-grid-preference.models';
import { createDefaultScreenGridPreference } from '../../../core/screen-preferences/screen-grid-preference.utils';

export interface Tenant {
  id: number;
  tenantPublicId: string;
  tenantName: string;
  legalName: string;
  contactPerson: string;
  email: string;
  phone: string;
  countryId: number;
  countryName: string;
  supportEngineerId?: number | null;
  supportEngineerName?: string | null;
  salesAccountManagerId?: number | null;
  salesAccountManagerName?: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  stateOrProvince: string;
  postalCode: string;
  status: string;
  notes?: string | null;
}

export const TENANTS_SCREEN_KEY = 'tenants.list';

export type TenantColumnKey =
  | 'tenantName'
  | 'legalName'
  | 'contactPerson'
  | 'email'
  | 'phone'
  | 'countryName'
  | 'supportEngineerName'
  | 'salesAccountManagerName'
  | 'city'
  | 'stateOrProvince'
  | 'postalCode'
  | 'status'
  | 'notes';

export type TenantSortOption = 'recent' | 'tenantname' | 'email' | 'status';

export type TenantColumnDefinition = ScreenColumnDefinition<TenantColumnKey>;
export type TenantColumnPreference = ScreenColumnPreference<TenantColumnKey>;
export type TenantGridPreference = ScreenGridPreference<TenantColumnKey, TenantSortOption>;

export const TENANT_SORT_OPTIONS: ScreenSortOption<TenantSortOption>[] = [
  { value: 'recent', label: 'Newest first' },
  { value: 'tenantname', label: 'Tenant name' },
  { value: 'email', label: 'Email' },
  { value: 'status', label: 'Status' }
];

export const TENANT_COLUMN_DEFINITIONS: TenantColumnDefinition[] = [
  { key: 'tenantName', label: 'Tenant', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 220, sortKey: 'tenantname', isExportable: true, defaultExportEnabled: true },
  { key: 'legalName', label: 'Legal Name', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 220, isExportable: true, defaultExportEnabled: true },
  { key: 'contactPerson', label: 'Contact', dataType: 'text', defaultVisible: true, defaultOrder: 30, defaultWidth: 180, isExportable: true, defaultExportEnabled: true },
  { key: 'email', label: 'Email', dataType: 'text', defaultVisible: true, defaultOrder: 40, defaultWidth: 220, sortKey: 'email', isExportable: true, defaultExportEnabled: true },
  { key: 'phone', label: 'Phone', dataType: 'text', defaultVisible: false, defaultOrder: 50, defaultWidth: 150, isExportable: true, defaultExportEnabled: false },
  { key: 'countryName', label: 'Country', dataType: 'text', defaultVisible: true, defaultOrder: 60, defaultWidth: 150, isExportable: true, defaultExportEnabled: true },
  { key: 'supportEngineerName', label: 'Support Engineer', dataType: 'text', defaultVisible: false, defaultOrder: 70, defaultWidth: 220, isExportable: true, defaultExportEnabled: false },
  { key: 'salesAccountManagerName', label: 'Sales Account Manager', dataType: 'text', defaultVisible: false, defaultOrder: 80, defaultWidth: 220, isExportable: true, defaultExportEnabled: false },
  { key: 'city', label: 'City', dataType: 'text', defaultVisible: false, defaultOrder: 90, defaultWidth: 140, isExportable: true, defaultExportEnabled: false },
  { key: 'stateOrProvince', label: 'State / Province', dataType: 'text', defaultVisible: false, defaultOrder: 100, defaultWidth: 170, isExportable: true, defaultExportEnabled: false },
  { key: 'postalCode', label: 'Postal Code', dataType: 'text', defaultVisible: false, defaultOrder: 110, defaultWidth: 130, isExportable: true, defaultExportEnabled: false },
  { key: 'status', label: 'Status', dataType: 'status', defaultVisible: true, defaultOrder: 120, defaultWidth: 130, sortKey: 'status', isExportable: true, defaultExportEnabled: true },
  { key: 'notes', label: 'Notes', dataType: 'text', defaultVisible: false, defaultOrder: 130, defaultWidth: 220, isExportable: true, defaultExportEnabled: false }
];

export interface CreateTenantRequest {
  tenantName: string;
  legalName: string;
  contactPerson: string;
  email: string;
  phone: string;
  countryId: number;
  supportEngineerId?: number | null;
  salesAccountManagerId?: number | null;
  addressLine1: string;
  addressLine2?: string | null;
  city?: string | null;
  stateOrProvince?: string | null;
  postalCode?: string | null;
  notes?: string | null;
}

export interface UpdateTenantRequest extends CreateTenantRequest {}

export interface TenantAssignmentUser {
  id: number;
  userPublicId: string;
  userName: string;
  displayName: string;
  email: string;
  role: string;
}

export interface ChangeTenantStatusRequest {
  status: string;
  notes?: string | null;
  confirmLinkedSubscriptionImpact?: boolean;
}

export interface TenantFormValue {
  tenantName: string;
  legalName: string;
  contactPerson: string;
  email: string;
  phone: string;
  countryId: number;
  supportEngineerId: number;
  salesAccountManagerId: number;
  addressLine1: string;
  addressLine2: string;
  city: string;
  stateOrProvince: string;
  postalCode: string;
  notes: string;
}

export interface TenantEditorState {
  mode: 'create' | 'edit';
  tenant: Tenant | null;
}

export interface TenantStatusOption {
  label: string;
  value: string;
  tone: 'success' | 'warning' | 'neutral' | 'danger';
}

export const TENANT_STATUS_OPTIONS: TenantStatusOption[] = [
  { label: 'Pending', value: 'Pending', tone: 'warning' },
  { label: 'Active', value: 'Active', tone: 'success' },
  { label: 'Inactive', value: 'Inactive', tone: 'neutral' },
  { label: 'Suspended', value: 'Suspended', tone: 'danger' }
];

export function toTenantFormValue(tenant: Tenant | null): TenantFormValue {
  return {
    tenantName: tenant?.tenantName ?? '',
    legalName: tenant?.legalName ?? '',
    contactPerson: tenant?.contactPerson ?? '',
    email: tenant?.email ?? '',
    phone: tenant?.phone ?? '',
    countryId: tenant?.countryId ?? 0,
    supportEngineerId: tenant?.supportEngineerId ?? 0,
    salesAccountManagerId: tenant?.salesAccountManagerId ?? 0,
    addressLine1: tenant?.addressLine1 ?? '',
    addressLine2: tenant?.addressLine2 ?? '',
    city: tenant?.city ?? '',
    stateOrProvince: tenant?.stateOrProvince ?? '',
    postalCode: tenant?.postalCode ?? '',
    notes: tenant?.notes ?? ''
  };
}

export function toTenantRequest(value: TenantFormValue): CreateTenantRequest {
  return {
    tenantName: value.tenantName.trim(),
    legalName: value.legalName.trim(),
    contactPerson: value.contactPerson.trim(),
    email: value.email.trim(),
    phone: value.phone.trim(),
    countryId: value.countryId,
    supportEngineerId: value.supportEngineerId > 0 ? value.supportEngineerId : null,
    salesAccountManagerId: value.salesAccountManagerId > 0 ? value.salesAccountManagerId : null,
    addressLine1: value.addressLine1.trim(),
    addressLine2: value.addressLine2.trim() || null,
    city: value.city.trim() || null,
    stateOrProvince: value.stateOrProvince.trim() || null,
    postalCode: value.postalCode.trim() || null,
    notes: value.notes.trim() || null
  };
}

export function resolveCountryMeta(countryId: number, countries: Country[]) {
  return countries.find((country) => country.id === countryId) ?? null;
}

export function createDefaultTenantGridPreference(): TenantGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: TENANTS_SCREEN_KEY,
    displayName: 'Tenants list',
    defaultSortBy: 'recent',
    pageSize: 10,
    columns: TENANT_COLUMN_DEFINITIONS
  });
}
