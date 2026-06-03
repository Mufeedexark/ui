import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { ApiResponse } from '../models/api-response.model';
import {
  AuthUser,
  AuthTokenResponse,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  LoginRequest,
  RegisterUserRequest,
  RefreshTokenRequest,
  ResetPasswordRequest,
  RevokeRefreshTokenRequest
} from './auth.models';

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);

  register(payload: RegisterUserRequest) {
    return this.http.post<ApiResponse<AuthUser>>('/auth/register', payload);
  }

  login(payload: LoginRequest) {
    return this.http.post<ApiResponse<AuthTokenResponse>>('/auth/login', payload);
  }

  refreshToken(payload: RefreshTokenRequest) {
    return this.http.post<ApiResponse<AuthTokenResponse>>('/auth/refresh-token', payload);
  }

  changePassword(payload: ChangePasswordRequest) {
    return this.http.post<ApiResponse<string>>('/auth/change-password', payload);
  }

  forgotPassword(payload: ForgotPasswordRequest) {
    return this.http.post<ApiResponse<ForgotPasswordResponse>>('/auth/forgot-password', payload);
  }

  resetPassword(payload: ResetPasswordRequest) {
    return this.http.post<ApiResponse<string>>('/auth/reset-password', payload);
  }

  revokeRefreshToken(payload: RevokeRefreshTokenRequest) {
    return this.http.post<ApiResponse<string>>('/auth/revoke-refresh-token', payload);
  }
}
