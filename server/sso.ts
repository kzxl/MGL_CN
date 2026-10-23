import { createHash, randomBytes } from 'node:crypto'

export interface MicrosoftSsoConfig {
  configured: boolean
  tenantId: string
  clientId: string
  clientSecret: string
  appBaseUrl: string
  redirectUri: string
}

export interface MicrosoftProfile {
  id: string
  displayName: string
  email: string
  jobTitle?: string
  department?: string
  officeLocation?: string
}

export function microsoftSsoConfig(): MicrosoftSsoConfig {
  const tenantId = process.env.MICROSOFT_TENANT_ID ?? ''
  const clientId = process.env.MICROSOFT_CLIENT_ID ?? ''
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET ?? ''
  const appBaseUrl = (process.env.APP_BASE_URL ?? 'http://localhost:5173').replace(/\/+$/, '')
  const redirectUri =
    process.env.MICROSOFT_REDIRECT_URI ?? `${appBaseUrl}/api/auth/microsoft/callback`
  return {
    configured: Boolean(tenantId && clientId && clientSecret),
    tenantId,
    clientId,
    clientSecret,
    appBaseUrl,
    redirectUri,
  }
}

export function buildMicrosoftAuthorizationUrl(config: MicrosoftSsoConfig, state: string): string {
  const params = new URLSearchParams({
    client_id: config.clientId,
    response_type: 'code',
    redirect_uri: config.redirectUri,
    response_mode: 'query',
    scope: 'openid profile email User.Read',
    state,
    prompt: 'select_account',
  })
  return `https://login.microsoftonline.com/${encodeURIComponent(
    config.tenantId,
  )}/oauth2/v2.0/authorize?${params.toString()}`
}

type TokenResponse = {
  access_token?: string
  error?: string
  error_description?: string
}

export async function exchangeMicrosoftCode(
  config: MicrosoftSsoConfig,
  code: string,
): Promise<string> {
  const response = await fetch(
    `https://login.microsoftonline.com/${encodeURIComponent(config.tenantId)}/oauth2/v2.0/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: config.redirectUri,
        scope: 'openid profile email User.Read',
      }),
    },
  )
  const body = (await response.json().catch(() => ({}))) as TokenResponse
  if (!response.ok || !body.access_token) {
    throw new Error(body.error_description ?? body.error ?? 'Microsoft token exchange failed.')
  }
  return body.access_token
}

type GraphProfile = {
  id?: string
  displayName?: string
  mail?: string | null
  userPrincipalName?: string
  jobTitle?: string | null
  department?: string | null
  officeLocation?: string | null
}

export async function fetchMicrosoftProfile(accessToken: string): Promise<MicrosoftProfile> {
  const response = await fetch(
    'https://graph.microsoft.com/v1.0/me?$select=id,displayName,mail,userPrincipalName,jobTitle,department,officeLocation',
    { headers: { Authorization: `Bearer ${accessToken}` } },
  )
  if (!response.ok) throw new Error('Không đọc được hồ sơ Microsoft Graph.')
  const body = (await response.json()) as GraphProfile
  const email = body.mail ?? body.userPrincipalName
  if (!body.id || !body.displayName || !email)
    throw new Error('Hồ sơ Microsoft thiếu email hoặc định danh.')
  return {
    id: body.id,
    displayName: body.displayName,
    email,
    jobTitle: body.jobTitle ?? undefined,
    department: body.department ?? undefined,
    officeLocation: body.officeLocation ?? undefined,
  }
}

export function createSsoState(): string {
  return randomBytes(24).toString('base64url')
}

export function createSsoExchangeCode(): { code: string; hash: string } {
  const code = randomBytes(32).toString('base64url')
  return { code, hash: hashSsoExchangeCode(code) }
}

export function hashSsoExchangeCode(code: string): string {
  return createHash('sha256').update(code).digest('hex')
}
