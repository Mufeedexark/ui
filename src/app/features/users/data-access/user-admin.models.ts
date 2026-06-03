import { ChangePasswordRequest, RegisterUserRequest } from '../../../core/auth/auth.models';
import {
  ScreenColumnDefinition,
  ScreenColumnPreference,
  ScreenGridPreference,
  ScreenSortOption
} from '../../../core/screen-preferences/screen-grid-preference.models';
import { createDefaultScreenGridPreference } from '../../../core/screen-preferences/screen-grid-preference.utils';

export interface AdminUser {
  id: number;
  userPublicId: string;
  roleId: number;
  userName: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  isActive: boolean;
  createdAtUtc: string;
  lastLoginAtUtc?: string | null;
}

export interface ChangePasswordFormValue {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface RegisterAdminUserFormValue {
  firstName: string;
  lastName: string;
  userName: string;
  email: string;
  password: string;
  confirmPassword: string;
  roleId: number | null;
}

export const USERS_SCREEN_KEY = 'users.list';

export type UserListColumnKey =
  | 'userName'
  | 'displayName'
  | 'email'
  | 'role'
  | 'status'
  | 'createdAtUtc'
  | 'lastLoginAtUtc'
  | 'userPublicId';

export type UserListSortOption = 'username' | 'email' | 'role' | 'status' | 'lastLoginAtUtc';
export type UserListColumnDefinition = ScreenColumnDefinition<UserListColumnKey>;
export type UserListColumnPreference = ScreenColumnPreference<UserListColumnKey>;
export type UserListGridPreference = ScreenGridPreference<UserListColumnKey, UserListSortOption>;

export const USER_LIST_SORT_OPTIONS: ScreenSortOption<UserListSortOption>[] = [
  { value: 'username', label: 'User name' },
  { value: 'email', label: 'Email' },
  { value: 'role', label: 'Role' },
  { value: 'status', label: 'Status' },
  { value: 'lastLoginAtUtc', label: 'Last login' }
];

export const USER_LIST_COLUMN_DEFINITIONS: UserListColumnDefinition[] = [
  { key: 'userName', label: 'User Name', dataType: 'text', defaultVisible: true, defaultOrder: 10, defaultWidth: 170, sortKey: 'username', isExportable: true, defaultExportEnabled: true },
  { key: 'displayName', label: 'Name', dataType: 'text', defaultVisible: true, defaultOrder: 20, defaultWidth: 200, isExportable: true, defaultExportEnabled: true },
  { key: 'email', label: 'Email', dataType: 'text', defaultVisible: true, defaultOrder: 30, defaultWidth: 220, sortKey: 'email', isExportable: true, defaultExportEnabled: true },
  { key: 'role', label: 'Role', dataType: 'text', defaultVisible: true, defaultOrder: 40, defaultWidth: 150, sortKey: 'role', isExportable: true, defaultExportEnabled: true },
  { key: 'status', label: 'Status', dataType: 'status', defaultVisible: true, defaultOrder: 50, defaultWidth: 120, sortKey: 'status', isExportable: true, defaultExportEnabled: true },
  { key: 'createdAtUtc', label: 'Created At', dataType: 'datetime', defaultVisible: true, defaultOrder: 60, defaultWidth: 180, isExportable: true, defaultExportEnabled: true },
  { key: 'lastLoginAtUtc', label: 'Last Login', dataType: 'datetime', defaultVisible: false, defaultOrder: 70, defaultWidth: 180, sortKey: 'lastLoginAtUtc', isExportable: true, defaultExportEnabled: false },
  { key: 'userPublicId', label: 'User Public ID', dataType: 'text', defaultVisible: false, defaultOrder: 80, defaultWidth: 220, isExportable: true, defaultExportEnabled: false }
];

export function createDefaultUserListGridPreference(): UserListGridPreference {
  return createDefaultScreenGridPreference({
    screenKey: USERS_SCREEN_KEY,
    displayName: 'Users list',
    defaultSortBy: 'username',
    pageSize: 10,
    columns: USER_LIST_COLUMN_DEFINITIONS
  });
}

export function createDefaultRegisterAdminUserFormValue(): RegisterAdminUserFormValue {
  return {
    firstName: '',
    lastName: '',
    userName: '',
    email: '',
    password: '',
    confirmPassword: '',
    roleId: null
  };
}

export function toRegisterUserRequest(value: RegisterAdminUserFormValue): RegisterUserRequest {
  return {
    firstName: value.firstName.trim(),
    lastName: value.lastName.trim(),
    userName: value.userName.trim(),
    email: value.email.trim(),
    password: value.password,
    roleId: value.roleId
  };
}

export function toChangePasswordRequest(value: ChangePasswordFormValue): ChangePasswordRequest {
  return {
    currentPassword: value.currentPassword,
    newPassword: value.newPassword
  };
}
