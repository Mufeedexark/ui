import { BreakpointObserver } from '@angular/cdk/layout';
import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatMenuModule } from '@angular/material/menu';
import { MatDrawer, MatSidenavModule } from '@angular/material/sidenav';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map, startWith } from 'rxjs';

import { SessionService } from '../auth/session.service';
import { NavigationApiService } from '../services/navigation-api.service';
import { APP_DASHBOARD_NAVIGATION_ITEM, APP_NAVIGATION_GROUPS, NavigationGroup, NavigationItem } from './navigation';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    MatButtonModule,
    MatDividerModule,
    MatMenuModule,
    MatSidenavModule
  ],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppShellComponent {
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly router = inject(Router);
  private readonly navigationApi = inject(NavigationApiService);
  protected readonly sessionService = inject(SessionService);
  private readonly expandedGroupKeys = signal<ReadonlySet<string> | null>(null);

  protected readonly isCompact = toSignal(
    this.breakpointObserver.observe('(max-width: 960px)').pipe(map((result) => result.matches)),
    { initialValue: false }
  );

  protected readonly currentView = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      startWith(null),
      map(() => {
        let routeSnapshot = this.router.routerState.snapshot.root;
        while (routeSnapshot.firstChild) {
          routeSnapshot = routeSnapshot.firstChild;
        }
        const data = routeSnapshot.data ?? {};

        return {
          eyebrow: (data['eyebrow'] as string | undefined) ?? 'Subscription operations',
          title: (data['title'] as string | undefined) ?? 'Dashboard',
          description:
            (data['description'] as string | undefined) ??
            'Manage the commercial lifecycle for every tenant, plan, and subscription.'
        };
      })
    ),
    {
      initialValue: {
        eyebrow: 'Subscription operations',
        title: 'Dashboard',
        description: 'Manage the commercial lifecycle for every tenant, plan, and subscription.'
      }
    }
  );

  protected readonly currentPath = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      startWith(null),
      map(() => this.getCurrentPath())
    ),
    { initialValue: this.getCurrentPath() }
  );

  constructor() {
    this.navigationApi.load().subscribe({
      error: () => void 0
    });
  }

  protected readonly standaloneMenus = computed<NavigationItem[]>(() => {
    const apiMenus = this.navigationApi.standaloneMenus();
    if (apiMenus.length > 0) {
      return apiMenus.map((menu) => ({
        label: menu.menuName,
        description: menu.description,
        route: menu.route,
        icon: menu.icon
      }));
    }

    return [APP_DASHBOARD_NAVIGATION_ITEM];
  });

  protected readonly navigationGroups = computed(() => {
    const apiGroups = this.navigationApi.modules();
    if (apiGroups.length > 0) {
      return apiGroups.map<NavigationGroup>((group) => ({
        key: group.moduleKey,
        label: group.moduleName,
        items: group.menus.map((menu) => ({
          label: menu.menuName,
          description: menu.description,
          route: menu.route,
          icon: menu.icon
        }))
      }));
    }

    return APP_NAVIGATION_GROUPS
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) => !item.permissions?.length || this.sessionService.hasPermission(...item.permissions)
        )
      }))
      .filter((group) => group.items.length > 0);
  });

  protected isGroupExpanded(group: NavigationGroup) {
    const expandedKeys = this.expandedGroupKeys();
    return expandedKeys ? expandedKeys.has(group.key) : this.isGroupActive(group);
  }

  protected isGroupActive(group: NavigationGroup) {
    return group.items.some((item) => this.isRouteActive(item.route));
  }

  protected toggleGroup(group: NavigationGroup) {
    this.expandedGroupKeys.update((current) => {
      if (current?.has(group.key)) {
        return new Set<string>();
      }

      return new Set([group.key]);
    });
  }

  protected selectNavigationItem(group: NavigationGroup, drawer: MatDrawer) {
    this.expandedGroupKeys.set(new Set([group.key]));
    this.closeIfCompact(drawer);
  }

  protected selectStandaloneNavigationItem(drawer: MatDrawer) {
    this.expandedGroupKeys.set(new Set<string>());
    this.closeIfCompact(drawer);
  }

  protected closeIfCompact(drawer: MatDrawer) {
    if (this.isCompact()) {
      void drawer.close();
    }
  }

  protected logout() {
    this.sessionService.logout().subscribe();
  }

  private isRouteActive(route: string) {
    const path = this.currentPath();
    return this.isRouteActiveForPath(route, path);
  }

  private isRouteActiveForPath(route: string, path: string) {
    return route === '/dashboard'
      ? path === route
      : path === route || path.startsWith(`${route}/`);
  }

  private getCurrentPath() {
    return this.router.url.split('?')[0].split('#')[0] || '/dashboard';
  }
}
