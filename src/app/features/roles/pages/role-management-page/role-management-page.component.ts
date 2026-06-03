import { CommonModule } from '@angular/common';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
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

import { RoleSummary } from '../../../../core/auth/authorization.models';
import { readApiErrorMessage } from '../../../../core/http/api-error.utils';
import { getPageRangeLabel, getTotalPages } from '../../../../core/pagination/pagination.utils';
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
import { ConfirmationDialogService } from '../../../../core/services/confirmation-dialog.service';
import { GridExportService } from '../../../../core/services/grid-export.service';
import { UIScreenPreferenceApiService } from '../../../../core/services/ui-screen-preference-api.service';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { SearchableSelectComponent } from '../../../../shared/ui/searchable-select/searchable-select.component';
import {
  createPageSizeOptions,
  mapSortOptionsToSearchableSelectOptions
} from '../../../../shared/ui/searchable-select/searchable-select.utils';
import {
  ScreenGridPreferenceFormValue
} from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import { ScreenGridPreferencesDialogComponent } from '../../../../shared/ui/screen-grid-preferences-dialog/screen-grid-preferences-dialog.component';
import {
  ROLE_LIST_SORT_OPTIONS,
  ROLES_SCREEN_KEY,
  RoleListColumnKey,
  RoleListGridPreference,
  RoleListSortOption,
  createDefaultRoleListGridPreference
} from '../../data-access/role-grid.models';
import { RolesFacade } from '../../data-access/roles.facade';
import { RoleEditorDrawerComponent } from '../../ui/role-editor-drawer.component';

