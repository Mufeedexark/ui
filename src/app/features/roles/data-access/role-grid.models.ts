import {
  ScreenColumnDefinition,
  ScreenColumnPreference,
  ScreenGridPreference,
  ScreenSortOption
} from '../../../core/screen-preferences/screen-grid-preference.models';
import { createDefaultScreenGridPreference } from '../../../core/screen-preferences/screen-grid-preference.utils';

export const ROLES_SCREEN_KEY = 'roles.list';

export type RoleListColumnKey =
  | 'name'
  | 'description'
  | 'type'
  | 'status'
  | 'userCount'
  | 'permissionCount'
  | 'rolePublicId';

export type RoleListSortOption = 'name' | 'type' | 'status' | 'userCount' | 'permissionCount';
export type RoleListColumnDefinition = ScreenColumnDefinition<RoleListColumnKey>;
export type RoleListColumnPreference = ScreenColumnPreference<RoleListColumnKey>;
export type RoleListGridPreference = ScreenGridPreference<RoleListColumnKey, RoleListSortOption>;

export const ROLE_LIST_SORT_OPTIONS: ScreenSortOption<RoleListSortOption>[] = [
  { value: 'name', label: 'Role name' },
  { value: 'type', label: 'Type' },
  { value: 'status', label: 'Status' },
  { value: 'userCount', label: 'Assigned users' },
  { value: 'permissionCount', label: 'Permissions' }
];

export const ROLE_LIST_COLUMN_DEFINITIONS: RoleListColumnDefinition[] = [
  { key: 'name', label: 'Role Name', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 190, sortKey: 'name', isExportable: true, defaultExportEnabled: true },
  { key: 'description', label: 'Description', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 260, isExportable: true, defaultExportEnabled: true },
  { key: 'type', label: 'Type', dataType: 'text', defaultVisible: true, defaultOrder: 30, defaultWidth: 130, sortKey: 'type', isExportable: true, defaultExportEnabled: true },
  { key: 'status', label: 'Status', dataType: 'status', defaultVisible: true, defaultOrder: 40, defaultWidth: 120, sortKey: 'status', isExportable: true, defaultExportEnabled: true },
  { key: 'userCount', label: 'Assigned Users', dataType: 'number', defaultVisible: true, defaultOrder: 50, defaultWidth: 130, sortKey: 'userCount', isExportable: true, defaultExportEnabled: true },
  { key: 'permissionCount', label: 'Permissions', dataType: 'number', defaultVisible: true, defaultOrder: 60, defaultWidth: 130, sortKey: 'permissionCount', isExportable: true, defaultExportEnabled: true },
  { key: 'rolePublicId', label: 'Role Public ID', dataType: 'text', defaultVisible: false, defaultOrder: 70, defaultWidth: 220, isExportable: true, defaultExportEnabled: false }
];

export function createDefaultRoleListGridPreference(): RoleListGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: ROLES_SCREEN_KEY,
    displayName: 'Roles list',
    defaultSortBy: 'name',
    pageSize: 10,
    columns: ROLE_LIST_COLUMN_DEFINITIONS
  });
}
