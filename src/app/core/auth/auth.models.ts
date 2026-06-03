export interface AuthUser {
  id: number;
  userPublicId: string;
  roleId: number;
  userName: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  permissions: string[];
  isActive: boolean;
  lastLoginAtUtc?: string | null;
}

export interface AuthTokenResponse {
  accessToken: string;
  accessTokenExpiresAtUtc: string;
  refreshToken: string;
  refreshTokenExpiresAtUtc: string;
  user: AuthUser;
}

export interface LoginRequest {
  emailOrUserName: string;
  password: string;
}

export interface RegisterUserRequest {
  userName: string;
  email: string;
  firstName: string;
  lastName: string;
  password: string;
  roleId?: number | null;
  role?: string | null;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ForgotPasswordResponse {
  detail: string;
  resetToken?: string | null;
}

export interface ResetPasswordRequest {
  email: string;
  token: string;
  newPassword: string;
}

export interface RevokeRefreshTokenRequest {
  refreshToken: string;
}
