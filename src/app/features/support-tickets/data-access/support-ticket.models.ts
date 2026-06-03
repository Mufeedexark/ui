import {
  ScreenColumnDefinition,
  ScreenColumnPreference,
  ScreenGridPreference,
  ScreenSortOption
} from '../../../core/screen-preferences/screen-grid-preference.models';
import { createDefaultScreenGridPreference } from '../../../core/screen-preferences/screen-grid-preference.utils';
import { SubscriptionLookupItem } from '../../../core/services/subscription-catalog.service';

export interface SupportTicket {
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
  notes: SupportTicketNote[];
  statusHistory: SupportTicketStatusHistory[];
  assignmentHistory: SupportTicketAssignmentHistory[];
}

export interface SupportTicketNote {
  id: number;
  note: string;
  isInternal: boolean;
  createdBy: string;
  createdAtUtc: string;
}

export interface SupportTicketStatusHistory {
  id: number;
  fromStatus: string;
  toStatus: string;
  note: string;
  changedBy: string;
  changedAtUtc: string;
}

export interface SupportTicketAssignmentHistory {
  id: number;
  fromAssignedToUserId?: number | null;
  fromAssignedToUserName: string;
  toAssignedToUserId?: number | null;
  toAssignedToUserName: string;
  note: string;
  changedBy: string;
  changedAtUtc: string;
}

export interface SupportTicketEligibility {
  tenantId: number;
  tenantName: string;
  subscriptionId: number;
  subscriptionLabel: string;
  supportCoverageMode: string;
  coverageStatus: string;
  coverageValidUntil?: string | null;
  defaultIsChargeable: boolean;
  defaultChargeReason: string;
  currency: string;
  requiresPaymentBeforeWork: boolean;
  canCreateFreeTicket: boolean;
  message: string;
}

export interface SupportTicketFormValue {
  tenantId: number;
  subscriptionId: number;
  title: string;
  description: string;
  category: SupportTicketCategoryCode;
  priority: SupportTicketPriorityCode;
  assignedToUserId: number;
  isChargeable: boolean;
  chargeAmount: number | null;
  currency: string;
  chargeReason: SupportTicketChargeReasonCode;
}

export interface CreateSupportTicketRequest {
  tenantId: number;
  subscriptionId: number;
  title: string;
  description: string;
  category: SupportTicketCategoryCode;
  priority: SupportTicketPriorityCode;
  assignedToUserId?: number | null;
  isChargeable: boolean;
  chargeAmount?: number | null;
  currency?: string | null;
  chargeReason: SupportTicketChargeReasonCode;
}

export interface UpdateSupportTicketRequest extends Omit<CreateSupportTicketRequest, 'tenantId' | 'subscriptionId'> {}

export interface ChangeSupportTicketStatusRequest {
  status: SupportTicketStatusCode;
  note: string;
}

export interface AssignSupportTicketRequest {
  assignedToUserId?: number | null;
  note: string;
}

export interface RecordSupportTicketPaymentRequest {
  paymentDateUtc: string;
  paymentMode: number;
  referenceNumber?: string | null;
  collectedBy: string;
  notes?: string | null;
}

export interface SupportTicketPaymentFormValue {
  paymentDateLocal: string;
  paymentMode: number;
  referenceNumber: string;
  collectedBy: string;
  notes: string;
}

export interface SupportTicketEditorState {
  mode: 'create' | 'edit';
  ticket: SupportTicket | null;
}

export const SUPPORT_TICKETS_SCREEN_KEY = 'supporttickets.list';

export type SupportTicketColumnKey =
  | 'ticketNumber'
  | 'tenantSubscription'
  | 'priority'
  | 'category'
  | 'coverageStatus'
  | 'charge'
  | 'assignedToUserName'
  | 'status'
  | 'createdAtUtc'
  | 'notes';

