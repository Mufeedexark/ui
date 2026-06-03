import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';

import {
  PermissionDefinition,
  RoleEditorFormValue,
  RoleSummary,
  createDefaultRoleEditorFormValue
} from '../../../core/auth/authorization.models';

interface PermissionModuleGroup {
  module: string;
  resources: PermissionResourceGroup[];
  permissions: PermissionDefinition[];
  displayOrder: number;
}

interface PermissionResourceGroup {
  resourceKey: string;
  resourceName: string;
  permissions: PermissionDefinition[];
  displayOrder: number;
}

@Component({
  selector: 'app-role-editor-drawer',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatDividerModule,
    MatFormFieldModule,
    MatInputModule,
    MatTooltipModule
  ],
  templateUrl: './role-editor-drawer.component.html',
  styleUrl: './role-editor-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RoleEditorDrawerComponent {
  private readonly formBuilder = inject(FormBuilder);

  readonly opened = input(false);
  readonly submitting = input(false);
  readonly role = input<RoleSummary | null>(null);
  readonly permissions = input<PermissionDefinition[]>([]);

  readonly save = output<RoleEditorFormValue>();
  readonly cancel = output<void>();

  readonly form = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    description: ['', [Validators.maxLength(300)]]
  });

  protected readonly permissionSelection = signal<string[]>([]);
  protected readonly expandedModules = signal<string[]>([]);
  protected readonly expandedResources = signal<string[]>([]);
  protected readonly permissionSelectionInvalid = signal(false);
  protected readonly permissionModules = computed<PermissionModuleGroup[]>(() => {
    const grouped = new Map<string, Map<string, PermissionResourceGroup>>();

    for (const permission of this.permissions()) {
      const moduleName = this.getPermissionModule(permission);
      const resource = this.getPermissionResource(permission);
      const moduleBucket = grouped.get(moduleName) ?? new Map<string, PermissionResourceGroup>();
      const resourceBucket = moduleBucket.get(resource.key) ?? {
        resourceKey: resource.key,
        resourceName: resource.name,
        permissions: [],
        displayOrder: resource.displayOrder
      };

      resourceBucket.permissions.push(permission);
      moduleBucket.set(resource.key, resourceBucket);
      grouped.set(moduleName, moduleBucket);
    }

    return Array.from(grouped.entries())
      .map(([module, resources]) => {
        const resourceGroups = Array.from(resources.values())
          .map((resource) => ({
            ...resource,
            permissions: [...resource.permissions].sort(
              (left, right) => this.getPermissionActionOrder(left) - this.getPermissionActionOrder(right)
            )
          }))
          .sort((left, right) => left.displayOrder - right.displayOrder || left.resourceName.localeCompare(right.resourceName));

        return {
          module,
          resources: resourceGroups,
          permissions: resourceGroups.flatMap((resource) => resource.permissions),
          displayOrder: this.getModuleDisplayOrder(module)
        };
      })
      .sort((left, right) => left.displayOrder - right.displayOrder || left.module.localeCompare(right.module));
  });

  constructor() {
    effect(() => {
      if (!this.opened()) {
        return;
      }

      const editingRole = this.role();
      const defaultValue = createDefaultRoleEditorFormValue();
      const permissionCodes = editingRole?.permissionCodes ?? defaultValue.permissionCodes;

      this.form.reset(
        {
          name: editingRole?.name ?? defaultValue.name,
          description: editingRole?.description ?? defaultValue.description
        },
        { emitEvent: false }
      );
      this.permissionSelection.set([...permissionCodes]);
      this.expandedModules.set(this.getInitialExpandedModules(permissionCodes));
      this.expandedResources.set(this.getInitialExpandedResources(permissionCodes));
      this.permissionSelectionInvalid.set(false);
    });
  }

  protected get isEditMode() {
    return !!this.role();
  }

  protected isPermissionSelected(permissionCode: string) {
    return this.permissionSelection().includes(permissionCode);
  }

  protected isModuleExpanded(moduleName: string) {
    return this.expandedModules().includes(moduleName);
  }

  protected isResourceExpanded(resource: PermissionResourceGroup) {
    return this.expandedResources().includes(resource.resourceKey);
  }

  protected isModuleFullySelected(moduleGroup: PermissionModuleGroup) {
    if (moduleGroup.permissions.length === 0) {
      return false;
    }

    const selected = new Set(this.permissionSelection());
    return moduleGroup.permissions.every((permission) => selected.has(permission.code));
  }

  protected isModulePartiallySelected(moduleGroup: PermissionModuleGroup) {
    const selected = new Set(this.permissionSelection());
    const selectedCount = moduleGroup.permissions.filter((permission) => selected.has(permission.code)).length;
    return selectedCount > 0 && selectedCount < moduleGroup.permissions.length;
  }

  protected isResourceFullySelected(resource: PermissionResourceGroup) {
    if (resource.permissions.length === 0) {
      return false;
    }

    const selected = new Set(this.permissionSelection());
    return resource.permissions.every((permission) => selected.has(permission.code));
  }

  protected isResourcePartiallySelected(resource: PermissionResourceGroup) {
    const selected = new Set(this.permissionSelection());
    const selectedCount = resource.permissions.filter((permission) => selected.has(permission.code)).length;
    return selectedCount > 0 && selectedCount < resource.permissions.length;
  }

  protected getSelectedPermissionCount(moduleGroup: PermissionModuleGroup) {
    const selected = new Set(this.permissionSelection());
    return moduleGroup.permissions.filter((permission) => selected.has(permission.code)).length;
  }

  protected getSelectedResourcePermissionCount(resource: PermissionResourceGroup) {
    const selected = new Set(this.permissionSelection());
    return resource.permissions.filter((permission) => selected.has(permission.code)).length;
  }

  protected toggleModuleExpansion(moduleName: string) {
    const expanded = new Set(this.expandedModules());

    if (expanded.has(moduleName)) {
      expanded.delete(moduleName);
    } else {
      expanded.add(moduleName);
    }

    this.expandedModules.set(Array.from(expanded).sort((left, right) => left.localeCompare(right)));
  }

  protected toggleResourceExpansion(resource: PermissionResourceGroup) {
    const expanded = new Set(this.expandedResources());

    if (expanded.has(resource.resourceKey)) {
      expanded.delete(resource.resourceKey);
    } else {
      expanded.add(resource.resourceKey);
    }

    this.expandedResources.set(Array.from(expanded).sort((left, right) => left.localeCompare(right)));
  }

  protected expandAllModules() {
    this.expandedModules.set(this.permissionModules().map((moduleGroup) => moduleGroup.module));
    this.expandedResources.set(
      this.permissionModules().flatMap((moduleGroup) => moduleGroup.resources.map((resource) => resource.resourceKey))
    );
  }

  protected collapseAllModules() {
    this.expandedModules.set([]);
    this.expandedResources.set([]);
  }

  protected getModuleTooltip(moduleGroup: PermissionModuleGroup) {
    const names = moduleGroup.resources.map((resource) => resource.resourceName).join(', ');
    return `${moduleGroup.module}: ${names}`;
  }

  protected getResourceTooltip(resource: PermissionResourceGroup) {
    const names = resource.permissions.map((permission) => this.getPermissionActionName(permission)).join(', ');
    return `${resource.resourceName}: ${names}`;
  }

  protected getPermissionTooltip(permission: PermissionDefinition) {
    return [this.getPermissionActionName(permission), permission.code, permission.description]
      .filter((value) => !!value)
      .join('\n');
  }

  protected getPermissionActionName(permission: PermissionDefinition) {
    if (permission.code.startsWith('reports.') || permission.code.startsWith('dashboard.')) {
      return this.toDisplayText(permission.code.split('.').at(-1) ?? permission.action);
    }

    if (permission.action) {
      return this.toDisplayText(permission.action);
    }

    const actionSegment = permission.code.split('.').at(-1) ?? permission.displayName;
    return this.toDisplayText(actionSegment);
  }

  protected togglePermission(permissionCode: string, checked: boolean) {
    const selected = new Set(this.permissionSelection());

    if (checked) {
      selected.add(permissionCode);
    } else {
      selected.delete(permissionCode);
    }

    this.permissionSelection.set(Array.from(selected).sort((left, right) => left.localeCompare(right)));
    this.permissionSelectionInvalid.set(this.permissionSelection().length === 0);
  }

  protected toggleModule(moduleGroup: PermissionModuleGroup, checked: boolean) {
    const selected = new Set(this.permissionSelection());

    for (const permission of moduleGroup.permissions) {
      if (checked) {
        selected.add(permission.code);
      } else {
        selected.delete(permission.code);
      }
    }

    this.permissionSelection.set(Array.from(selected).sort((left, right) => left.localeCompare(right)));
    this.permissionSelectionInvalid.set(this.permissionSelection().length === 0);

    if (checked) {
      const expanded = new Set(this.expandedModules());
      expanded.add(moduleGroup.module);
      this.expandedModules.set(Array.from(expanded).sort((left, right) => left.localeCompare(right)));
    }
  }

  protected toggleResource(resource: PermissionResourceGroup, checked: boolean) {
    const selected = new Set(this.permissionSelection());

    for (const permission of resource.permissions) {
      if (checked) {
        selected.add(permission.code);
      } else {
        selected.delete(permission.code);
      }
    }

    this.permissionSelection.set(Array.from(selected).sort((left, right) => left.localeCompare(right)));
    this.permissionSelectionInvalid.set(this.permissionSelection().length === 0);

    if (checked) {
      const expanded = new Set(this.expandedResources());
      expanded.add(resource.resourceKey);
      this.expandedResources.set(Array.from(expanded).sort((left, right) => left.localeCompare(right)));
    }
  }

  protected submit() {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const permissionCodes = this.permissionSelection();
    if (permissionCodes.length === 0) {
      this.permissionSelectionInvalid.set(true);
      return;
    }

    const value = this.form.getRawValue();
    this.save.emit({
      name: value.name.trim(),
      description: value.description.trim(),
      permissionCodes
    });
  }

  private getInitialExpandedModules(selectedPermissionCodes: string[]) {
    const selected = new Set(selectedPermissionCodes);
    const modulesWithSelection = this.permissionModules()
      .filter((moduleGroup) => moduleGroup.permissions.some((permission) => selected.has(permission.code)))
      .map((moduleGroup) => moduleGroup.module);

    if (modulesWithSelection.length > 0) {
      return modulesWithSelection;
    }

    const firstModule = this.permissionModules()[0]?.module;
    return firstModule ? [firstModule] : [];
  }

  private getInitialExpandedResources(selectedPermissionCodes: string[]) {
    const selected = new Set(selectedPermissionCodes);
    const resourcesWithSelection = this.permissionModules()
      .flatMap((moduleGroup) => moduleGroup.resources)
      .filter((resource) => resource.permissions.some((permission) => selected.has(permission.code)))
      .map((resource) => resource.resourceKey);

    if (resourcesWithSelection.length > 0) {
      return resourcesWithSelection;
    }

    const firstResource = this.permissionModules()[0]?.resources[0]?.resourceKey;
    return firstResource ? [firstResource] : [];
  }

  private getPermissionModule(permission: PermissionDefinition) {
    const code = permission.code.toLowerCase();

    if (code.startsWith('dashboard.')) {
      return 'Dashboard';
    }

    if (code.startsWith('tenants.') || code.startsWith('products.') || code.startsWith('plans.')) {
      return 'Masters';
    }

    if (code.startsWith('subscriptions.') || code.startsWith('notifications.')) {
      return 'Subscription Management';
    }

    if (code.startsWith('payments.')) {
      return 'Finance';
    }

    if (code.startsWith('users.') || code.startsWith('roles.')) {
      return 'User Management';
    }

    if (code.startsWith('reports.')) {
      return 'Reports';
    }

    return permission.module || 'General';
  }

  private getPermissionResource(permission: PermissionDefinition) {
    const code = permission.code.toLowerCase();
    const segments = code.split('.');

    if (segments[0] === 'reports') {
      const reportKey = segments.slice(0, -1).join('.');
      const reportName = this.getReportResourceName(reportKey);
      return {
        key: reportKey,
        name: reportName,
        displayOrder: this.getReportDisplayOrder(reportKey)
      };
    }

    if (segments[0] === 'dashboard') {
      const dashboardKey = segments.length === 2 ? 'dashboard.overview' : segments.slice(0, -1).join('.');
      return {
        key: dashboardKey,
        name: dashboardKey === 'dashboard.overview' ? 'Dashboard Overview' : this.toDisplayText(segments.slice(1, -1).join(' ')),
        displayOrder: this.getDashboardDisplayOrder(dashboardKey)
      };
    }

    const resourceKey = segments[0] || permission.module || permission.code;
    return {
      key: resourceKey,
      name: this.getStandardResourceName(resourceKey, permission.displayName),
      displayOrder: this.getStandardResourceDisplayOrder(resourceKey)
    };
  }

  private getPermissionActionOrder(permission: PermissionDefinition) {
    const action = ((
      permission.code.startsWith('reports.') || permission.code.startsWith('dashboard.')
        ? permission.code.split('.').at(-1)
        : permission.action || permission.code.split('.').at(-1) || ''
    ) ?? '').toLowerCase();
    const order: Record<string, number> = {
      view: 10,
      create: 20,
      edit: 30,
      manage: 30,
      record: 30,
      'change status': 40,
      managestatus: 40,
      'change role': 45,
      managerole: 45,
      'activate trial': 50,
      activatetrial: 50,
      cancel: 60,
      'reissue secret': 70,
      reissuesecret: 70,
      'view configuration': 80,
      viewconfiguration: 80,
      'manage configuration': 90,
      manageconfiguration: 90,
      export: 100,
      delete: 110
    };

    return order[action] ?? 500;
  }

  private getModuleDisplayOrder(moduleName: string) {
    const order: Record<string, number> = {
      Dashboard: 10,
      'Subscription Management': 20,
      Finance: 30,
      Masters: 40,
      'User Management': 50,
      Reports: 60
    };

    return order[moduleName] ?? 500;
  }

  private getReportResourceName(reportKey: string) {
    const names: Record<string, string> = {
      'reports.subscriptions.payment-due': 'Payment Due Report',
      'reports.subscriptions.near-expiry': 'Near Expiry Report',
      'reports.subscriptions.trial-ending': 'Trial Ending Report',
      'reports.subscriptions.renewal-due': 'Renewal Due Report',
      'reports.finance.summary': 'Financial Summary Report',
      'reports.finance.collections': 'Collections Report',
      'reports.finance.receivables-aging': 'Receivables Aging Report',
      'reports.tenants.list': 'Tenant List Report'
    };

    return names[reportKey] ?? this.toDisplayText(reportKey.split('.').at(-1) ?? reportKey);
  }

  private getReportDisplayOrder(reportKey: string) {
    const order: Record<string, number> = {
      'reports.subscriptions.payment-due': 10,
      'reports.subscriptions.near-expiry': 20,
      'reports.subscriptions.trial-ending': 30,
      'reports.subscriptions.renewal-due': 40,
      'reports.finance.summary': 50,
      'reports.finance.collections': 60,
      'reports.finance.receivables-aging': 70,
      'reports.tenants.list': 80
    };

    return order[reportKey] ?? 500;
  }

  private getDashboardDisplayOrder(dashboardKey: string) {
    const order: Record<string, number> = {
      'dashboard.overview': 10,
      'dashboard.payment-due': 20,
      'dashboard.overdue': 30,
      'dashboard.near-expiry': 40,
      'dashboard.renewal-due': 50,
      'dashboard.trial-ending': 60,
      'dashboard.grace-ending': 70,
      'dashboard.outstanding-receivables': 80,
      'dashboard.collections': 90,
      'dashboard.active-subscriptions': 100,
      'dashboard.tenant-coverage': 110,
      'dashboard.operational-posture': 120,
      'dashboard.finance-snapshot': 130,
      'dashboard.recent-payments': 140,
      'dashboard.recent-subscriptions': 150,
      'dashboard.risk-tenants': 160
    };

    return order[dashboardKey] ?? 500;
  }

  private getStandardResourceName(resourceKey: string, fallback: string) {
    const names: Record<string, string> = {
      tenants: 'Tenants',
      products: 'Products',
      plans: 'Plans',
      subscriptions: 'Subscriptions',
      payments: 'Payments',
      notifications: 'Notifications',
      users: 'Users',
      roles: 'Roles'
    };

    return names[resourceKey] ?? this.toDisplayText(fallback);
  }

  private getStandardResourceDisplayOrder(resourceKey: string) {
    const order: Record<string, number> = {
      subscriptions: 10,
      notifications: 20,
      payments: 10,
      tenants: 10,
      products: 20,
      plans: 30,
      users: 10,
      roles: 20
    };

    return order[resourceKey] ?? 500;
  }

  private toDisplayText(value: string) {
    const normalized = value
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[-_.]+/g, ' ')
      .trim();

    return normalized.replace(/\w\S*/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
  }
}
