import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, finalize, forkJoin, map, of } from 'rxjs';

import {
  PermissionDefinition,
  RoleEditorFormValue,
  RoleSummary
} from '../../../core/auth/authorization.models';
import { APP_PERMISSIONS } from '../../../core/auth/app-permissions';
import { SessionService } from '../../../core/auth/session.service';
import { readApiErrorMessage } from '../../../core/http/api-error.utils';
import { RoleAdminApiService } from './role-admin-api.service';

@Injectable()
export class RolesFacade {
  private readonly roleAdminApi = inject(RoleAdminApiService);
  private readonly sessionService = inject(SessionService);

  readonly canViewRoles = computed(() => this.sessionService.hasPermission(APP_PERMISSIONS.roles.view));
  readonly canManageRoles = computed(() => this.sessionService.hasPermission(APP_PERMISSIONS.roles.manage));
  readonly roles = signal<RoleSummary[]>([]);
  readonly permissions = signal<PermissionDefinition[]>([]);
  readonly isLoading = signal(false);
  readonly isSavingRole = signal(false);
  readonly deletingRoleId = signal<number | null>(null);
  readonly roleStatusSavingId = signal<number | null>(null);
  readonly isRoleDrawerOpen = signal(false);
  readonly editingRole = signal<RoleSummary | null>(null);

  readonly customRoleCount = computed(() => this.roles().filter((role) => !role.isSystemRole).length);
  readonly activeRoleCount = computed(() => this.roles().filter((role) => role.isActive).length);
  readonly totalPermissionCount = computed(() => this.permissions().length);

  initialize(): Observable<unknown> {
    if (!this.canViewRoles()) {
      this.roles.set([]);
      this.permissions.set([]);
      return of(null);
    }

    return this.refresh();
  }

  refresh(): Observable<unknown> {
    this.isLoading.set(true);

    return forkJoin({
      roles: this.loadRoles(),
      permissions: this.loadPermissions()
    }).pipe(finalize(() => this.isLoading.set(false)));
  }

  openCreateRoleDrawer() {
    if (!this.canManageRoles()) {
      return;
    }

    this.editingRole.set(null);
    this.isRoleDrawerOpen.set(true);
  }

  openEditRoleDrawer(role: RoleSummary) {
    if (!this.canManageRoles()) {
      return;
    }

    this.editingRole.set(role);
    this.isRoleDrawerOpen.set(true);
  }

  closeRoleDrawer() {
    this.isRoleDrawerOpen.set(false);
    this.editingRole.set(null);
  }

  saveRole(value: RoleEditorFormValue) {
    this.isSavingRole.set(true);

    const request$ = this.editingRole()
      ? this.roleAdminApi.updateRole(this.editingRole()!.id, value)
      : this.roleAdminApi.createRole(value);

    return request$.pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to save role.');
        }

        return response.data;
      }),
      finalize(() => this.isSavingRole.set(false))
    );
  }

  changeRoleStatus(roleId: number, isActive: boolean) {
    this.roleStatusSavingId.set(roleId);

    return this.roleAdminApi.changeStatus(roleId, isActive).pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to update role status.');
        }

        return response.data;
      }),
      finalize(() => this.roleStatusSavingId.set(null))
    );
  }

  deleteRole(roleId: number) {
    this.deletingRoleId.set(roleId);

    return this.roleAdminApi.deleteRole(roleId).pipe(
      map((response) => {
        if (!response.success) {
          throw new Error(response.message || response.errors[0] || 'Unable to delete role.');
        }

        return response.message || 'Role deleted successfully.';
      }),
      finalize(() => this.deletingRoleId.set(null))
    );
  }

  canDeleteRole(role: RoleSummary) {
    return !role.isSystemRole && role.userCount === 0;
  }

  resolveError(error: unknown, fallback: string) {
    return readApiErrorMessage(error, fallback);
  }

  private loadRoles() {
    return this.roleAdminApi.getRoles().pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to load roles.');
        }

        const roles = [...response.data].sort((left, right) => left.name.localeCompare(right.name));
        this.roles.set(roles);
        return roles;
      })
    );
  }

  private loadPermissions() {
    return this.roleAdminApi.getPermissions().pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to load permissions.');
        }

        const permissions = [...response.data].sort((left, right) => {
          const moduleCompare = left.module.localeCompare(right.module);
          return moduleCompare !== 0 ? moduleCompare : left.displayName.localeCompare(right.displayName);
        });

        this.permissions.set(permissions);
        return permissions;
      })
    );
  }
}
