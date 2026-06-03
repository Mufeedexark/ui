import { CommonModule, DatePipe } from '@angular/common';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { debounceTime, distinctUntilChanged, finalize } from 'rxjs';

import { SessionService } from '../../../../core/auth/session.service';
import { readApiErrorMessage } from '../../../../core/http/api-error.utils';
import { getPageRangeLabel } from '../../../../core/pagination/pagination.utils';
import {
  cloneScreenPreference,
  mapApiScreenPreference,
  toUpdateScreenPreferenceRequest
} from '../../../../core/screen-preferences/screen-grid-preference.utils';
import { ScreenColumnPreference } from '../../../../core/screen-preferences/screen-grid-preference.models';
import {
  GridSortDirection,
  getColumnSortKey,
  getNextGridSortDirection,
  isGridColumnSorted
} from '../../../../core/screen-preferences/screen-grid-sort.utils';
import { GridExportService } from '../../../../core/services/grid-export.service';
import { UIScreenPreferenceApiService } from '../../../../core/services/ui-screen-preference-api.service';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { SearchableSelectComponent } from '../../../../shared/ui/searchable-select/searchable-select.component';
import {
  createPageSizeOptions,
  mapSortOptionsToSearchableSelectOptions,
  toSearchableSelectOptions
} from '../../../../shared/ui/searchable-select/searchable-select.utils';
import {
  ScreenGridPreferenceFormValue
} from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import { ScreenGridPreferencesDialogComponent } from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import {
  AdminUser,
  ChangePasswordFormValue,
  RegisterAdminUserFormValue,
  USER_LIST_SORT_OPTIONS,
  UserListColumnKey,
  UserListGridPreference,
  UserListSortOption,
  createDefaultUserListGridPreference
} from '../../data-access/user-admin.models';
import { UsersFacade } from '../../data-access/users.facade';
import { RegisterAdminUserDrawerComponent } from '../../ui/register-admin-user-drawer.component';