@Component({
  selector: 'app-role-management-page',
  standalone: true,
  imports: [
    CommonModule,
    DragDropModule,
    ReactiveFormsModule,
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
    RoleEditorDrawerComponent,
    ScreenGridPreferencesDialogComponent
  ],
  providers: [RolesFacade],
  templateUrl: './role-management-page.component.html',
  styleUrl: './role-management-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RoleManagementPageComponent {
  private readonly snackBar = inject(MatSnackBar);
  private readonly gridExportService = inject(GridExportService);
  private readonly screenPreferenceApi = inject(UIScreenPreferenceApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirmationDialog = inject(ConfirmationDialogService);

  protected readonly facade = inject(RolesFacade);
  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly pageSizeControl = new FormControl(10, { nonNullable: true });
  protected readonly sortControl = new FormControl<RoleListSortOption>('name', { nonNullable: true });
  protected readonly sortOptions = ROLE_LIST_SORT_OPTIONS;
  protected readonly sortSelectOptions = mapSortOptionsToSearchableSelectOptions(this.sortOptions);
  protected readonly pageSizeOptions = createPageSizeOptions([10, 20, 50, 100, 0]);
  protected readonly defaultScreenPreference = createDefaultRoleListGridPreference();
  protected readonly sortDirection = signal<GridSortDirection>('asc');
  protected readonly isPreferenceDialogOpen = signal(false);
  protected readonly isPreferenceSaving = signal(false);
  protected readonly resizingColumnKey = signal<RoleListColumnKey | null>(null);
  protected readonly screenPreference = signal<RoleListGridPreference>(createDefaultRoleListGridPreference());
  protected readonly pageNumber = signal(1);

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
  protected readonly filteredRoles = computed(() => {
    const search = this.searchControl.value.trim().toLowerCase();
    const sortBy = this.sortControl.value;
    const roles = [...this.facade.roles()];

    const filtered = search
      ? roles.filter((role) =>
          role.name.toLowerCase().includes(search) ||
          (role.description ?? '').toLowerCase().includes(search) ||
          role.rolePublicId.toLowerCase().includes(search) ||
          role.permissionCodes.some((code) => code.toLowerCase().includes(search))
        )
      : roles;

    return filtered.sort((left, right) => {
      const result = this.compareRoles(left, right, sortBy);
      return this.sortDirection() === 'desc' ? -result : result;
    });
  });
  protected readonly totalCount = computed(() => this.filteredRoles().length);
  protected readonly totalPages = computed(() => getTotalPages(this.totalCount(), this.pageSizeControl.value));
  protected readonly visibleRoles = computed(() => {
    const roles = this.filteredRoles();
    const pageSize = this.pageSizeControl.value;
    if (pageSize === 0) {
      return roles;
    }

    const start = (this.pageNumber() - 1) * pageSize;
    return roles.slice(start, start + pageSize);
  });
  protected readonly hasResults = computed(() => this.visibleRoles().length > 0);
  protected readonly pageRangeLabel = computed(() =>
    getPageRangeLabel(this.totalCount(), this.pageNumber(), this.pageSizeControl.value, '0 roles', 'All {count} roles')
  );

  constructor() {
    this.initializePreference();

    this.facade.initialize().subscribe({
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to load roles and permissions.'), 'Dismiss', {
          duration: 5000
        });
      }
    });

    this.searchControl.valueChanges
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.pageNumber.set(1));

    this.pageSizeControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.pageNumber.set(1);
    });

    this.sortControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.sortDirection.set('asc');
      this.pageNumber.set(1);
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

  protected trackByRole = (_index: number, role: RoleSummary) => role.id;
  protected trackByColumn = (_index: number, column: { columnKey: RoleListColumnKey }) => column.columnKey;

  protected refreshRoles(showToast = false) {
    this.facade.refresh().subscribe({
      next: () => {
        if (showToast) {
          this.snackBar.open('Roles and permissions refreshed.', 'Close', { duration: 3000 });
        }
      },
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to refresh roles.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  protected togglePreferenceDialog() {
    this.isPreferenceDialogOpen.update((value) => !value);
  }

  protected closePreferenceDialog() {
    this.isPreferenceDialogOpen.set(false);
  }

  protected reorderVisibleColumns(event: CdkDragDrop<ScreenColumnPreference<RoleListColumnKey>[]>) {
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
    columnKey: RoleListColumnKey,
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

  protected sortByColumn(column: ScreenColumnPreference<RoleListColumnKey>, event: MouseEvent) {
    event.stopPropagation();
    const sortKey = getColumnSortKey<RoleListSortOption>(column);

    if (!sortKey) {
      return;
    }

    this.sortDirection.set(getNextGridSortDirection(this.sortControl.value, sortKey, this.sortDirection()));
    this.sortControl.setValue(sortKey, { emitEvent: false });
    this.pageNumber.set(1);
  }

  protected isSortedColumn(column: ScreenColumnPreference<RoleListColumnKey>) {
    return isGridColumnSorted(column, this.sortControl.value);
  }

  protected savePreferences(value: ScreenGridPreferenceFormValue<RoleListColumnKey, RoleListSortOption>) {
    this.isPreferenceSaving.set(true);
    this.screenPreferenceApi
      .updatePreference(ROLES_SCREEN_KEY, toUpdateScreenPreferenceRequest(value))
      .pipe(finalize(() => this.isPreferenceSaving.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to save role grid settings.');
          }

          this.applyPreference(this.toScreenPreference(response.data));
          this.isPreferenceDialogOpen.set(false);
          this.snackBar.open('Role grid updated.', 'Close', { duration: 3000 });
        },
        error: (error: unknown) => {
          this.snackBar.open(readApiErrorMessage(error, 'Unable to save role grid settings.'), 'Dismiss', {
            duration: 5000
          });
        }
      });
  }

  protected exportRoles() {
    const count = this.gridExportService.exportCsv({
      fileName: 'roles-and-permissions',
      rows: this.visibleRoles(),
      columns: this.exportColumns().map((column) => ({
        header: column.label,
        value: (role: RoleSummary) => this.getColumnExportValue(role, column.columnKey)
      }))
    });

    this.snackBar.open(
      count ? `Exported ${count} role row(s).` : 'No roles available to export.',
      'Close',
      { duration: 3000 }
    );
  }

  protected openCreateRoleDrawer() {
    this.facade.openCreateRoleDrawer();
  }

  protected openEditRoleDrawer(role: RoleSummary) {
    this.facade.openEditRoleDrawer(role);
  }

  protected closeDrawer() {
    this.facade.closeRoleDrawer();
  }

  protected saveRole(value: { name: string; description: string; permissionCodes: string[] }) {
    const isEdit = !!this.facade.editingRole();

    this.facade.saveRole(value).subscribe({
      next: (savedRole) => {
        this.snackBar.open(
          isEdit ? `${savedRole.name} has been updated.` : `${savedRole.name} has been created.`,
          'Close',
          { duration: 4000 }
        );
        this.facade.closeRoleDrawer();
        this.refreshRoles();
      },
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to save role.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  protected toggleRoleStatus(role: RoleSummary) {
    this.facade.changeRoleStatus(role.id, !role.isActive).subscribe({
      next: (updatedRole) => {
        this.snackBar.open(
          `${updatedRole.name} is now ${updatedRole.isActive ? 'active' : 'inactive'}.`,
          'Close',
          { duration: 3500 }
        );
        this.refreshRoles();
      },
      error: (error: unknown) => {
        this.snackBar.open(this.facade.resolveError(error, 'Unable to update role status.'), 'Dismiss', {
          duration: 5000
        });
      }
    });
  }

  protected deleteRole(role: RoleSummary) {
    if (!this.facade.canDeleteRole(role)) {
      return;
    }

    this.confirmationDialog
      .confirm({
        title: `Delete ${role.name}?`,
        message: 'This permanently removes the custom role once it has no assigned users. This action cannot be undone.',
        confirmLabel: 'Delete role',
        tone: 'danger'
      })
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }

        this.facade.deleteRole(role.id).subscribe({
          next: (message) => {
            this.snackBar.open(message, 'Close', { duration: 4000 });
            this.refreshRoles();
          },
          error: (error: unknown) => {
            this.snackBar.open(this.facade.resolveError(error, 'Unable to delete role.'), 'Dismiss', {
              duration: 5000
            });
          }
        });
      });
  }

  protected getColumnText(role: RoleSummary, columnKey: RoleListColumnKey) {
    switch (columnKey) {
      case 'name':
        return role.name;
      case 'description':
        return role.description || 'Permission bundle used to gate page access and action-level capabilities.';
      case 'type':
        return role.isSystemRole ? 'System' : 'Custom';
      case 'status':
        return role.isActive ? 'Active' : 'Inactive';
      case 'userCount':
        return `${role.userCount}`;
      case 'permissionCount':
        return `${role.permissionCodes.length}`;
      case 'rolePublicId':
        return role.rolePublicId;
      default:
        return '';
    }
  }

  protected isStatusColumn(columnKey: RoleListColumnKey) {
    return columnKey === 'status' || columnKey === 'type';
  }

  private initializePreference() {
    this.screenPreferenceApi.getPreference(ROLES_SCREEN_KEY).subscribe({
      next: (response) => {
        const preference = response.success && response.data
          ? this.toScreenPreference(response.data)
          : cloneScreenPreference(createDefaultRoleListGridPreference());
        this.applyPreference(preference);
      },
      error: () => {
        this.applyPreference(cloneScreenPreference(createDefaultRoleListGridPreference()));
      }
    });
  }

  private applyPreference(preference: RoleListGridPreference) {
    this.screenPreference.set(preference);
    this.pageSizeControl.setValue(preference.pageSize, { emitEvent: false });
    this.sortControl.setValue(preference.defaultSortBy, { emitEvent: false });
    this.sortDirection.set('asc');
    this.pageNumber.set(1);
  }

  private toScreenPreference(preference: Parameters<typeof mapApiScreenPreference>[0]) {
    return mapApiScreenPreference(preference, createDefaultRoleListGridPreference(), ROLE_LIST_SORT_OPTIONS);
  }

  private applyColumnCollection(columns: ScreenColumnPreference<RoleListColumnKey>[]) {
    this.screenPreference.update((preference) => ({
      ...preference,
      columns: columns.map((column, index) => ({
        ...column,
        displayOrder: (index + 1) * 10
      }))
    }));
  }

  private updateColumnWidth(columnKey: RoleListColumnKey, width: number) {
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
        ROLES_SCREEN_KEY,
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

  private getColumnExportValue(role: RoleSummary, columnKey: RoleListColumnKey) {
    switch (columnKey) {
      case 'status':
        return role.isActive;
      case 'type':
        return role.isSystemRole;
      case 'userCount':
        return role.userCount;
      case 'permissionCount':
        return role.permissionCodes.length;
      default:
        return this.getColumnText(role, columnKey);
    }
  }

  private compareRoles(left: RoleSummary, right: RoleSummary, sortBy: RoleListSortOption) {
    switch (sortBy) {
      case 'type':
        return this.compareText(left.isSystemRole ? 'System' : 'Custom', right.isSystemRole ? 'System' : 'Custom');
      case 'status':
        return this.compareText(left.isActive ? 'Active' : 'Inactive', right.isActive ? 'Active' : 'Inactive');
      case 'userCount':
        return left.userCount - right.userCount || this.compareText(left.name, right.name);
      case 'permissionCount':
        return left.permissionCodes.length - right.permissionCodes.length || this.compareText(left.name, right.name);
      default:
        return this.compareText(left.name, right.name);
    }
  }

  private compareText(left: string, right: string) {
    return left.localeCompare(right);
  }

  private resizeState: {
    columnKey: RoleListColumnKey;
    startX: number;
    startWidth: number;
  } | null = null;
}
