import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, finalize, forkJoin, map, of } from 'rxjs';

import { APP_PERMISSIONS } from '../../../core/auth/app-permissions';
import { RoleOption } from '../../../core/auth/authorization.models';
import { AuthApiService } from '../../../core/auth/auth-api.service';
import { SessionService } from '../../../core/auth/session.service';
import { readApiErrorMessage } from '../../../core/http/api-error.utils';
import { getTotalPages } from '../../../core/pagination/pagination.utils';
import { UserAdminApiService } from './user-admin-api.service';
import {
  AdminUser,
  ChangePasswordFormValue,
  RegisterAdminUserFormValue,
  toChangePasswordRequest,
  toRegisterUserRequest
} from './user-admin.models';

@Injectable()
export class UsersFacade {
  private readonly authApi = inject(AuthApiService);
  private readonly userAdminApi = inject(UserAdminApiService);
  private readonly sessionService = inject(SessionService);

  readonly currentUser = this.sessionService.user;
  readonly displayName = this.sessionService.displayName;
  readonly canViewUsers = computed(() => this.sessionService.hasPermission(APP_PERMISSIONS.users.view));
  readonly canCreateUsers = computed(() => this.sessionService.hasPermission(APP_PERMISSIONS.users.create));
  readonly canManageUserRoles = computed(() => this.sessionService.hasPermission(APP_PERMISSIONS.users.manageRole));
  readonly canManageUserStatus = computed(() => this.sessionService.hasPermission(APP_PERMISSIONS.users.manageStatus));
  readonly canManageUsers = computed(
    () => this.canViewUsers() || this.canCreateUsers() || this.canManageUserRoles() || this.canManageUserStatus()
  );
  readonly isRegisterDrawerOpen = signal(false);
  readonly isRegistering = signal(false);
  readonly isChangingPassword = signal(false);
  readonly isLoadingUsers = signal(false);
  readonly roleSavingUserId = signal<number | null>(null);
  readonly statusSavingUserId = signal<number | null>(null);
  readonly users = signal<AdminUser[]>([]);
  readonly roleOptions = signal<RoleOption[]>([]);
  readonly pageNumber = signal(1);
  readonly pageSize = signal(10);
  readonly totalCount = signal(0);
  readonly searchTerm = signal('');
  readonly sortBy = signal('username');
  readonly sortDirection = signal<'asc' | 'desc'>('asc');
  readonly totalPages = computed(() => getTotalPages(this.totalCount(), this.pageSize()));

  initialize(): Observable<unknown> {
    if (!this.canViewUsers() && !this.canCreateUsers()) {
      this.users.set([]);
      this.totalCount.set(0);
      this.roleOptions.set([]);
      return of(null);
    }

    return forkJoin({
      users: this.canViewUsers() ? this.loadUsers() : of([]),
      assignableRoles:
        this.canCreateUsers() || this.canManageUserRoles() ? this.loadAssignableRoles() : of([])
    });
  }

  loadUsers() {
    if (!this.canViewUsers()) {
      return of([]);
    }

    this.isLoadingUsers.set(true);

    return this.userAdminApi
      .getPaged({
        pageNumber: this.pageNumber(),
        pageSize: this.pageSize(),
        searchTerm: this.searchTerm(),
        sortBy: this.sortBy(),
        sortDirection: this.sortDirection()
      })
      .pipe(
        map((response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load users.');
          }

          this.users.set(response.data.items);
          this.totalCount.set(response.data.totalCount);
          this.pageNumber.set(response.data.pageNumber);
          this.pageSize.set(response.data.pageSize);
          return response.data.items;
        }),
        finalize(() => this.isLoadingUsers.set(false))
      );
  }

  loadAssignableRoles() {
    return this.userAdminApi.getAssignableRoles().pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to load roles.');
        }

        const roles = response.data
          .map((role) => ({
            id: role.id,
            name: role.name,
            description: role.description
          }))
          .sort((left, right) => left.name.localeCompare(right.name));

        this.roleOptions.set(roles);
        return roles;
      })
    );
  }

  setSearchTerm(searchTerm: string) {
    this.searchTerm.set(searchTerm);
    this.pageNumber.set(1);
  }

  setPage(pageNumber: number) {
    this.pageNumber.set(pageNumber);
  }

  setPageSize(pageSize: number) {
    this.pageSize.set(pageSize);
    this.pageNumber.set(1);
  }

  setSortBy(sortBy: string) {
    this.setSort(sortBy);
  }

  setSort(sortBy: string, sortDirection: 'asc' | 'desc' = 'asc') {
    this.sortBy.set(sortBy);
    this.sortDirection.set(sortDirection);
    this.pageNumber.set(1);
  }

  openRegisterDrawer() {
    if (!this.canCreateUsers()) {
      return;
    }

    this.isRegisterDrawerOpen.set(true);
  }

  closeRegisterDrawer() {
    this.isRegisterDrawerOpen.set(false);
  }

  registerAdminUser(value: RegisterAdminUserFormValue) {
    this.isRegistering.set(true);

    return this.authApi.register(toRegisterUserRequest(value)).pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to create admin user.');
        }

        return response.data;
      }),
      finalize(() => this.isRegistering.set(false))
    );
  }

  changePassword(value: ChangePasswordFormValue) {
    this.isChangingPassword.set(true);

    return this.sessionService.changePassword(toChangePasswordRequest(value)).pipe(
      finalize(() => this.isChangingPassword.set(false))
    );
  }

  updateUserRole(userId: number, roleValue: string | number) {
    this.roleSavingUserId.set(userId);

    const matchedRole = this.roleOptions().find((item) => item.name === roleValue || item.id === Number(roleValue));
    const roleId = matchedRole?.id ?? Number(roleValue);

    return this.userAdminApi.updateRole(userId, roleId).pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to update user role.');
        }

        return response.data;
      }),
      finalize(() => this.roleSavingUserId.set(null))
    );
  }

  changeUserStatus(userId: number, isActive: boolean) {
    this.statusSavingUserId.set(userId);

    return this.userAdminApi.changeStatus(userId, isActive).pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to update user status.');
        }

        return response.data;
      }),
      finalize(() => this.statusSavingUserId.set(null))
    );
  }

  isCurrentUser(userId: number) {
    return this.currentUser()?.id === userId;
  }

  resolveError(error: unknown, fallback: string) {
    return readApiErrorMessage(error, fallback);
  }
}
