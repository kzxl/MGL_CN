import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  Check,
  Copy,
  Database,
  Download,
  History,
  Lock,
  LogIn,
  Play,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  Terminal,
  UserRound,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { useAuth } from '@/features/auth/AuthContext'
import { formatShortDate } from '@/features/events/event-format'
import { formatAuditEntry, type AuditLogItem } from '@/features/admin/admin-audit-format'
import {
  API_ENDPOINTS,
  API_GROUPS,
  type ApiEndpoint,
  type ApiGroup,
  type ApiMethod,
} from '@/features/api-console/api-catalog'
import { apiRequest, apiRequestDetailed, apiUrl, isApiMode } from '@/lib/api-client'
import { cn } from '@/lib/cn'

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api'
const METHOD_STYLES: Record<ApiMethod, string> = {
  GET: 'bg-teal/12 text-teal',
  POST: 'bg-primary/10 text-primary-strong',
  PATCH: 'bg-warning/15 text-warning',
  PUT: 'bg-navy/10 text-navy',
  DELETE: 'bg-error/10 text-error',
}

function MethodBadge({ method }: { method: ApiMethod }) {
  return (
    <span
      className={cn(
        'inline-flex min-w-14 items-center justify-center rounded-md px-2 py-1 font-mono text-[10px] font-bold',
        METHOD_STYLES[method],
      )}
    >
      {method}
    </span>
  )
}

function buildRequestPath(
  endpoint: ApiEndpoint,
  pathValues: Record<string, string>,
  queryValues: Record<string, string>,
) {
  let path = endpoint.path
  const missing: string[] = []
  for (const parameter of endpoint.pathParams ?? []) {
    const value = pathValues[parameter.name]?.trim() ?? ''
    if (!value) missing.push(parameter.name)
    path = path.replace(`:${parameter.name}`, encodeURIComponent(value))
  }
  const params = new URLSearchParams()
  for (const parameter of endpoint.queryParams ?? []) {
    const value = queryValues[parameter.name]?.trim()
    if (value) params.set(parameter.name, value)
  }
  const suffix = params.toString()
  return { path: suffix ? `${path}?${suffix}` : path, missing }
}