export type SupportTicketSortOption =
  | 'recent'
  | 'ticketnumber'
  | 'tenantname'
  | 'priority'
  | 'category'
  | 'status'
  | 'createdatutc';

export type SupportTicketColumnDefinition = ScreenColumnDefinition<SupportTicketColumnKey>;
export type SupportTicketColumnPreference = ScreenColumnPreference<SupportTicketColumnKey>;
export type SupportTicketGridPreference = ScreenGridPreference<SupportTicketColumnKey, SupportTicketSortOption>;

export type SupportTicketCategoryCode = 1 | 2 | 3 | 4 | 5 | 99;
export type SupportTicketPriorityCode = 1 | 2 | 3 | 4;
export type SupportTicketChargeReasonCode = 0 | 1 | 2 | 3 | 4 | 5 | 99;
export type SupportTicketStatusCode = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface SupportTicketOption<TValue extends string | number> {
  value: TValue;
  label: string;
  hint?: string;
  searchText?: string;
}

export const SUPPORT_TICKET_CATEGORY_OPTIONS: SupportTicketOption<SupportTicketCategoryCode>[] = [
  { value: 1, label: 'Support' },
  { value: 2, label: 'Bug' },
  { value: 3, label: 'Custom modification' },
  { value: 4, label: 'Installation' },
  { value: 5, label: 'Training' },
  { value: 99, label: 'Other' }
];

export const SUPPORT_TICKET_PRIORITY_OPTIONS: SupportTicketOption<SupportTicketPriorityCode>[] = [
  { value: 1, label: 'Low' },
  { value: 2, label: 'Medium' },
  { value: 3, label: 'High' },
  { value: 4, label: 'Critical' }
];

export const SUPPORT_TICKET_CHARGE_REASON_OPTIONS: SupportTicketOption<SupportTicketChargeReasonCode>[] = [
  { value: 0, label: 'None' },
  { value: 1, label: 'Incident support' },
  { value: 2, label: 'AMC expired' },
  { value: 3, label: 'Custom modification' },
  { value: 4, label: 'Training' },
  { value: 5, label: 'Installation' },
  { value: 99, label: 'Manual override' }
];

export const SUPPORT_TICKET_STATUS_OPTIONS: SupportTicketOption<SupportTicketStatusCode>[] = [
  { value: 1, label: 'New' },
  { value: 2, label: 'Waiting for payment' },
  { value: 3, label: 'Assigned' },
  { value: 4, label: 'In progress' },
  { value: 5, label: 'Waiting for customer' },
  { value: 6, label: 'Resolved' },
  { value: 7, label: 'Closed' },
  { value: 8, label: 'Cancelled' }
];

export const SUPPORT_TICKET_SORT_OPTIONS: ScreenSortOption<SupportTicketSortOption>[] = [
  { value: 'recent', label: 'Newest first' },
  { value: 'ticketnumber', label: 'Ticket number' },
  { value: 'tenantname', label: 'Tenant' },
  { value: 'priority', label: 'Priority' },
  { value: 'category', label: 'Category' },
  { value: 'status', label: 'Status' },
  { value: 'createdatutc', label: 'Created time' }
];