@Component({
  selector: 'app-user-account-page',
  standalone: true,
  imports: [
    CommonModule,
    DragDropModule,
    FormsModule,
    ReactiveFormsModule,
    DatePipe,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    MatSidenavModule,
    MatSnackBarModule,
    MatTooltipModule,
    PageHeaderComponent,
    SearchableSelectComponent,
    RegisterAdminUserDrawerComponent,
    ScreenGridPreferencesDialogComponent
  ],
  providers: [UsersFacade],
  templateUrl: './user-account-page.component.html',
  styleUrl: './user-account-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UserAccountPageComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly snackBar = inject(MatSnackBar);
  private readonly sessionService = inject(SessionService);
  private readonly gridExportService = inject(GridExportService);
  private readonly screenPreferenceApi = inject(UIScreenPreferenceApiService);

  protected readonly facade = inject(UsersFacade);
  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly pageSizeControl = new FormControl(10, { nonNullable: true });
  protected readonly sortControl = new FormControl<UserListSortOption>('username', { nonNullable: true });
  protected readonly sortOptions = USER_LIST_SORT_OPTIONS;
  protected readonly sortSelectOptions = mapSortOptionsToSearchableSelectOptions(this.sortOptions);
  protected readonly pageSizeOptions = createPageSizeOptions([10, 20, 50, 100, 0]);
  protected readonly defaultScreenPreference = createDefaultUserListGridPreference();
  protected readonly sortDirection = signal<GridSortDirection>('asc');
  protected readonly canPersonalizeView = this.sessionService.isAuthenticated();

  protected readonly isPreferenceDialogOpen = signal(false);
  protected readonly isPreferenceSaving = signal(false);
  protected readonly resizingColumnKey = signal<UserListColumnKey | null>(null);
  protected readonly screenPreference = signal<UserListGridPreference>(createDefaultUserListGridPreference());
  protected readonly visibleColumns = computed(() =>
    this.screenPreference().columns
      .filter((column) => column.isVisible)
      .sort((left, right) => left.displayOrder - right.displayOrder)
  );
  protected readonly exportColumns = computed(() =>
    this.screenPreference().columns
      .filter((column) => column.isExportable && column.isExportEnabled)
      .sort((left, right) => left.displayOrder - right.displayOrder)
  );
  protected readonly tableTemplateColumns = computed(() => {
    const dataColumns = this.visibleColumns().length
      ? this.visibleColumns().map((column) => `minmax(${column.width ?? 140}px, ${column.width ?? 140}px)`).join(' ')
      : 'minmax(12rem, 1fr)';
    return `${dataColumns} max-content`;
  });
  protected readonly hasUserResults = computed(() => this.facade.users().length > 0);
  protected readonly pageRangeLabel = computed(() => {
    return getPageRangeLabel(
      this.facade.totalCount(),
      this.facade.pageNumber(),
      this.facade.pageSize(),
      '0 users',
      'All {count} users'
    );
  });
  protected readonly roleSelectOptions = computed(() =>
    toSearchableSelectOptions(
      this.facade.roleOptions().map((role) => ({
        value: role.id,
        label: role.name,
        searchText: role.name
      }))
    )
  );

  protected readonly changePasswordForm = this.formBuilder.nonNullable.group({
    currentPassword: ['', [Validators.required, Validators.minLength(8)]],
    newPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(100)]],
    confirmPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(100)]]
  });

  constructor() {
    this.initializePreference();

    this.facade.initialize().subscribe({
      next: () => {
        return;
      },
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to load user administration data.'), 'Dismiss', {
          duration: 5000
        });
      }
    });

    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.facade.setSearchTerm(value);
        this.reloadUsers();
      });

    this.pageSizeControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.facade.setPageSize(value);
      this.reloadUsers();
    });

    this.sortControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.sortDirection.set('asc');
      this.facade.setSort(value, this.sortDirection());
      this.reloadUsers();
    });
  }

  @HostListener('document:pointermove', ['$event'])
  protected handleDocumentPointerMove(event: PointerEvent) {
    if (!this.resizeState) {
      return;
    }

    const nextWidth = Math.max(
      90,
      Math.min(420, this.resizeState.startWidth + (event.clientX - this.resizeState.startX))
    );

    this.updateColumnWidth(this.resizeState.columnKey, nextWidth);
  }

  @HostListener('document:pointerup')
  protected handleDocumentPointerUp() {
    if (!this.resizeState) {
      return;
    }

    this.resizeState = null;
    this.resizingColumnKey.set(null);
    this.persistGridLayoutSilently('Unable to save column width.');
  }

  protected trackByUser = (_index: number, user: AdminUser) => user.id;
  protected trackByColumn = (_index: number, column: { columnKey: UserListColumnKey }) => column.columnKey;

  protected refreshUsers() {
    if (!this.facade.canViewUsers()) {
      return;
    }

    this.reloadUsers(true);
  }

  protected togglePreferenceDialog() {
    this.isPreferenceDialogOpen.update((value) => !value);
  }

  protected closePreferenceDialog() {
    this.isPreferenceDialogOpen.set(false);
  }

  protected reorderVisibleColumns(event: CdkDragDrop<ScreenColumnPreference<UserListColumnKey>[]>) {
    if (event.previousIndex === event.currentIndex) {
      return;
    }

    const reordered = [...this.visibleColumns()];
    moveItemInArray(reordered, event.previousIndex, event.currentIndex);
    const hiddenColumns = this.screenPreference().columns
      .filter((column) => !column.isVisible)
      .sort((left, right) => left.displayOrder - right.displayOrder);

    this.applyColumnCollection([...reordered, ...hiddenColumns]);
    this.persistGridLayoutSilently('Unable to save column order.');
  }

  protected startColumnResize(
    event: PointerEvent,
    columnKey: UserListColumnKey,
    width: number | null | undefined
  ) {
    event.preventDefault();
    event.stopPropagation();

    this.resizeState = {
      columnKey,
      startX: event.clientX,
      startWidth: width ?? 140
    };
    this.resizingColumnKey.set(columnKey);
  }

  protected sortByColumn(column: ScreenColumnPreference<UserListColumnKey>, event: MouseEvent) {
    event.stopPropagation();
    const sortKey = getColumnSortKey<UserListSortOption>(column);

    if (!sortKey) {
      return;
    }

    const nextDirection = getNextGridSortDirection(this.sortControl.value, sortKey, this.sortDirection());
    this.sortDirection.set(nextDirection);
    this.sortControl.setValue(sortKey, { emitEvent: false });
    this.facade.setSort(sortKey, nextDirection);
    this.reloadUsers();
  }

  protected isSortedColumn(column: ScreenColumnPreference<UserListColumnKey>) {
    return isGridColumnSorted(column, this.sortControl.value);
  }

  protected savePreferences(value: ScreenGridPreferenceFormValue<UserListColumnKey, UserListSortOption>) {
    this.isPreferenceSaving.set(true);
    this.screenPreferenceApi
      .updatePreference(this.defaultScreenPreference.screenKey, toUpdateScreenPreferenceRequest(value))
      .pipe(finalize(() => this.isPreferenceSaving.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to save user grid settings.');
          }

          this.applyPreference(this.toScreenPreference(response.data), true);
          this.isPreferenceDialogOpen.set(false);
          this.snackBar.open('User grid updated.', 'Close', { duration: 3000 });
        },
        error: (error: unknown) => {
          this.snackBar.open(readApiErrorMessage(error, 'Unable to save user grid settings.'), 'Dismiss', {
            duration: 5000
          });
        }
      });
  }

  protected exportUsers() {
    if (!this.facade.canViewUsers()) {
      return;
    }

    const count = this.gridExportService.exportCsv({
      fileName: 'internal-users',
      rows: this.facade.users(),
      columns: this.exportColumns().map((column) => ({
        header: column.label,
        value: (user: AdminUser) => this.getColumnExportValue(user, column.columnKey)
      }))
    });

    this.snackBar.open(
      count ? `Exported ${count} user row(s).` : 'No user rows available to export.',
      'Close',
      { duration: 3000 }
    );
  }

  protected openRegisterDrawer() {
    if (!this.facade.canCreateUsers()) {
      return;
    }

    this.facade.openRegisterDrawer();
  }

  protected closeRegisterDrawer() {
    this.facade.closeRegisterDrawer();
  }

  protected saveAdminUser(value: RegisterAdminUserFormValue) {
    if (!this.facade.canCreateUsers()) {
      return;
    }

    this.facade.registerAdminUser(value).subscribe({
      next: (createdUser) => {
        this.snackBar.open(
          `${createdUser.firstName || createdUser.userName} has been created as ${createdUser.role}.`,
          'Close',
          { duration: 4000 }
        );
        this.facade.closeRegisterDrawer();
        this.reloadUsers();
      },
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to create admin user.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  protected updateUserRole(user: AdminUser, roleId: number) {
    if (!this.facade.canManageUserRoles()) {
      return;
    }

    if (user.roleId === roleId) {
      return;
    }

    this.facade.updateUserRole(user.id, roleId).subscribe({
      next: (updatedUser) => {
        this.snackBar.open(`${updatedUser.userName} is now assigned to ${updatedUser.role}.`, 'Close', {
          duration: 3500
        });
        this.reloadUsers();
      },
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to update user role.'), 'Dismiss', {
          duration: 5000
        });
        this.reloadUsers();
      }
    });
  }

  protected toggleUserStatus(user: AdminUser) {
    if (!this.facade.canManageUserStatus()) {
      return;
    }

    this.facade.changeUserStatus(user.id, !user.isActive).subscribe({
      next: (updatedUser) => {
        this.snackBar.open(
          `${updatedUser.userName} is now ${updatedUser.isActive ? 'active' : 'inactive'}.`,
          'Close',
          { duration: 3500 }
        );
        this.reloadUsers();
      },
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to update user status.'), 'Dismiss', {
          duration: 5000
        });
        this.reloadUsers();
      }
    });
  }

  protected previousPage() {
    if (this.facade.pageNumber() <= 1 || this.facade.isLoadingUsers()) {
      return;
    }

    this.facade.setPage(this.facade.pageNumber() - 1);
    this.reloadUsers();
  }

  protected nextPage() {
    if (this.facade.pageNumber() >= this.facade.totalPages() || this.facade.isLoadingUsers()) {
      return;
    }

    this.facade.setPage(this.facade.pageNumber() + 1);
    this.reloadUsers();
  }

  protected submitChangePassword() {
    if (this.changePasswordForm.invalid || this.facade.isChangingPassword()) {
      this.changePasswordForm.markAllAsTouched();
      return;
    }

    const value = this.changePasswordForm.getRawValue();
    if (value.newPassword !== value.confirmPassword) {
      this.changePasswordForm.controls.confirmPassword.setErrors({ mismatch: true });
      return;
    }

    this.facade.changePassword(value as ChangePasswordFormValue).subscribe({
      next: (message) => {
        this.changePasswordForm.reset({
          currentPassword: '',
          newPassword: '',
          confirmPassword: ''
        });
        this.snackBar.open(message || 'Password changed successfully.', 'Close', { duration: 4000 });
      },
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to change password.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  protected signOut() {
    this.sessionService.logout().subscribe();
  }

  protected getRoleTone(role?: string | null) {
    switch (role) {
      case 'SuperAdmin':
        return 'role-chip--super';
      case 'FinanceAdmin':
        return 'role-chip--finance';
      case 'ReadOnlyAdmin':
        return 'role-chip--readonly';
      default:
        return 'role-chip--subscription';
    }
  }

  protected getColumnText(user: AdminUser, columnKey: UserListColumnKey) {
    switch (columnKey) {
      case 'userName':
        return user.userName;
      case 'displayName':
        return `${user.firstName} ${user.lastName}`.trim() || user.userName;
      case 'email':
        return user.email;
      case 'role':
        return user.role;
      case 'status':
        return user.isActive ? 'Active' : 'Inactive';
      case 'createdAtUtc':
        return user.createdAtUtc;
      case 'lastLoginAtUtc':
        return user.lastLoginAtUtc ?? 'No successful login yet';
      case 'userPublicId':
        return user.userPublicId;
      default:
        return '';
    }
  }

  protected isStatusColumn(columnKey: UserListColumnKey) {
    return columnKey === 'status';
  }

  private initializePreference() {
    this.screenPreferenceApi.getPreference(this.defaultScreenPreference.screenKey).subscribe({
      next: (response) => {
        const preference = response.success && response.data
          ? this.toScreenPreference(response.data)
          : cloneScreenPreference(createDefaultUserListGridPreference());
        this.applyPreference(preference);
      },
      error: () => {
        this.applyPreference(cloneScreenPreference(createDefaultUserListGridPreference()));
      }
    });
  }

  private applyPreference(preference: UserListGridPreference, reload = false) {
    this.screenPreference.set(preference);
    this.pageSizeControl.setValue(preference.pageSize, { emitEvent: false });
    this.sortControl.setValue(preference.defaultSortBy, { emitEvent: false });
    this.facade.setPageSize(preference.pageSize);
    this.sortDirection.set('asc');
    this.facade.setSort(preference.defaultSortBy, this.sortDirection());

    if (reload && this.facade.canViewUsers()) {
      this.reloadUsers();
    }
  }

  private toScreenPreference(preference: Parameters<typeof mapApiScreenPreference>[0]) {
    return mapApiScreenPreference(preference, createDefaultUserListGridPreference(), USER_LIST_SORT_OPTIONS);
  }

  private applyColumnCollection(columns: ScreenColumnPreference<UserListColumnKey>[]) {
    this.screenPreference.update((preference) => ({
      ...preference,
      columns: columns.map((column, index) => ({
        ...column,
        displayOrder: (index + 1) * 10
      }))
    }));
  }

  private updateColumnWidth(columnKey: UserListColumnKey, width: number) {
    this.screenPreference.update((preference) => ({
      ...preference,
      columns: preference.columns.map((column) =>
        column.columnKey === columnKey
          ? {
              ...column,
              width
            }
          : column
      )
    }));
  }

  private persistGridLayoutSilently(errorMessage: string) {
    const preference = this.screenPreference();
    this.screenPreferenceApi
      .updatePreference(
        this.defaultScreenPreference.screenKey,
        toUpdateScreenPreferenceRequest({
          pageSize: preference.pageSize,
          defaultSortBy: preference.defaultSortBy,
          columns: preference.columns
        })
      )
      .subscribe({
        error: (error: unknown) => {
          this.snackBar.open(readApiErrorMessage(error, errorMessage), 'Dismiss', {
            duration: 5000
          });
        }
      });
  }

  private getColumnExportValue(user: AdminUser, columnKey: UserListColumnKey) {
    switch (columnKey) {
      case 'status':
        return user.isActive;
      default:
        return this.getColumnText(user, columnKey);
    }
  }

  private reloadUsers(showErrorToast = false) {
    this.facade.loadUsers().subscribe({
      error: (error: unknown) => {
        if (showErrorToast) {
          this.snackBar.open(this.facade.resolveError(error, 'Unable to refresh users.'), 'Dismiss', {
            duration: 5000
          });
        }
      }
    });
  }

  private resizeState: {
    columnKey: UserListColumnKey;
    startX: number;
    startWidth: number;
  } | null = null;
}
