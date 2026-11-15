import { apiClient } from '@/api/client';

export type User = {
  id: string;
  email: string;
  firstName: string;
  phone: string;
};

export async function getMe() {
  const { data } = await apiClient.get<User>('/auth/me');
  return data;
}

export async function updateProfile(input: { firstName?: string; phone?: string }) {
  const { data } = await apiClient.patch<User>('/auth/profile', input);
  return data;
}

export async function changePassword(input: { currentPassword: string; newPassword: string }) {
  const { data } = await apiClient.post<{ message: string }>('/auth/change-password', input);
  return data;
}

export async function register(input: { email: string; password: string; phone: string; firstName: string }) {
  const { data } = await apiClient.post<{ message: string }>('/auth/register', input);
  return data;
}

export async function login(input: { email: string; password: string }) {
  const { data } = await apiClient.post<User>('/auth/login', input);
  return data;
}

export async function verify(input: { email: string; otp: string }) {
  const { data } = await apiClient.post<{ message: string }>('/auth/verify', input);
  return data;
}

export async function resend(input: { email: string }) {
  const { data } = await apiClient.post<{ message: string }>('/auth/resend', input);
  return data;
}

export async function forgotPassword(input: { email: string }) {
  const { data } = await apiClient.post<{ message: string }>('/auth/forgot-password', input);
  return data;
}

export async function resetPassword(input: { email: string; otp: string; password: string }) {
  const { data } = await apiClient.post<{ message: string }>('/auth/reset-password', input);
  return data;
}

export async function logout() {
  const { data } = await apiClient.post<{ message: string }>('/auth/logout');
  return data;
}
