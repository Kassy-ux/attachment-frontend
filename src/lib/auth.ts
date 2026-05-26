import type { AuthUser } from '../types';
import type { BackendAuthResponse, BackendAuthUser, BackendLoginResponse } from '../api/auth.api';

export const normalizeAuthResponse = (payload: BackendAuthResponse) => {
  const nested = payload.data;
  const authData = nested && 'user' in nested ? nested as BackendLoginResponse : undefined;
  const rawUser = (authData?.user ?? nested) as BackendAuthUser | undefined;
  const accessToken = authData?.accessToken ?? authData?.token ?? payload.token;

  if (!rawUser || !accessToken) {
    throw new Error('Login succeeded, but the server did not return a valid user and token.');
  }

  const refreshToken = authData?.refreshToken ?? accessToken;
  const fullName = 'fullName' in rawUser ? rawUser.fullName : undefined;
  const firstName = 'firstName' in rawUser ? rawUser.firstName : undefined;
  const lastName = 'lastName' in rawUser ? rawUser.lastName : undefined;
  const name = rawUser.name ?? fullName ?? [firstName, lastName].filter(Boolean).join(' ') ?? rawUser.email;

  const user: AuthUser = {
    id: rawUser.id ?? rawUser._id ?? rawUser.email,
    name,
    email: rawUser.email,
    role: rawUser.role,
    phone: rawUser.phone ?? rawUser.phoneNumber,
    companyId: rawUser.companyId ?? rawUser.company?.id,
    companyName: rawUser.companyName ?? rawUser.company?.companyName,
    company: rawUser.company,
    supervisorType: rawUser.supervisorType,
    isActive: true,
    createdAt: rawUser.createdAt ?? new Date().toISOString(),
  };

  return { user, accessToken, refreshToken };
};