function EndpointConsole({
  endpoint,
  onRequestSent,
}: {
  endpoint: ApiEndpoint
  onRequestSent?: () => void
}) {
  const [pathValues, setPathValues] = useState<Record<string, string>>(() =>
    Object.fromEntries((endpoint.pathParams ?? []).map((item) => [item.name, item.example])),
  )
  const [queryValues, setQueryValues] = useState<Record<string, string>>(() =>
    Object.fromEntries((endpoint.queryParams ?? []).map((item) => [item.name, item.example])),
  )
  const [body, setBody] = useState(endpoint.body ?? '')
  const [response, setResponse] = useState<Awaited<ReturnType<typeof apiRequestDetailed>> | null>(
    null,
  )
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [confirmed, setConfirmed] = useState(endpoint.method === 'GET')
  const [copied, setCopied] = useState(false)
  const destructive = endpoint.method !== 'GET'
  const preview = buildRequestPath(endpoint, pathValues, queryValues)

  async function send() {
    setError('')
    setResponse(null)
    if (!isApiMode()) {
      setError('API Console chỉ gửi được request khi chạy VITE_DATA_SOURCE=api.')
      return
    }
    if (preview.missing.length > 0) {
      setError(`Thiếu path parameter: ${preview.missing.join(', ')}.`)
      return
    }
    if (destructive && !confirmed) {
      setError('Vui lòng xác nhận request có thể thay đổi dữ liệu.')
      return
    }
    let payload: unknown
    if (endpoint.method !== 'GET' && body.trim()) {
      try {
        payload = JSON.parse(body) as unknown
      } catch {
        setError('Body không phải JSON hợp lệ. Vui lòng kiểm tra lại.')
        return
      }
    }
    setSending(true)
    try {
      const result = await apiRequestDetailed(preview.path, {
        method: endpoint.method,
        ...(payload !== undefined ? { body: JSON.stringify(payload) } : {}),
      })
      setResponse(result)

      // Ghi nhật ký thao tác kiểm thử API
      void apiRequest('/api/admin/audit-logs/record', {
        method: 'POST',
        body: JSON.stringify({
          action: 'API_CONSOLE_EXECUTE',
          entityType: 'api',
          entityId: endpoint.id,
          detail: JSON.stringify({
            method: endpoint.method,
            path: preview.path,
            status: result.status,
            durationMs: result.durationMs,
          }),
        }),
      })
        .then(() => onRequestSent?.())
        .catch(() => onRequestSent?.())
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không gửi được request.')
    } finally {
      setSending(false)
    }
  }

  const responseText =
    response?.data !== null && response?.data !== undefined
      ? JSON.stringify(response.data, null, 2)
      : response?.text || '(empty response)'

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <MethodBadge method={endpoint.method} />
              <code className="break-all rounded bg-background px-2 py-1 font-mono text-xs text-navy">
                {apiUrl(endpoint.path)}
              </code>
              {endpoint.roles?.map((role) => (
                <Badge key={role} variant="info">
                  <Lock aria-hidden="true" className="mr-1 size-3" /> {role}
                </Badge>
              ))}
              {endpoint.auth === false && <Badge variant="neutral">Công khai</Badge>}
              {destructive && (
                <Badge variant="warning">
                  <ShieldAlert aria-hidden="true" className="mr-1 size-3" /> Thay đổi dữ liệu
                </Badge>
              )}
            </div>
            <h2 className="mt-3 font-heading text-xl font-bold text-navy">{endpoint.title}</h2>
            <p className="mt-1 text-sm text-text-muted">{endpoint.description}</p>
          </div>
        </div>

        {!isApiMode() && (
          <p className="mt-4 rounded-lg border border-warning/30 bg-warning/5 p-3 text-sm text-warning">
            Đang chạy frontend ở chế độ mock. Đặt <code>VITE_DATA_SOURCE=api</code> rồi khởi động
            lại dev server để gửi request thật.
          </p>
        )}

        {endpoint.pathParams && endpoint.pathParams.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {endpoint.pathParams.map((parameter) => (
              <label key={parameter.name} className="block text-sm font-semibold text-text">
                Path param · {parameter.name}
                <input
                  value={pathValues[parameter.name] ?? ''}
                  onChange={(event) =>
                    setPathValues((current) => ({
                      ...current,
                      [parameter.name]: event.target.value,
                    }))
                  }
                  className="field-control mt-1.5 font-mono text-xs"
                  placeholder={parameter.example}
                />
                {parameter.description && (
                  <span className="mt-1 block text-xs font-normal text-text-muted">
                    {parameter.description}
                  </span>
                )}
              </label>
            ))}
          </div>
        )}

        {endpoint.queryParams && endpoint.queryParams.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {endpoint.queryParams.map((parameter) => (
              <label key={parameter.name} className="block text-sm font-semibold text-text">
                Query · {parameter.name}
                <input
                  value={queryValues[parameter.name] ?? ''}
                  onChange={(event) =>
                    setQueryValues((current) => ({
                      ...current,
                      [parameter.name]: event.target.value,
                    }))
                  }
                  className="field-control mt-1.5 font-mono text-xs"
                  placeholder={parameter.example}
                />
              </label>
            ))}
          </div>
        )}

        {endpoint.method !== 'GET' && (
          <div className="mt-4">
            <label
              className="block text-sm font-semibold text-text"
              htmlFor={`api-body-${endpoint.id}`}
            >
              Request body (JSON)
            </label>
            <textarea
              id={`api-body-${endpoint.id}`}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              rows={Math.min(14, Math.max(5, body.split('\n').length + 1))}
              className="field-control mt-1.5 resize-y font-mono text-xs leading-relaxed"
              placeholder={endpoint.method === 'DELETE' ? 'Không có body' : '{}'}
            />
          </div>
        )}

        <div className="mt-4 rounded-lg bg-background p-3 text-xs">
          <span className="font-bold text-text-muted">URL preview:</span>{' '}
          <code className="break-all font-mono text-navy">{apiUrl(preview.path)}</code>
        </div>

        {destructive && (
          <label className="mt-3 flex items-start gap-2 text-sm text-text">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
              className="mt-0.5 size-4 accent-primary"
            />
            Tôi hiểu request này có thể thay đổi dữ liệu trên hệ thống.
          </label>
        )}

        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-error/5 p-3 text-sm text-error">
            {error}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            onClick={() => void send()}
            loading={sending}
            disabled={!isApiMode() || (destructive && !confirmed)}
          >
            <Play aria-hidden="true" className="size-4" /> Gửi request
          </Button>
          <span className="text-xs text-text-muted">
            Token hiện tại được đính kèm tự động. Response 4xx/5xx vẫn được hiển thị.
          </span>
        </div>
      </Card>

      {response && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-heading text-lg font-bold text-navy">Response</h3>
              <Badge
                variant={
                  response.status < 300 ? 'success' : response.status < 500 ? 'warning' : 'error'
                }
              >
                {response.status} {response.statusText || ''}
              </Badge>
              <span className="text-xs text-text-muted">{response.durationMs} ms</span>
              {response.headers['content-type'] && (
                <span className="text-xs text-text-muted">{response.headers['content-type']}</span>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                void navigator.clipboard
                  ?.writeText(responseText)
                  .then(() => {
                    setCopied(true)
                    window.setTimeout(() => setCopied(false), 1500)
                  })
                  .catch(() => undefined)
              }}
            >
              {copied ? (
                <Check aria-hidden="true" className="size-4 text-teal" />
              ) : (
                <Copy aria-hidden="true" className="size-4" />
              )}
              {copied ? 'Đã copy' : 'Copy'}
            </Button>
          </div>
          <pre className="mt-3 max-h-[520px] overflow-auto rounded-lg bg-navy p-4 text-xs leading-relaxed text-white/90">
            {responseText}
          </pre>
          <details className="mt-3 text-xs text-text-muted">
            <summary className="cursor-pointer font-semibold text-navy">Headers</summary>
            <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-background p-3 font-mono">
              {JSON.stringify(response.headers, null, 2)}
            </pre>
          </details>
        </Card>
      )}
    </div>
  )
}

