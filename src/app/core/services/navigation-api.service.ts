import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map, of, shareReplay, tap } from 'rxjs';

import { ApiResponse } from '../models/api-response.model';

export interface NavigationMenu {
  menuKey: string;
  menuName: string;
  description: string;
  route: string;
  icon: string;
  displayOrder: number;
}

export interface NavigationModule {
  moduleKey: string;
  moduleName: string;
  displayOrder: number;
  menus: NavigationMenu[];
}

export interface NavigationCatalog {
  standaloneMenus: NavigationMenu[];
  modules: NavigationModule[];
}

const EMPTY_NAVIGATION_CATALOG: NavigationCatalog = {
  standaloneMenus: [],
  modules: []
};

@Injectable({ providedIn: 'root' })
export class NavigationApiService {
  private readonly http = inject(HttpClient);
  private readonly catalogState = signal<NavigationCatalog | null>(null);
  private loadInFlight$?: Observable<NavigationCatalog>;

  readonly catalog = this.catalogState.asReadonly();
  readonly standaloneMenus = computed(() => this.catalogState()?.standaloneMenus ?? []);
  readonly modules = computed(() => this.catalogState()?.modules ?? []);

  load(force = false) {
    if (!force && this.catalogState()) {
      return of(this.catalogState()!);
    }

    if (!force && this.loadInFlight$) {
      return this.loadInFlight$;
    }

    const request$ = this.http.get<ApiResponse<NavigationCatalog>>('/navigation/catalog').pipe(
      map((response) => response.data ?? EMPTY_NAVIGATION_CATALOG),
      tap((catalog) => this.catalogState.set(catalog)),
      shareReplay(1)
    );

    this.loadInFlight$ = request$;
    request$.subscribe({
      complete: () => {
        this.loadInFlight$ = undefined;
      },
      error: () => {
        this.loadInFlight$ = undefined;
      }
    });

    return request$;
  }

  updateModuleOrder(moduleKey: string, orderedMenuKeys: string[]) {
    return this.http
      .put<ApiResponse<NavigationCatalog>>(`/navigation/modules/${encodeURIComponent(moduleKey)}/order`, {
        orderedMenuKeys
      })
      .pipe(
        map((response) => response.data ?? EMPTY_NAVIGATION_CATALOG),
        tap((catalog) => this.catalogState.set(catalog))
      );
  }
}
