import {
  ScreenColumnDefinition,
  ScreenColumnPreference,
  ScreenGridPreference,
  ScreenSortOption
} from '../../../core/screen-preferences/screen-grid-preference.models';
import { createDefaultScreenGridPreference } from '../../../core/screen-preferences/screen-grid-preference.utils';

export interface Product {
  id: number;
  productPublicId: string;
  productName: string;
  productCode: string;
  description?: string | null;
  defaultCurrency: string;
  isActive: boolean;
}

export const PRODUCTS_SCREEN_KEY = 'products.list';

export type ProductColumnKey =
  | 'productName'
  | 'productCode'
  | 'description'
  | 'defaultCurrency'
  | 'isActive';

export type ProductSortOption = 'recent' | 'productname' | 'productcode';

export type ProductColumnDefinition = ScreenColumnDefinition<ProductColumnKey>;
export type ProductColumnPreference = ScreenColumnPreference<ProductColumnKey>;
export type ProductGridPreference = ScreenGridPreference<ProductColumnKey, ProductSortOption>;

export const PRODUCT_SORT_OPTIONS: ScreenSortOption<ProductSortOption>[] = [
  { value: 'recent', label: 'Newest first' },
  { value: 'productname', label: 'Product name' },
  { value: 'productcode', label: 'Product code' }
];

export const PRODUCT_COLUMN_DEFINITIONS: ProductColumnDefinition[] = [
  { key: 'productName', label: 'Product', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 220, sortKey: 'productname', isExportable: true, defaultExportEnabled: true },
  { key: 'productCode', label: 'Product Code', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 170, sortKey: 'productcode', isExportable: true, defaultExportEnabled: true },
  { key: 'description', label: 'Description', dataType: 'text', defaultVisible: false, defaultOrder: 30, defaultWidth: 260, isExportable: true, defaultExportEnabled: false },
  { key: 'defaultCurrency', label: 'Currency', dataType: 'text', defaultVisible: true, defaultOrder: 40, defaultWidth: 120, isExportable: true, defaultExportEnabled: true },
  { key: 'isActive', label: 'Active', dataType: 'boolean', defaultVisible: true, defaultOrder: 50, defaultWidth: 120, isExportable: true, defaultExportEnabled: true }
];

export interface CreateProductRequest {
  productName: string;
  productCode: string;
  description?: string | null;
  defaultCurrency: string;
  isActive: boolean;
}

export interface UpdateProductRequest extends CreateProductRequest {
  confirmLinkedSubscriptionImpact?: boolean;
}

export interface ProductFormValue {
  productName: string;
  productCode: string;
  description: string;
  defaultCurrency: string;
  isActive: boolean;
}

export interface ProductEditorState {
  mode: 'create' | 'edit';
  product: Product | null;
}

export function toProductFormValue(product: Product | null): ProductFormValue {
  return {
    productName: product?.productName ?? '',
    productCode: product?.productCode ?? '',
    description: product?.description ?? '',
    defaultCurrency: product?.defaultCurrency ?? 'AED',
    isActive: product?.isActive ?? true
  };
}

export function toProductRequest(value: ProductFormValue): CreateProductRequest {
  return {
    productName: value.productName.trim(),
    productCode: value.productCode.trim().toUpperCase(),
    description: value.description.trim() || null,
    defaultCurrency: value.defaultCurrency.trim().toUpperCase(),
    isActive: value.isActive
  };
}

export function createDefaultProductGridPreference(): ProductGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: PRODUCTS_SCREEN_KEY,
    displayName: 'Products list',
    defaultSortBy: 'recent',
    pageSize: 10,
    columns: PRODUCT_COLUMN_DEFINITIONS
  });
}