export const SUPPORT_TICKET_COLUMN_DEFINITIONS: SupportTicketColumnDefinition[] = [
  { key: 'ticketNumber', label: 'Ticket', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 200, sortKey: 'ticketnumber', isExportable: true, defaultExportEnabled: true },
  { key: 'tenantSubscription', label: 'Tenant / Subscription', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 270, sortKey: 'tenantname', isExportable: true, defaultExportEnabled: true },
  { key: 'priority', label: 'Priority', dataType: 'status', defaultVisible: true, defaultOrder: 30, defaultWidth: 140, sortKey: 'priority', isExportable: true, defaultExportEnabled: true },
  { key: 'category', label: 'Category', dataType: 'text', defaultVisible: false, defaultOrder: 40, defaultWidth: 150, sortKey: 'category', isExportable: true, defaultExportEnabled: false },
  { key: 'coverageStatus', label: 'Coverage', dataType: 'status', defaultVisible: true, defaultOrder: 50, defaultWidth: 180, isExportable: true, defaultExportEnabled: true },
  { key: 'charge', label: 'Charge', dataType: 'status', defaultVisible: true, defaultOrder: 60, defaultWidth: 150, isExportable: true, defaultExportEnabled: true },
  { key: 'assignedToUserName', label: 'Owner', dataType: 'text', defaultVisible: true, defaultOrder: 70, defaultWidth: 180, isExportable: true, defaultExportEnabled: true },
  { key: 'status', label: 'Status', dataType: 'status', defaultVisible: true, defaultOrder: 80, defaultWidth: 170, sortKey: 'status', isExportable: true, defaultExportEnabled: true },
  { key: 'createdAtUtc', label: 'Created', dataType: 'datetime', defaultVisible: false, defaultOrder: 90, defaultWidth: 180, sortKey: 'createdatutc', isExportable: true, defaultExportEnabled: false },
  { key: 'notes', label: 'Notes', dataType: 'text', defaultVisible: false, defaultOrder: 100, defaultWidth: 220, isExportable: true, defaultExportEnabled: false }
];

export function createDefaultSupportTicketFormValue(): SupportTicketFormValue {
  return {
    tenantId: 0,
    subscriptionId: 0,
    title: '',
    description: '',
    category: 1,
    priority: 2,
    assignedToUserId: 0,
    isChargeable: false,
    chargeAmount: null,
    currency: 'AED',
    chargeReason: 0
  };
}

export function createDefaultSupportTicketPaymentFormValue(collectedBy = ''): SupportTicketPaymentFormValue {
  return {
    paymentDateLocal: toDateTimeLocal(new Date()),
    paymentMode: 2,
    referenceNumber: '',
    collectedBy,
    notes: ''
  };
}

export function createDefaultSupportTicketGridPreference(): SupportTicketGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: SUPPORT_TICKETS_SCREEN_KEY,
    displayName: 'Support tickets list',
    defaultSortBy: 'recent',
    pageSize: 10,
    columns: SUPPORT_TICKET_COLUMN_DEFINITIONS
  });
}

export function toSupportTicketFormValue(ticket: SupportTicket | null): SupportTicketFormValue {
  if (!ticket) {
    return createDefaultSupportTicketFormValue();
  }

  return {
    tenantId: ticket.tenantId,
    subscriptionId: ticket.subscriptionId,
    title: ticket.title,
    description: ticket.description,
    category: parseCategory(ticket.category),
    priority: parsePriority(ticket.priority),
    assignedToUserId: ticket.assignedToUserId ?? 0,
    isChargeable: ticket.isChargeable,
    chargeAmount: ticket.chargeAmount ?? null,
    currency: ticket.currency || 'AED',
    chargeReason: parseChargeReason(ticket.chargeReason)
  };
}

export function toCreateSupportTicketRequest(value: SupportTicketFormValue): CreateSupportTicketRequest {
  return {
    tenantId: value.tenantId,
    subscriptionId: value.subscriptionId,
    title: value.title.trim(),
    description: value.description.trim(),
    category: value.category,
    priority: value.priority,
    assignedToUserId: value.assignedToUserId > 0 ? value.assignedToUserId : null,
    isChargeable: value.isChargeable,
    chargeAmount: value.isChargeable ? value.chargeAmount : null,
    currency: value.isChargeable ? value.currency.trim().toUpperCase() : null,
    chargeReason: value.isChargeable ? value.chargeReason : 0
  };
}

export function toUpdateSupportTicketRequest(value: SupportTicketFormValue): UpdateSupportTicketRequest {
  const request = toCreateSupportTicketRequest(value);
  return {
    title: request.title,
    description: request.description,
    category: request.category,
    priority: request.priority,
    assignedToUserId: request.assignedToUserId,
    isChargeable: request.isChargeable,
    chargeAmount: request.chargeAmount,
    currency: request.currency,
    chargeReason: request.chargeReason
  };
}

