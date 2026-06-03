export interface RoleOption {
  id: number;
  name: string;
  description?: string | null;
}

export interface RoleSummary {
  id: number;
  rolePublicId: string;
  name: string;
  description?: string | null;
  isSystemRole: boolean;
  isActive: boolean;
  userCount: number;
  permissionCodes: string[];
}

export interface PermissionDefinition {
  id: number;
  permissionPublicId: string;
  code: string;
  module: string;
  action: string;
  displayName: string;
  description?: string | null;
  isActive: boolean;
}

export interface RoleEditorFormValue {
  name: string;
  description: string;
  permissionCodes: string[];
}

export function createDefaultRoleEditorFormValue(): RoleEditorFormValue {
  return {
    name: '',
    description: '',
    permissionCodes: []
  };
}

export function toRoleRequest(value: RoleEditorFormValue) {
  return {
    name: value.name.trim(),
    description: value.description.trim() || null,
    permissionCodes: value.permissionCodes
  };
}
