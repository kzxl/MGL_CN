import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { CalendarDays, FileText, Headset, MapPin, Search, UserRound, Users } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'

import { Avatar } from '@/components/ui/Avatar'
import { useGlobalSearch } from '@/features/search/search-query'
import { EMPTY_SEARCH_RESULTS } from '@/features/search/search-service'
import { cn } from '@/lib/cn'

type SearchKind = 'ALL' | 'EVENT' | 'CLUB' | 'POST' | 'PEOPLE'

const FILTERS: Array<{ value: SearchKind; label: string }> = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'EVENT', label: 'Sự kiện' },
  { value: 'CLUB', label: 'Câu lạc bộ' },
  { value: 'POST', label: 'Bài viết cộng đồng' },
  { value: 'PEOPLE', label: 'Đồng nghiệp' },
]

export function SearchPage() {
  const [params, setParams] = useSearchParams()
  const [draft, setDraft] = useState(params.get('q') ?? '')
  const [kind, setKind] = useState<SearchKind>('ALL')
  const query = params.get('q')?.trim() ?? ''

  useEffect(() => {
    setDraft(params.get('q') ?? '')
  }, [params])
  const searchQuery = useGlobalSearch(query)
  const results = searchQuery.data ?? EMPTY_SEARCH_RESULTS
  const showLoading =
    Boolean(query) && searchQuery.isFetching && (searchQuery.isPlaceholderData || !searchQuery.data)

  const total =
    results.events.length + results.clubs.length + results.posts.length + results.people.length
  const show = (value: Exclude<SearchKind, 'ALL'>) => kind === 'ALL' || kind === value

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="font-heading text-3xl font-bold text-navy">Tìm kiếm toàn cục</h1>
        <p className="mt-1 text-sm text-text-muted">
          Tìm sự kiện, câu lạc bộ, bài viết và đồng nghiệp trong Mỹ Lan Connect.
        </p>
      </header>

      <form
        className="rounded-xl border border-border bg-surface p-4 shadow-card"
        onSubmit={(event) => {
          event.preventDefault()
          setParams(draft.trim() ? { q: draft.trim() } : {})
        }}
      >
        <div className="flex gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Từ khóa tìm kiếm</span>
            <Search
              aria-hidden="true"
              className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-primary"
            />
            <input
              type="search"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Tìm kiếm trong toàn hệ sinh thái Mỹ Lan…"
              className="h-12 w-full rounded-lg border border-border bg-background pl-12 pr-4 text-base outline-none focus:border-primary"
            />
          </label>
          <button
            type="submit"
            className="min-h-12 rounded-lg bg-primary px-5 text-sm font-bold text-white hover:bg-primary-strong"
          >
            Tìm kiếm
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-text-muted">
          <span>Gợi ý:</span>
          {['cầu lông', 'thiện nguyện', 'sách và trà'].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setDraft(value)
                setParams({ q: value })
              }}
              className="rounded-full bg-background px-3 py-1.5 hover:text-primary-strong"
            >
              {value}
            </button>
          ))}
        </div>
      </form>

      {showLoading && (
        <p role="status" className="text-sm text-text-muted">
          Đang tìm kiếm “{query}”…
        </p>
      )}

      {searchQuery.isError && query && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-error/30 bg-error/5 p-4 text-sm text-error sm:flex-row sm:items-center sm:justify-between"
        >
          <span>Không thể tải kết quả tìm kiếm lúc này. Vui lòng thử lại.</span>
          <button
            type="button"
            onClick={() => {
              void searchQuery.refetch()
            }}
            className="self-start rounded-lg border border-error/40 px-4 py-2 font-bold"
          >
            Thử lại
          </button>
        </div>
      )}

      {query && !showLoading && !searchQuery.isError ? (
        <p role="status" className="text-sm text-text-muted">
          Tìm thấy <strong className="text-primary-strong">{total}</strong> kết quả cho từ khóa “
          {query}”
        </p>
      ) : (
        !query && (
          <p role="status" className="text-sm text-text-muted">
            Nhập từ khóa hoặc chọn một gợi ý để bắt đầu.
          </p>
        )
      )}

      <nav aria-label="Lọc kết quả tìm kiếm" className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((item) => {
          const count =
            item.value === 'ALL'
              ? total
              : item.value === 'EVENT'
                ? results.events.length
                : item.value === 'CLUB'
                  ? results.clubs.length
                  : item.value === 'POST'
                    ? results.posts.length
                    : results.people.length
          return (
            <button
              key={item.value}
              type="button"
              aria-pressed={kind === item.value}
              onClick={() => setKind(item.value)}
              className={cn(
                'min-h-11 shrink-0 rounded-lg px-4 text-sm font-bold',
                kind === item.value ? 'bg-primary text-white' : 'bg-surface text-text-muted',
              )}
            >
              {item.label} <span className="ml-1 opacity-70">{count}</span>
            </button>
          )
        })}
      </nav>

      {query && total === 0 && (
        <section className="rounded-xl border border-dashed border-border bg-surface p-10 text-center">
          <Search aria-hidden="true" className="mx-auto size-9 text-text-muted" />
          <h2 className="mt-3 font-heading text-xl font-bold text-navy">Chưa tìm thấy kết quả</h2>
          <p className="mt-2 text-sm text-text-muted">
            Thử từ khóa ngắn hơn hoặc tìm theo tên sự kiện, CLB hay đồng nghiệp.
          </p>
        </section>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-7">
          {show('EVENT') && results.events.length > 0 && (
            <ResultSection
              icon={<CalendarDays className="size-5" />}
              title="Sự kiện & Giải đấu"
              count={results.events.length}
            >
              {results.events.slice(0, 4).map((event) => (
                <Link
                  key={event.id}
                  to={`/events/${event.id}`}
                  className="block rounded-xl border border-border bg-surface p-4 shadow-card hover:border-primary/30"
                >
                  <div className="flex gap-4">
                    <img
                      src={event.imageUrl}
                      alt=""
                      className="size-24 shrink-0 rounded-lg object-cover sm:h-28 sm:w-40"
                    />
                    <div className="min-w-0">
                      <h3 className="font-heading text-base font-bold text-navy sm:text-lg">
                        {event.title}
                      </h3>
                      <p className="mt-2 flex items-center gap-1 text-xs text-text-muted">
                        <MapPin aria-hidden="true" className="size-3.5 text-teal" />{' '}
                        {event.locationName}
                      </p>
                      <p className="mt-2 line-clamp-2 text-sm text-text-muted">
                        {event.description}
                      </p>
                    </div>
                  </div>
                </Link>
              ))}
            </ResultSection>
          )}
          {show('CLUB') && results.clubs.length > 0 && (
            <ResultSection
              icon={<Users className="size-5" />}
              title="Câu lạc bộ"
              count={results.clubs.length}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                {results.clubs.map((club) => (
                  <Link
                    key={club.id}
                    to={`/clubs/${club.id}`}
                    className="rounded-xl border border-border bg-surface p-4 shadow-card hover:border-primary/30"
                  >
                    <h3 className="font-heading font-bold text-navy">{club.name}</h3>
                    <p className="mt-2 line-clamp-2 text-sm text-text-muted">{club.description}</p>
                    <p className="mt-3 text-xs font-semibold text-teal">
                      {club.memberCount} thành viên
                    </p>
                  </Link>
                ))}
              </div>
            </ResultSection>
          )}
          {show('PEOPLE') && results.people.length > 0 && (
            <ResultSection
              icon={<UserRound className="size-5" />}
              title="Đồng nghiệp liên quan"
              count={results.people.length}
            >
              <div className="grid gap-4 sm:grid-cols-3">
                {results.people.map((person) => (
                  <Link
                    key={person.id}
                    to={`/profile/${person.employeeId || person.id}`}
                    className="block rounded-xl border border-border bg-surface p-4 text-center shadow-card transition-all hover:border-primary/50 hover:shadow-md group"
                  >
                    <div className="mx-auto flex justify-center">
                      <Avatar name={person.name} src={person.avatarUrl} size="lg" />
                    </div>
                    <div className="mt-3 flex items-center justify-center gap-1.5">
                      <h3 className="font-bold text-navy group-hover:text-primary transition-colors">
                        {person.name}
                      </h3>
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary-strong">
                        {person.employeeId}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-primary-strong">{person.role}</p>
                    <p className="mt-1 text-xs text-text-muted">{person.department}</p>
                  </Link>
                ))}
              </div>
            </ResultSection>
          )}
          {show('POST') && results.posts.length > 0 && (
            <ResultSection
              icon={<FileText className="size-5" />}
              title="Bài viết cộng đồng"
              count={results.posts.length}
            >
              {results.posts.map((post) => (
                <Link
                  key={post.id}
                  to="/community"
                  className="block rounded-xl border border-border bg-surface p-4 shadow-card hover:border-primary/30"
                >
                  <h3 className="font-heading font-bold text-navy">{post.title}</h3>
                  <p className="mt-2 line-clamp-2 text-sm text-text-muted">{post.content}</p>
                  <p className="mt-3 text-xs font-semibold text-primary-strong">
                    {post.authorName}
                  </p>
                </Link>
              ))}
            </ResultSection>
          )}
        </div>
        <aside className="hidden flex-col gap-4 xl:flex">
          <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
            <h2 className="font-heading text-lg font-bold text-navy">Tìm kiếm gần đây</h2>
            <div className="mt-4 space-y-2">
              {['giải cầu lông 2026', 'thư viện sen trắng', 'lịch nghỉ lễ quốc khánh'].map(
                (value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setDraft(value)
                      setParams({ q: value })
                    }}
                    className="block w-full rounded-lg bg-background p-3 text-left text-sm text-text-muted hover:text-navy"
                  >
                    {value}
                  </button>
                ),
              )}
            </div>
          </section>
          <section className="rounded-xl bg-navy p-5 text-white">
            <h2 className="font-heading text-lg font-bold">Cần hỗ trợ thêm?</h2>
            <p className="mt-2 text-sm text-white/80">
              Nhắn tin trực tiếp với Quản trị viên qua Hộp thư Hỗ trợ nhân viên để được tiếp nhận và
              xử lý ngay.
            </p>
            <Link
              to="/chat?support=1"
              className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-teal px-4 text-sm font-bold text-white transition-colors hover:bg-teal/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Headset aria-hidden="true" className="size-4" />
              Chat Hỗ trợ trực tiếp
            </Link>
          </section>
        </aside>
      </div>
    </div>
  )
}

function ResultSection({
  icon,
  title,
  count,
  children,
}: {
  icon: ReactNode
  title: string
  count: number
  children: ReactNode
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2 text-navy">
        <span className="text-primary">{icon}</span>
        <h2 className="font-heading text-xl font-bold">{title}</h2>
        <span className="rounded-full bg-surface px-2 py-1 text-xs text-text-muted">
          {count} kết quả
        </span>
      </div>
      {children}
    </section>
  )
}
