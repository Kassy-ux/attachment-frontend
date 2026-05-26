import apiClient from '../lib/axios';
import type { ApiResponse, AuthUser } from '../types';

export interface BackendAuthUser {
  id?: string | number;
  _id?: string | number;
  fullName?: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  email: string;
  role: AuthUser['role'];
  phone?: string;
  phoneNumber?: string;
  companyId?: string | number;
  companyName?: string;
  company?: AuthUser['company'];
  supervisorType?: 'company' | 'academic';
  createdAt?: string;
}

export interface BackendLoginResponse {
  user?: BackendAuthUser;
  token?: string;
  accessToken?: string;
  refreshToken?: string;
}

export interface BackendAuthResponse extends ApiResponse<BackendLoginResponse | BackendAuthUser> {
  token?: string;
}

export const authApi = {
  registerStudent: (data: {
    firstName?: string; lastName?: string; fullName: string; email: string; password: string;
    regNumber?: string; registrationNumber: string; course: string; yearOfStudy: number; phoneNumber?: string;
  }) => apiClient.post<BackendAuthResponse>('/auth/register/student', data),

  registerSupervisor: (data: {
    firstName?: string; lastName?: string; fullName: string; email: string; password: string;
    role: 'supervisor' | 'admin'; phoneNumber?: string; companyId?: string | number; companyName?: string; supervisorType?: 'company' | 'academic';
  }) => apiClient.post<BackendAuthResponse>('/auth/register/supervisor', data),

  login: (data: { email: string; password: string }) =>
    apiClient.post<BackendAuthResponse>('/auth/login', data),

  logout: () => apiClient.post<ApiResponse<null>>('/auth/logout'),

  getMe: () => apiClient.get<ApiResponse<AuthUser>>('/auth/me'),

  refreshToken: (refreshToken: string) =>
    apiClient.post<ApiResponse<{ accessToken: string; refreshToken: string }>>(
      '/auth/refresh', { refreshToken }
    ),

  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    apiClient.put<ApiResponse<null>>('/auth/change-password', data),

  forgotPassword: (email: string) =>
    apiClient.post<ApiResponse<null>>('/auth/forgot-password', { email }),

  resetPassword: (data: { token: string; newPassword: string }) =>
    apiClient.post<ApiResponse<null>>('/auth/reset-password', data),
};
