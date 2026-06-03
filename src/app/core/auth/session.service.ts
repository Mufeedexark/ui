import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, of, shareReplay, tap } from 'rxjs';

import { ApiResponse } from '../models/api-response.model';
import { AuthApiService } from './auth-api.service';
import { AUTH_SESSION_STORAGE_KEY } from './auth-storage.constants';
import {
  AuthTokenResponse,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  LoginRequest
} from './auth.models';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly authApi = inject(AuthApiService);
  private readonly router = inject(Router);
  private readonly sessionState = signal<AuthTokenResponse | null>(this.readSession());

  private refreshInFlight$?: Observable<string | null>;

  readonly session = this.sessionState.asReadonly();
  readonly user = computed(() => this.sessionState()?.user ?? null);
  readonly permissions = computed(() => this.user()?.permissions ?? []);
  readonly isAuthenticated = computed(() => {
    const session = this.sessionState();
    return !!session?.refreshToken && !this.isExpired(session.refreshTokenExpiresAtUtc);
  });
  readonly displayName = computed(() => {
    const user = this.user();
    if (!user) {
      return 'Guest';
    }

    return `${user.firstName} ${user.lastName}`.trim() || user.userName;
  });

  login(payload: LoginRequest) {
    return this.authApi.login(payload).pipe(
      map((response) => this.unwrapResponse(response)),
      tap((session) => this.persistSession(session))
    );
  }

  forgotPassword(payload: ForgotPasswordRequest) {
    return this.authApi.forgotPassword(payload).pipe(map((response) => this.unwrapResponse(response)));
  }

  resetPassword(payload: ResetPasswordRequest) {
    return this.authApi.resetPassword(payload).pipe(map((response) => this.unwrapResponse(response)));
  }

  changePassword(payload: ChangePasswordRequest) {
    return this.authApi.changePassword(payload).pipe(map((response) => this.unwrapResponse(response)));
  }

  ensureValidAccessToken() {
    const session = this.sessionState();
    if (!session) {
      return of(null);
    }

    if (!this.shouldRefreshAccessToken(session)) {
      return of(session.accessToken);
    }

    if (!session.refreshToken || this.isExpired(session.refreshTokenExpiresAtUtc)) {
      this.clearSession(false);
      return of(null);
    }

    if (this.refreshInFlight$) {
      return this.refreshInFlight$;
    }

    this.refreshInFlight$ = this.authApi
      .refreshToken({ refreshToken: session.refreshToken })
      .pipe(
        map((response) => this.unwrapResponse(response)),
        tap((refreshedSession) => this.persistSession(refreshedSession)),
        map((refreshedSession) => refreshedSession.accessToken),
        catchError(() => {
          this.clearSession(false);
          return of(null);
        }),
        finalize(() => {
          this.refreshInFlight$ = undefined;
        }),
        shareReplay(1)
      );

    return this.refreshInFlight$;
  }

  logout() {
    const refreshToken = this.sessionState()?.refreshToken;
    this.clearSession(false);

    if (!refreshToken) {
      void this.router.navigate(['/auth/login']);
      return of(void 0);
    }

    return this.authApi.revokeRefreshToken({ refreshToken }).pipe(
      map(() => void 0),
      catchError(() => of(void 0)),
      tap(() => void this.router.navigate(['/auth/login']))
    );
  }

  hasRole(...roles: string[]) {
    const currentRole = this.user()?.role;
    return !!currentRole && roles.includes(currentRole);
  }

  hasPermission(...permissionCodes: string[]) {
    const currentPermissions = this.permissions();
    return permissionCodes.some((permissionCode) => currentPermissions.includes(permissionCode));
  }

  clearSession(redirectToLogin = true) {
    this.sessionState.set(null);

    if (this.canUseStorage()) {
      window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    }

    if (redirectToLogin) {
      void this.router.navigate(['/auth/login']);
    }
  }

  private persistSession(session: AuthTokenResponse) {
    this.sessionState.set(session);

    if (this.canUseStorage()) {
      window.localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  }

  private readSession() {
    if (!this.canUseStorage()) {
      return null;
    }

    const rawSession = window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!rawSession) {
      return null;
    }

    try {
      const session = JSON.parse(rawSession) as AuthTokenResponse;
      if (!session.refreshToken || this.isExpired(session.refreshTokenExpiresAtUtc)) {
        window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
        return null;
      }

      return session;
    } catch {
      window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
      return null;
    }
  }

  private unwrapResponse<T>(response: ApiResponse<T>) {
    if (!response.success || response.data === null || response.data === undefined) {
      throw new Error(response.message || response.errors[0] || 'The request could not be completed.');
    }

    return response.data;
  }

  private shouldRefreshAccessToken(session: AuthTokenResponse) {
    const expiryTime = new Date(session.accessTokenExpiresAtUtc).getTime();
    return expiryTime - Date.now() <= 60_000;
  }

  private isExpired(value?: string | null) {
    if (!value) {
      return true;
    }

    return new Date(value).getTime() <= Date.now();
  }

  private canUseStorage() {
    return typeof window !== 'undefined' && !!window.localStorage;
  }
}
