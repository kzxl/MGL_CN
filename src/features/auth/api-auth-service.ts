import type { AuthSession, AuthUser, OnboardingData } from './auth-types'
import { apiRequest, apiUrl, saveApiToken } from '@/lib/api-client'

interface LoginResponse {
  token: string
  user: AuthUser
}
interface InternalLoginChallenge {
  requiresTwoFactor: true
  employeeCode: string
  message?: string
}
type InternalLoginResponse = LoginResponse | InternalLoginChallenge

function isInternalLoginChallenge(
  response: InternalLoginResponse,
): response is InternalLoginChallenge {
  return 'requiresTwoFactor' in response && response.requiresTwoFactor === true
}

function sessionFrom(response: LoginResponse): AuthSession {
  saveApiToken(response.token)
  return { user: response.user, authenticatedAt: new Date().toISOString() }
}
export async function apiInternalLogin(
  employeeCode: string,
  password: string,
): Promise<{ challenge: InternalLoginChallenge } | { session: AuthSession }> {
  const response = await apiRequest<InternalLoginResponse>('/auth/internal-login', {
    method: 'POST',
    body: JSON.stringify({ employeeCode: employeeCode.trim(), password }),
  })
  return isInternalLoginChallenge(response)
    ? { challenge: response }
    : { session: sessionFrom(response) }
}
export async function apiVerifyInternalTwoFactor(
  employeeCode: string,
  password: string,
  code: string,
): Promise<AuthSession> {
  return sessionFrom(
    await apiRequest<LoginResponse>('/auth/internal-login/2fa', {
      method: 'POST',
      body: JSON.stringify({ employeeCode: employeeCode.trim(), password, code }),
    }),
  )
}
export async function apiLogin(employeeId = 'ML-2022-084'): Promise<AuthSession> {
  return sessionFrom(
    await apiRequest<LoginResponse>('/auth/mock-login', {
      method: 'POST',
      body: JSON.stringify({ employeeId }),
    }),
  )
}
export async function apiRequestOtp(employeeId: string): Promise<void> {
  await apiRequest('/auth/request-otp', {
    method: 'POST',
    body: JSON.stringify({ employeeId: employeeId.trim().toUpperCase() }),
  })
}
export async function apiVerifyOtp(employeeId: string, otp: string): Promise<AuthSession> {
  return sessionFrom(
    await apiRequest<LoginResponse>('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ employeeId: employeeId.trim().toUpperCase(), otp }),
    }),
  )
}

export async function apiCurrentUser(): Promise<AuthUser> {
  const response = await apiRequest<{ user: AuthUser }>('/auth/me')
  return response.user
}

export async function apiLogout(): Promise<void> {
  await apiRequest('/auth/logout', { method: 'POST' })
}

export async function apiCompleteOnboarding(data: OnboardingData): Promise<void> {
  await apiRequest('/auth/onboarding', { method: 'POST', body: JSON.stringify(data) })
}

export function isMicrosoftSsoEnabled(): boolean {
  return import.meta.env.VITE_MICROSOFT_SSO_ENABLED === 'true'
}

export function microsoftSsoStartUrl(): string {
  return apiUrl('/auth/microsoft/start')
}

export async function apiMicrosoftSsoConfigured(): Promise<boolean> {
  const response = await apiRequest<{ data: { configured: boolean } }>('/auth/microsoft/status')
  return response.data.configured
}

export async function apiExchangeMicrosoftSso(code: string): Promise<AuthSession> {
  return sessionFrom(
    await apiRequest<LoginResponse>('/auth/microsoft/exchange', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  )
}