export function ApiConsolePage() {
  const { user } = useAuth()
  const [selectedId, setSelectedId] = useState(API_ENDPOINTS[0]?.id ?? 'health')
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<ApiGroup | ''>('')
  const selected = API_ENDPOINTS.find((endpoint) => endpoint.id === selectedId) ?? API_ENDPOINTS[0]
  const normalized = query.trim().toLocaleLowerCase('vi')

  const filtered = useMemo(
    () =>
      API_ENDPOINTS.filter((endpoint) => {
        const matchesGroup = !group || endpoint.group === group
        const matchesQuery =
          !normalized ||
          `${endpoint.method} ${endpoint.path} ${endpoint.title} ${endpoint.description} ${endpoint.group}`
            .toLocaleLowerCase('vi')
            .includes(normalized)
        return matchesGroup && matchesQuery
      }),
    [group, normalized],
  )
  const grouped = API_GROUPS.map((name) => ({
    name,
    endpoints: filtered.filter((endpoint) => endpoint.group === name),
  })).filter((item) => item.endpoints.length > 0)

  const health = useQuery({
    queryKey: ['api-console', 'health'],
    queryFn: () =>
      apiRequest<{ status: string; database: string; schemaVersion: number }>('/health/ready'),
    enabled: isApiMode(),
    retry: false,
    refetchInterval: 30_000,
  })

  const [apiLogs, setApiLogs] = useState<AuditLogItem[]>([])

  const fetchApiLogs = () => {
    if (!isApiMode()) return
    apiRequest<{ data: AuditLogItem[] }>('/admin/audit-logs')
      .then((res) => {
        setApiLogs((res.data || []).filter((l) => l.action === 'API_CONSOLE_EXECUTE'))
      })
      .catch(() => {})
  }

  useEffect(() => {
    fetchApiLogs()
  }, [])

  function exportOpenApiSpec() {
    const paths: Record<string, Record<string, unknown>> = {}
    for (const ep of API_ENDPOINTS) {
      const formattedPath = ep.path.replace(/:([a-zA-Z0-9_]+)/g, '{$1}')
      if (!paths[formattedPath]) paths[formattedPath] = {}
      const method = ep.method.toLowerCase()
      const parameters = []
      if (ep.pathParams) {
        for (const p of ep.pathParams) {
          parameters.push({
            name: p.name,
            in: 'path',
            required: true,
            description: p.description,
            schema: { type: 'string' },
            example: p.example,
          })
        }
      }
      if (ep.queryParams) {
        for (const q of ep.queryParams) {
          parameters.push({
            name: q.name,
            in: 'query',
            required: false,
            description: q.description,
            schema: { type: 'string' },
            example: q.example,
          })
        }
      }
      paths[formattedPath][method] = {
        summary: ep.title,
        description: ep.description,
        tags: [ep.group],
        parameters,
        ...(ep.body
          ? {
              requestBody: {
                required: true,
                content: {
                  'application/json': {
                    example: (() => {
                      try {
                        return JSON.parse(ep.body)
                      } catch {
                        return ep.body
                      }
                    })(),
                  },
                },
              },
            }
          : {}),
        responses: {
          '200': {
            description: 'Phản hồi thành công',
          },
        },
      }
    }

    const spec = {
      openapi: '3.0.3',
      info: {
        title: 'Mỹ Lan Connect API Specification',
        version: '1.0.0',
        description: 'Tài liệu đặc tả các giao diện lập trình ứng dụng REST API của hệ thống Mỹ Lan Connect.',
      },
      servers: [{ url: '/api', description: 'Mỹ Lan Connect API Gateway' }],
      paths,
    }

    const blob = new Blob([JSON.stringify(spec, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'mylan-connect-openapi.json'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col justify-between gap-4 xl:flex-row xl:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">
              <Terminal aria-hidden="true" className="mr-1 size-3.5" /> Developer
            </Badge>
            <Badge variant="info">REST API</Badge>
            <Badge variant={isApiMode() ? 'success' : 'warning'}>
              {isApiMode() ? 'API mode' : 'Mock mode'}
            </Badge>
          </div>
          <h1 className="mt-3 flex items-center gap-2 text-3xl font-bold text-navy">
            <Terminal aria-hidden="true" className="size-7 text-primary" /> API Console
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-text-muted">
            Danh mục và bảng thử nghiệm REST API của Mỹ Lan Connect. Request dùng token của tài
            khoản đang đăng nhập; các endpoint quản trị vẫn tuân theo phân quyền hiện tại.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Button
            variant="secondary"
            size="sm"
            onClick={exportOpenApiSpec}
            className="flex items-center gap-1.5"
            title="Tải về file tài liệu định dạng OpenAPI 3.0 (JSON)"
          >
            <Download className="size-3.5" />
            Xuất OpenAPI
          </Button>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 font-mono text-navy">
            <Server aria-hidden="true" className="size-3.5 text-primary" /> {API_BASE}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-text-muted">
            <UserRound aria-hidden="true" className="size-3.5" /> {user?.fullName ?? '—'}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-text-muted">
            {user?.roles.join(' · ') || '—'}
          </span>
          <Link
            to="/real-api"
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-white"
          >
            MLG API thật
          </Link>
        </div>
      </header>

      {!user && (
        <Card className="flex flex-col gap-3 border-warning/30 bg-warning/5 p-4 sm:flex-row sm:items-center">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-warning/15 text-warning">
            <LogIn aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-navy">Bạn chưa đăng nhập</p>
            <p className="text-xs text-text-muted">
              Có thể xem danh mục và gọi các endpoint công khai như health. Đăng nhập để request
              được đính kèm token và dùng được các API cần quyền.
            </p>
          </div>
          <Link
            to="/login"
            className="inline-flex min-h-10 shrink-0 items-center rounded-lg bg-navy px-4 text-sm font-bold text-white"
          >
            Đăng nhập
          </Link>
        </Card>
      )}

      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-teal/10 text-teal">
          <Activity aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-navy">Trạng thái API</p>
          <p className="text-xs text-text-muted">
            {isApiMode()
              ? health.isPending
                ? 'Đang kiểm tra /api/health/ready…'
                : health.isError
                  ? 'Không kết nối được API. Kiểm tra API server và Vite proxy.'
                  : `Database: ${health.data?.database} · Schema version: ${health.data?.schemaVersion}`
              : 'Đang chạy mock; API Console cần VITE_DATA_SOURCE=api để gửi request thật.'}
            {import.meta.env.DEV ? ' · Vite proxy → http://localhost:8787' : ''}
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            void health.refetch()
          }}
          disabled={!isApiMode()}
        >
          <RefreshCw aria-hidden="true" className="size-4" /> Kiểm tra
        </Button>
      </Card>

      <div className="grid items-start gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Card className="p-4 xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6rem)] xl:overflow-y-auto">
          <label className="relative block">
            <span className="sr-only">Tìm endpoint</span>
            <Search className="absolute left-3 top-3.5 size-4 text-text-muted" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="field-control pl-9"
              placeholder="Tìm theo path, method, mô tả…"
            />
          </label>
          <div className="mt-3">
            <Select
              aria-label="Lọc nhóm API"
              value={group}
              onChange={(event) => setGroup(event.target.value as ApiGroup | '')}
              options={[
                { value: '', label: 'Tất cả nhóm API' },
                ...API_GROUPS.map((name) => ({ value: name, label: name })),
              ]}
            />
          </div>
          <p className="mt-3 text-xs text-text-muted">
            {filtered.length} endpoint trong {grouped.length} nhóm
          </p>
          <nav aria-label="Danh mục API" className="mt-3 space-y-4">
            {grouped.map((item) => (
              <section key={item.name}>
                <h2 className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-text-muted">
                  <Database aria-hidden="true" className="size-3.5" /> {item.name}
                  <span className="rounded-full bg-background px-1.5 py-0.5 text-[10px]">
                    {item.endpoints.length}
                  </span>
                </h2>
                <div className="space-y-1">
                  {item.endpoints.map((endpoint) => (
                    <button
                      key={endpoint.id}
                      type="button"
                      aria-pressed={selected?.id === endpoint.id}
                      onClick={() => setSelectedId(endpoint.id)}
                      className={cn(
                        'flex w-full items-start gap-2 rounded-lg p-2 text-left transition-colors',
                        selected?.id === endpoint.id
                          ? 'bg-primary/10 ring-1 ring-primary/20'
                          : 'hover:bg-background',
                      )}
                    >
                      <MethodBadge method={endpoint.method} />
                      <span className="min-w-0">
                        <span className="block truncate font-mono text-xs font-semibold text-navy">
                          {apiUrl(endpoint.path)}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-text-muted">
                          {endpoint.title}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
            {grouped.length === 0 && (
              <p className="rounded-lg bg-background p-4 text-sm text-text-muted">
                Không có endpoint phù hợp.
              </p>
            )}
          </nav>
        </Card>

        {selected ? (
          <EndpointConsole
            key={selected.id}
            endpoint={selected}
            onRequestSent={fetchApiLogs}
          />
        ) : (
          <Card className="p-6 text-sm text-text-muted">Chọn một endpoint để bắt đầu.</Card>
        )}
      </div>

      {/* Nhật ký gọi thử API gần đây */}
      <Card className="p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-navy">
              <History className="size-5 text-primary" />
              Nhật ký gọi thử API gần đây
            </h2>
            <p className="mt-1 text-xs text-text-muted">
              Lịch sử các request gửi qua API Console được ghi nhận tự động vào nhật ký kiểm thử hệ thống.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="neutral">{apiLogs.length} request đã gọi</Badge>
            <Button size="sm" variant="secondary" onClick={fetchApiLogs}>
              <RefreshCw className="size-3.5 mr-1" /> Làm mới
            </Button>
          </div>
        </div>

        <div className="mt-4">
          {apiLogs.length === 0 ? (
            <p className="py-6 text-center text-sm text-text-muted">
              Chưa có request nào được gửi qua API Console. Hãy chọn một endpoint và bấm "Gửi request".
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-text-muted">
                    <th className="pb-2.5 font-semibold">Thời gian</th>
                    <th className="pb-2.5 font-semibold">Người gửi</th>
                    <th className="pb-2.5 font-semibold">Phương thức & Endpoint</th>
                    <th className="pb-2.5 font-semibold">Chi tiết thực thi</th>
                    <th className="pb-2.5 font-semibold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {apiLogs.map((log) => {
                    const { detailText } = formatAuditEntry(log)
                    return (
                      <tr key={log.id} className="hover:bg-surface-elevated transition-colors">
                        <td className="py-2.5 font-medium text-text-muted whitespace-nowrap">
                          {formatShortDate(log.created_at)}
                        </td>
                        <td className="py-2.5 whitespace-nowrap">
                          <span className="font-semibold text-navy">
                            {log.actor_name || log.actor_id}
                          </span>
                          {log.actor_employee_id && (
                            <span className="ml-1 text-[11px] text-text-muted">
                              ({log.actor_employee_id})
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 whitespace-nowrap">
                          <code className="rounded bg-background px-1.5 py-0.5 font-mono text-[11px] font-semibold text-navy">
                            {log.entity_id || detailText.split(' ')[2]}
                          </code>
                        </td>
                        <td className="py-2.5">
                          <p className="font-medium text-text max-w-md truncate">{detailText}</p>
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              if (log.entity_id && API_ENDPOINTS.some((e) => e.id === log.entity_id)) {
                                setSelectedId(log.entity_id)
                              }
                            }}
                          >
                            Chọn lại
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