export function toRecordSupportTicketPaymentRequest(
  value: SupportTicketPaymentFormValue
): RecordSupportTicketPaymentRequest {
  const paymentDate = new Date(value.paymentDateLocal);
  return {
    paymentDateUtc: Number.isNaN(paymentDate.getTime()) ? new Date().toISOString() : paymentDate.toISOString(),
    paymentMode: value.paymentMode,
    referenceNumber: value.referenceNumber.trim() || null,
    collectedBy: value.collectedBy.trim(),
    notes: value.notes.trim() || null
  };
}

export function toAssignSupportTicketRequest(assignedToUserId: number, note: string): AssignSupportTicketRequest {
  return {
    assignedToUserId: assignedToUserId > 0 ? assignedToUserId : null,
    note: note.trim()
  };
}

export function evaluateSupportTicketDefaults(subscription: SubscriptionLookupItem | null): Pick<SupportTicketFormValue, 'isChargeable' | 'currency' | 'chargeReason'> & { message: string } {
  if (!subscription) {
    return { isChargeable: false, currency: 'AED', chargeReason: 0, message: 'Select a subscription to evaluate support coverage.' };
  }

  if (subscription.commercialModel !== 'OneTime') {
    return {
      isChargeable: false,
      currency: subscription.currency || 'AED',
      chargeReason: 0,
      message: 'Support is included with this recurring subscription.'
    };
  }

  if (subscription.supportCoverageMode === 'AMC') {
    const validUntil = parseDate(subscription.amcValidUntil);
    if (validUntil && validUntil >= startOfToday()) {
      return {
        isChargeable: false,
        currency: subscription.currency || 'AED',
        chargeReason: 0,
        message: `AMC support is active until ${subscription.amcValidUntil}.`
      };
    }

    return {
      isChargeable: true,
      currency: subscription.currency || 'AED',
      chargeReason: 2,
      message: 'AMC is not active. Payment is required before support work starts.'
    };
  }

  return {
    isChargeable: true,
    currency: subscription.currency || 'AED',
    chargeReason: 1,
    message: 'Incident-based support requires payment before work starts.'
  };
}

export function getSupportTicketStatusCode(value: string): SupportTicketStatusCode {
  return parseStatus(value);
}

function parseDate(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfToday() {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate());
}

function parseCategory(value: string): SupportTicketCategoryCode {
  return matchOption(SUPPORT_TICKET_CATEGORY_OPTIONS, value, 1);
}

function parsePriority(value: string): SupportTicketPriorityCode {
  return matchOption(SUPPORT_TICKET_PRIORITY_OPTIONS, value, 2);
}

function parseChargeReason(value: string): SupportTicketChargeReasonCode {
  return matchOption(SUPPORT_TICKET_CHARGE_REASON_OPTIONS, value, 0);
}

function parseStatus(value: string): SupportTicketStatusCode {
  return matchOption(SUPPORT_TICKET_STATUS_OPTIONS, value, 1);
}

function matchOption<TValue extends number>(
  options: SupportTicketOption<TValue>[],
  value: string,
  fallback: TValue
) {
  return options.find((option) => normalize(option.label) === normalize(value))?.value ?? fallback;
}

function normalize(value: string) {
  return value.replace(/\s+/g, '').toLowerCase();
}

function toDateTimeLocal(value: Date) {
  const year = value.getFullYear();
  const month = `${value.getMonth() + 1}`.padStart(2, '0');
  const day = `${value.getDate()}`.padStart(2, '0');
  const hours = `${value.getHours()}`.padStart(2, '0');
  const minutes = `${value.getMinutes()}`.padStart(2, '0');

  return `${year}-${month}-${day}T${hours}:${minutes}`;
}
