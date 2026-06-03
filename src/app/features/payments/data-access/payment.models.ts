import {
  ScreenColumnDefinition,
  ScreenColumnPreference,
  ScreenGridPreference,
  ScreenSortOption
} from '../../../core/screen-preferences/screen-grid-preference.models';
import { createDefaultScreenGridPreference } from '../../../core/screen-preferences/screen-grid-preference.utils';
export { getPaymentPurposeLabel } from '../../../core/finance/payment-purpose.utils';

export interface Payment {
  id: number;
  paymentPublicId: string;
  subscriptionId: number;
  tenantId: number;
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

export const PAYMENTS_SCREEN_KEY = 'payments.list';

export type PaymentColumnKey =
  | 'paymentPurpose'
  | 'referenceNumber'
  | 'paymentMode'
  | 'amount'
  | 'currency'
  | 'paymentDateUtc'
  | 'chequeDate'
  | 'collectedBy'
  | 'tenantName'
  | 'productCode'
  | 'productName'
  | 'planCode'
  | 'planName'
  | 'subscriptionLabel'
  | 'subscriptionMeta'
  | 'status'
  | 'isRenewalPayment'
  | 'attachmentPath'
  | 'notes';

export type PaymentSortOption =
  | 'recent'
  | 'paymentPurpose'
  | 'paymentDateUtc'
  | 'referenceNumber'
  | 'paymentMode'
  | 'amount'
  | 'currency'
  | 'collectedBy'
  | 'tenantName'
  | 'productCode'
  | 'productName'
  | 'planCode'
  | 'planName'
  | 'status';

export type PaymentColumnDefinition = ScreenColumnDefinition<PaymentColumnKey>;
export type PaymentColumnPreference = ScreenColumnPreference<PaymentColumnKey>;
export type PaymentGridPreference = ScreenGridPreference<PaymentColumnKey, PaymentSortOption>;

export const PAYMENT_SORT_OPTIONS: ScreenSortOption<PaymentSortOption>[] = [
  { value: 'recent', label: 'Newest first' },
  { value: 'paymentPurpose', label: 'Payment purpose' },
  { value: 'paymentDateUtc', label: 'Payment date' },
  { value: 'referenceNumber', label: 'Reference number' },
  { value: 'paymentMode', label: 'Payment mode' },
  { value: 'amount', label: 'Amount' },
  { value: 'currency', label: 'Currency' },
  { value: 'collectedBy', label: 'Collected by' },
  { value: 'tenantName', label: 'Tenant name' },
  { value: 'productCode', label: 'Product code' },
  { value: 'productName', label: 'Product name' },
  { value: 'planCode', label: 'Plan code' },
  { value: 'planName', label: 'Plan name' },
  { value: 'status', label: 'Status' }
];

export const PAYMENT_COLUMN_DEFINITIONS: PaymentColumnDefinition[] = [
  { key: 'paymentPurpose', label: 'Payment Purpose', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 180, sortKey: 'paymentPurpose', isExportable: true, defaultExportEnabled: true },
  { key: 'referenceNumber', label: 'Reference Number', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 180, sortKey: 'referenceNumber', isExportable: true, defaultExportEnabled: true },
  { key: 'paymentMode', label: 'Payment Mode', dataType: 'text', defaultVisible: true, defaultOrder: 30, defaultWidth: 150, sortKey: 'paymentMode', isExportable: true, defaultExportEnabled: true },
  { key: 'amount', label: 'Amount', dataType: 'currency', defaultVisible: true, defaultOrder: 40, defaultWidth: 140, sortKey: 'amount', isExportable: true, defaultExportEnabled: true },
  { key: 'currency', label: 'Currency', dataType: 'text', defaultVisible: false, defaultOrder: 50, defaultWidth: 100, sortKey: 'currency', isExportable: true, defaultExportEnabled: false },
  { key: 'paymentDateUtc', label: 'Payment Date', dataType: 'datetime', defaultVisible: true, defaultOrder: 60, defaultWidth: 190, sortKey: 'paymentDateUtc', isExportable: true, defaultExportEnabled: true },
  { key: 'chequeDate', label: 'Cheque Date', dataType: 'date', defaultVisible: false, defaultOrder: 70, defaultWidth: 150, isExportable: true, defaultExportEnabled: false },
  { key: 'collectedBy', label: 'Collected By', dataType: 'text', defaultVisible: true, defaultOrder: 80, defaultWidth: 170, sortKey: 'collectedBy', isExportable: true, defaultExportEnabled: true },
  { key: 'tenantName', label: 'Tenant Name', dataType: 'text', defaultVisible: true, defaultOrder: 90, defaultWidth: 210, sortKey: 'tenantName', isExportable: true, defaultExportEnabled: true },
  { key: 'productCode', label: 'Product Code', dataType: 'text', defaultVisible: true, defaultOrder: 100, defaultWidth: 135, sortKey: 'productCode', isExportable: true, defaultExportEnabled: true },
  { key: 'productName', label: 'Product Name', dataType: 'text', defaultVisible: true, defaultOrder: 110, defaultWidth: 210, sortKey: 'productName', isExportable: true, defaultExportEnabled: true },
  { key: 'planCode', label: 'Plan Code', dataType: 'text', defaultVisible: true, defaultOrder: 120, defaultWidth: 125, sortKey: 'planCode', isExportable: true, defaultExportEnabled: true },
  { key: 'planName', label: 'Plan Name', dataType: 'text', defaultVisible: true, defaultOrder: 130, defaultWidth: 190, sortKey: 'planName', isExportable: true, defaultExportEnabled: true },
  { key: 'subscriptionLabel', label: 'Subscription', dataType: 'text', defaultVisible: false, defaultOrder: 140, defaultWidth: 240, isExportable: true, defaultExportEnabled: false },
  { key: 'subscriptionMeta', label: 'Subscription Meta', dataType: 'text', defaultVisible: false, defaultOrder: 150, defaultWidth: 220, isExportable: true, defaultExportEnabled: false },
  { key: 'status', label: 'Status', dataType: 'status', defaultVisible: true, defaultOrder: 160, defaultWidth: 140, sortKey: 'status', isExportable: true, defaultExportEnabled: true },
  { key: 'isRenewalPayment', label: 'Renewal Payment', dataType: 'boolean', defaultVisible: false, defaultOrder: 170, defaultWidth: 140, isExportable: true, defaultExportEnabled: false },
  { key: 'attachmentPath', label: 'Attachment', dataType: 'text', defaultVisible: false, defaultOrder: 180, defaultWidth: 180, isExportable: true, defaultExportEnabled: false },
  { key: 'notes', label: 'Notes', dataType: 'text', defaultVisible: false, defaultOrder: 190, defaultWidth: 220, isExportable: true, defaultExportEnabled: false }
];

export interface PaymentFormValue {
  subscriptionId: number;
  entries: PaymentBatchEntryFormValue[];
  currency: string;
  paymentDateLocal: string;
  paymentMode: number;
  referenceNumber: string;
  chequeDate: string;
  collectedBy: string;
  attachmentFile: File | null;
  notes: string;
}

export interface PaymentModeOption {
  value: number;
  label: string;
  hint: string;
}

export type PaymentPurposeCode = 1 | 2 | 3 | 4 | 5;

export interface PaymentPurposeOption {
  value: PaymentPurposeCode;
  label: string;
  hint: string;
}

export interface PaymentBatchEntryFormValue {
  paymentPurpose: PaymentPurposeCode;
  amount: number;
}

export interface RecordPaymentsResult {
  payments: Payment[];
  totalAmount: number;
  currency: string;
}

export interface PaymentStatusOption {
  value: string;
  tone: 'success' | 'warning' | 'neutral' | 'danger';
}

export const PAYMENT_MODE_OPTIONS: PaymentModeOption[] = [
  { value: 1, label: 'Cash', hint: 'Cash collected offline or at the counter.' },
  { value: 2, label: 'Bank transfer', hint: 'Bank transfer or account settlement.' },
  { value: 3, label: 'Cheque', hint: 'Cheque-based payment awaiting bank realization.' },
  { value: 4, label: 'UPI', hint: 'UPI or equivalent instant account transfer.' },
  { value: 5, label: 'Card', hint: 'Card collection processed outside this platform.' },
  { value: 99, label: 'Other', hint: 'Any manual mode that does not match the standard set.' }
];

export const PAYMENT_STATUS_OPTIONS: PaymentStatusOption[] = [
  { value: 'PendingVerification', tone: 'warning' },
  { value: 'Confirmed', tone: 'success' },
  { value: 'Rejected', tone: 'danger' },
  { value: 'Voided', tone: 'neutral' }
];

export function createDefaultPaymentFormValue(collectedBy = ''): PaymentFormValue {
  return {
    subscriptionId: 0,
    entries: [],
    currency: 'AED',
    paymentDateLocal: toDateTimeLocal(new Date()),
    paymentMode: 2,
    referenceNumber: '',
    chequeDate: '',
    collectedBy,
    attachmentFile: null,
    notes: ''
  };
}

export function toRecordPaymentFormData(value: PaymentFormValue): FormData {
  const paymentDate = new Date(value.paymentDateLocal);
  const payload = new FormData();

  payload.set('subscriptionId', `${value.subscriptionId}`);
  payload.set('currency', value.currency.trim().toUpperCase());
  payload.set('paymentDateUtc', Number.isNaN(paymentDate.getTime()) ? new Date().toISOString() : paymentDate.toISOString());
  payload.set('paymentMode', `${value.paymentMode}`);
  payload.set('collectedBy', value.collectedBy.trim());
  value.entries.forEach((entry, index) => {
    payload.set(`entries[${index}].paymentPurpose`, `${entry.paymentPurpose}`);
    payload.set(`entries[${index}].amount`, `${entry.amount}`);
  });

  const referenceNumber = value.referenceNumber.trim();
  if (referenceNumber) {
    payload.set('referenceNumber', referenceNumber);
  }

  const chequeDate = value.chequeDate.trim();
  if (chequeDate) {
    payload.set('chequeDate', chequeDate);
  }

  if (value.attachmentFile) {
    payload.set('attachment', value.attachmentFile, value.attachmentFile.name);
  }

  const notes = value.notes.trim();
  if (notes) {
    payload.set('notes', notes);
  }

  return payload;
}

function toDateTimeLocal(value: Date) {
  const year = value.getFullYear();
  const month = `${value.getMonth() + 1}`.padStart(2, '0');
  const day = `${value.getDate()}`.padStart(2, '0');
  const hours = `${value.getHours()}`.padStart(2, '0');
  const minutes = `${value.getMinutes()}`.padStart(2, '0');

  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function createDefaultPaymentGridPreference(): PaymentGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: PAYMENTS_SCREEN_KEY,
    displayName: 'Payments list',
    defaultSortBy: 'recent',
    pageSize: 10,
    columns: PAYMENT_COLUMN_DEFINITIONS
  });
}
