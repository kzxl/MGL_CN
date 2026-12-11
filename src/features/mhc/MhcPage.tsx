import { useState, type FormEvent } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  CalendarDays,
  CheckCircle2,
  Clock3,
  HeartPulse,
  MapPin,
  Plus,
  ShieldCheck,
  Stethoscope,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { ErrorState } from '@/components/ui/ErrorState'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/toast-context'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'
import {
  useCreateMhcTrainingLog,
  useDeleteMhcTrainingLog,
  useMhcMe,
  useReportMhcAbsence,
  useReportMhcMeetingAbsence,
} from '@/features/mhc/mhc-query'
import {
  MHC_ATTENDANCE_LABELS,
  MHC_RISK_LABELS,
  MHC_STATUS_LABELS,
  type MhcMeeting,
  type MhcSession,
} from '@/features/mhc/mhc-types'

function Stat({
  icon,
  value,
  label,
  tone = 'primary',
}: {
  icon: React.ReactNode
  value: string | number
  label: string
  tone?: 'primary' | 'teal' | 'warning'
}) {
  const color = tone === 'teal' ? 'text-teal' : tone === 'warning' ? 'text-warning' : 'text-primary'
  return (
    <Card className="p-4">
      <span className={color}>{icon}</span>
      <p className="mt-2 font-heading text-2xl font-bold text-navy">{value}</p>
      <p className="text-xs text-text-muted">{label}</p>
    </Card>
  )
}

function MemberStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={status === 'ACTIVE' ? 'success' : status === 'LEFT' ? 'neutral' : 'error'}>
      {MHC_STATUS_LABELS[status as keyof typeof MHC_STATUS_LABELS] ?? status}
    </Badge>
  )
}

export function MhcPage({ embedded = false }: { embedded?: boolean } = {}) {
  const meQuery = useMhcMe()
  const absence = useReportMhcAbsence()
  const meetingAbsence = useReportMhcMeetingAbsence()
  const createTrainingLog = useCreateMhcTrainingLog()
  const deleteTrainingLog = useDeleteMhcTrainingLog()
  const { toast } = useToast()
  const [selectedSession, setSelectedSession] = useState<MhcSession | null>(null)
  const [selectedMeeting, setSelectedMeeting] = useState<MhcMeeting | null>(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [trainingFormOpen, setTrainingFormOpen] = useState(false)
  const [trainingError, setTrainingError] = useState('')
  const [trainingForm, setTrainingForm] = useState({
    trainingDate: new Date().toISOString().slice(0, 10),
    durationMinutes: '30',
    activity: '',
    location: '',
    notes: '',
  })

  if (meQuery.isPending) return <CenteredSpinner label="Đang tải Hội MHC…" />
  if (meQuery.isError)
    return (
      <ErrorState
        title="Không thể tải Hội MHC"
        description="Vui lòng thử tải lại trang."
        onRetry={() => void meQuery.refetch()}
      />
    )

  const me = meQuery.data
  if (!me?.isMember) {
    return (
      <div className="space-y-6">
        {!embedded && (
          <header>
            <Badge variant="primary">
              <HeartPulse aria-hidden="true" className="mr-1 size-3.5" /> Hội MHC
            </Badge>
            <h1 className="mt-3 font-heading text-3xl font-bold text-navy">Hội MHC</h1>
            <p className="mt-2 max-w-2xl text-sm text-text-muted">
              Hội MHC là tập hợp nhân viên cần tăng cường vận động sau khám sàng lọc sức khỏe hằng
              năm. Nhân viên không thuộc diện MHC vẫn có thể tham gia CLB thể thao tự nguyện.
            </p>
          </header>
        )}
        <Card className="p-6">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <HeartPulse aria-hidden="true" className="size-6" />
            </span>
            <div>
              <h2 className="font-heading text-lg font-bold text-navy">
                Bạn không thuộc diện Hội MHC
              </h2>
              <p className="mt-1 text-sm text-text-muted">
                Hãy khám phá các câu lạc bộ thể thao và tham gia nếu bạn muốn. Việc tham gia hoàn
                toàn tự nguyện.
              </p>
            </div>
            <Link
              to="/clubs"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-white sm:ml-auto"
            >
              Khám phá CLB <ArrowRight className="size-4" />
            </Link>
          </div>
        </Card>
        {me?.eligibleClubs && me.eligibleClubs.length > 0 && (
          <Card className="p-5">
            <h2 className="font-heading text-lg font-bold text-navy">CLB đủ điều kiện MHC</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {me.eligibleClubs.map((club) => (
                <Link
                  key={club.id}
                  to={`/clubs/${club.id}`}
                  className="rounded-lg border border-border bg-background p-4 hover:border-primary/40"
                >
                  <h3 className="font-bold text-navy">{club.name}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-text-muted">{club.description}</p>
                  <p className="mt-2 text-xs font-semibold text-teal">
                    {club.memberCount} thành viên
                  </p>
                </Link>
              ))}
            </div>
          </Card>
        )}
      </div>
    )
  }

  const member = me.member!
  const summary = me.attendanceSummary
  const upcomingActivities = [
    ...me.upcomingSessions.map((session) => ({ kind: 'session' as const, session })),
    ...me.upcomingMeetings.map((meeting) => ({ kind: 'meeting' as const, meeting })),
  ].sort((left, right) => {
    const leftAt = left.kind === 'session' ? left.session.startsAt : left.meeting.startsAt
    const rightAt = right.kind === 'session' ? right.session.startsAt : right.meeting.startsAt
    return leftAt.localeCompare(rightAt)
  })

  const submitTrainingLog = (event: FormEvent) => {
    event.preventDefault()
    setTrainingError('')
    const duration = Number(trainingForm.durationMinutes)
    if (!trainingForm.trainingDate || !trainingForm.activity.trim()) {
      setTrainingError('Vui lòng nhập ngày và hoạt động tập luyện.')
      return
    }
    if (!Number.isFinite(duration) || duration < 1 || duration > 600) {
      setTrainingError('Thời lượng phải từ 1 đến 600 phút.')
      return
    }
    createTrainingLog.mutate(
      {
        trainingDate: trainingForm.trainingDate,
        durationMinutes: duration,
        activity: trainingForm.activity.trim(),
        ...(trainingForm.location.trim() ? { location: trainingForm.location.trim() } : {}),
        ...(trainingForm.notes.trim() ? { notes: trainingForm.notes.trim() } : {}),
      },
      {
        onSuccess: () => {
          toast('Đã ghi nhận buổi tập ngoài CLB.', { variant: 'success' })
          setTrainingFormOpen(false)
          setTrainingForm({
            trainingDate: new Date().toISOString().slice(0, 10),
            durationMinutes: '30',
            activity: '',
            location: '',
            notes: '',
          })
        },
        onError: (caught) => {
          setTrainingError(
            caught instanceof Error ? caught.message : 'Không thể ghi nhận buổi tập lúc này.',
          )
        },
      },
    )
  }

  return (
    <div className="space-y-6">
      {!embedded && (
        <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">
                <HeartPulse aria-hidden="true" className="mr-1 size-3.5" /> Hội MHC
              </Badge>
              <MemberStatusBadge status={member.status} />
              <span className="text-xs text-text-muted">
                Thành viên từ {formatFullDate(member.joinedAt)}
              </span>
            </div>
            <h1 className="mt-3 font-heading text-3xl font-bold text-navy">Hội MHC của bạn</h1>
            <p className="mt-2 max-w-2xl text-sm text-text-muted">
              Theo dõi CLB rèn luyện, lịch tập và kết quả điểm danh của bạn. Dữ liệu sức khỏe chỉ hiển
              thị với bạn và quản lý MHC.
            </p>
          </div>
          {me.assignment && (
            <Link
              to={`/clubs/${me.assignment.clubId}`}
              className="inline-flex min-h-11 items-center gap-2 self-start rounded-lg border border-border bg-surface px-4 text-sm font-bold text-navy"
            >
              Xem CLB <ArrowRight className="size-4" />
            </Link>
          )}
        </header>
      )}
      {embedded && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">
              <HeartPulse aria-hidden="true" className="mr-1 size-3.5" /> Hội viên MHC
            </Badge>
            <MemberStatusBadge status={member.status} />
            <span className="text-xs text-text-muted">
              Tham gia từ {formatFullDate(member.joinedAt)} · Dữ liệu sức khỏe chỉ hiển thị với bạn
              và Ban Quản lý MHC.
            </span>
          </div>
          {me.assignment && me.assignment.clubId !== 'club-mhc' && (
            <Link
              to={`/clubs/${me.assignment.clubId}`}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-bold text-navy hover:border-primary/40"
            >
              CLB thể thao đang tập <ArrowRight className="size-3.5" />
            </Link>
          )}
        </div>
      )}

      {me.requiredSelection && (
        <Card className="border-warning/40 bg-warning/5 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <AlertTriangle aria-hidden="true" className="size-6 shrink-0 text-warning" />
            <div className="flex-1">
              <h2 className="font-heading text-lg font-bold text-navy">
                Bạn chưa chọn CLB rèn luyện
              </h2>
              <p className="mt-1 text-sm text-text-muted">
                Hội viên MHC cần chọn 01 CLB thể thao để bắt đầu ghi nhận lịch rèn luyện.
              </p>
            </div>
            <Link
              to="/mhc/select-club"
              className="inline-flex min-h-11 items-center gap-2 self-start rounded-lg bg-primary px-4 text-sm font-bold text-white"
            >
              Chọn CLB ngay <ArrowRight className="size-4" />
            </Link>
          </div>
        </Card>
      )}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          icon={<CheckCircle2 className="size-5" />}
          value={summary.present}
          label="Buổi đã tham gia"
          tone="teal"
        />
        <Stat
          icon={<Activity className="size-5" />}
          value={`${summary.rate}%`}
          label="Tỷ lệ điểm danh"
        />
        <Stat
          icon={<XCircle className="size-5" />}
          value={summary.absent + summary.excused}
          label="Buổi vắng / có phép"
          tone="warning"
        />
        <Stat
          icon={<Award className="size-5" />}
          value={me.points}
          label="Điểm rèn luyện"
          tone="teal"
        />
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.8fr)]">
        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-heading text-xl font-bold text-navy">CLB rèn luyện chính thức</h2>
              <Link to="/mhc/select-club" className="text-sm font-semibold text-primary">
                Đổi CLB
              </Link>
            </div>
            {me.assignment ? (
              <div className="mt-4 flex flex-col gap-3 rounded-lg border border-primary/15 bg-primary/5 p-4 sm:flex-row sm:items-center">
                <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Users aria-hidden="true" className="size-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-heading text-lg font-bold text-navy">
                    {me.assignment.clubName}
                  </h3>
                  <p className="text-xs text-text-muted">
                    Bắt đầu từ {formatFullDate(me.assignment.startedAt)}
                  </p>
                </div>
                <Link
                  to={`/clubs/${me.assignment.clubId}`}
                  className="inline-flex min-h-10 items-center rounded-lg border border-border bg-surface px-3 text-sm font-bold text-navy"
                >
                  Chi tiết CLB
                </Link>
              </div>
            ) : (
              <p className="mt-4 rounded-lg bg-background p-4 text-sm text-text-muted">
                Chưa có CLB rèn luyện. Vui lòng chọn CLB để nhận lịch tập.
              </p>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-heading text-xl font-bold text-navy">Lịch rèn luyện sắp tới</h2>
              <Link to="/calendar" className="text-sm font-semibold text-primary">
                Xem lịch
              </Link>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <div className="rounded-lg bg-teal/10 p-3">
                <p className="text-lg font-bold text-teal">
                  {me.trainingSummary.clubSessionsAttended}
                </p>
                <p className="text-xs text-text-muted">Buổi CLB · 7 ngày</p>
              </div>
              <div className="rounded-lg bg-warning/10 p-3">
                <p className="text-lg font-bold text-warning">
                  {me.trainingSummary.meetingsAttended}
                </p>
                <p className="text-xs text-text-muted">Họp Hội MHC · 7 ngày</p>
              </div>
              <div className="rounded-lg bg-navy/5 p-3">
                <p className="text-lg font-bold text-navy">{me.trainingSummary.extraSessions}</p>
                <p className="text-xs text-text-muted">
                  Tập ngoài CLB · {me.trainingSummary.extraMinutes} phút
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              {upcomingActivities.length === 0 && (
                <p className="rounded-lg bg-background p-4 text-sm text-text-muted">
                  Chưa có buổi tập hoặc cuộc họp nào sắp diễn ra.
                </p>
              )}
              {upcomingActivities.map((activity) =>
                activity.kind === 'session' ? (
                  <article
                    key={`session-${activity.session.id}`}
                    className="rounded-lg border border-border bg-background p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={activity.session.mhcRequired ? 'warning' : 'success'}>
                        {activity.session.mhcRequired ? 'Bắt buộc MHC' : 'Sinh hoạt CLB'}
                      </Badge>
                      {activity.session.attendanceStatus && (
                        <Badge
                          variant={
                            activity.session.attendanceStatus === 'PRESENT'
                              ? 'success'
                              : activity.session.attendanceStatus === 'EXCUSED'
                                ? 'info'
                                : 'error'
                          }
                        >
                          {MHC_ATTENDANCE_LABELS[activity.session.attendanceStatus]}
                        </Badge>
                      )}
                    </div>
                    <h3 className="mt-2 font-bold text-navy">{activity.session.title}</h3>
                    <p className="mt-2 flex items-center gap-2 text-xs text-text-muted">
                      <Clock3 className="size-4" />
                      {formatFullDate(activity.session.startsAt)} ·{' '}
                      {formatTimeRange(activity.session.startsAt, activity.session.endsAt)}
                    </p>
                    <p className="mt-1 flex items-center gap-2 text-xs text-text-muted">
                      <MapPin className="size-4" />
                      {activity.session.location}
                    </p>
                    {activity.session.coach && (
                      <p className="mt-1 text-xs text-text-muted">HLV: {activity.session.coach}</p>
                    )}
                    {activity.session.attendanceStatus !== 'PRESENT' &&
                      activity.session.attendanceStatus !== 'EXCUSED' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="mt-3"
                          onClick={() => {
                            setSelectedSession(activity.session)
                            setReason('')
                            setError('')
                          }}
                        >
                          Báo vắng
                        </Button>
                      )}
                  </article>
                ) : (
                  <article
                    key={`meeting-${activity.meeting.id}`}
                    className="rounded-lg border border-warning/25 bg-warning/5 p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="warning">Họp Hội MHC</Badge>
                      {activity.meeting.attendanceStatus && (
                        <Badge
                          variant={
                            activity.meeting.attendanceStatus === 'PRESENT'
                              ? 'success'
                              : activity.meeting.attendanceStatus === 'EXCUSED'
                                ? 'info'
                                : 'error'
                          }
                        >
                          {MHC_ATTENDANCE_LABELS[activity.meeting.attendanceStatus]}
                        </Badge>
                      )}
                    </div>
                    <h3 className="mt-2 font-bold text-navy">{activity.meeting.title}</h3>
                    <p className="mt-2 flex items-center gap-2 text-xs text-text-muted">
                      <Clock3 className="size-4" />
                      {formatFullDate(activity.meeting.startsAt)} ·{' '}
                      {formatTimeRange(activity.meeting.startsAt, activity.meeting.endsAt)}
                    </p>
                    <p className="mt-1 flex items-center gap-2 text-xs text-text-muted">
                      <MapPin className="size-4" />
                      {activity.meeting.location}
                    </p>
                    {activity.meeting.notes && (
                      <p className="mt-1 text-xs text-text-muted">{activity.meeting.notes}</p>
                    )}
                    {activity.meeting.attendanceStatus !== 'PRESENT' &&
                      activity.meeting.attendanceStatus !== 'EXCUSED' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="mt-3"
                          onClick={() => {
                            setSelectedMeeting(activity.meeting)
                            setReason('')
                            setError('')
                          }}
                        >
                          Báo vắng họp
                        </Button>
                      )}
                  </article>
                ),
              )}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-heading text-xl font-bold text-navy">Tập ngoài CLB</h2>
                <p className="mt-1 text-xs text-text-muted">
                  Ghi nhận các buổi tập tại nhà hoặc ngoài lịch CLB để báo cáo Hội MHC.
                </p>
              </div>
              <Button
                size="sm"
                variant={trainingFormOpen ? 'secondary' : 'primary'}
                onClick={() => {
                  setTrainingFormOpen((open) => !open)
                  setTrainingError('')
                }}
              >
                <Plus aria-hidden="true" className="size-4" />
                {trainingFormOpen ? 'Đóng form' : 'Ghi nhận buổi tập'}
              </Button>
            </div>

            {trainingFormOpen && (
              <form
                onSubmit={submitTrainingLog}
                className="mt-4 space-y-3 rounded-lg bg-background p-4"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Ngày tập"
                    type="date"
                    value={trainingForm.trainingDate}
                    onChange={(event) =>
                      setTrainingForm((current) => ({
                        ...current,
                        trainingDate: event.target.value,
                      }))
                    }
                    required
                  />
                  <Input
                    label="Thời lượng (phút)"
                    type="number"
                    min={1}
                    max={600}
                    value={trainingForm.durationMinutes}
                    onChange={(event) =>
                      setTrainingForm((current) => ({
                        ...current,
                        durationMinutes: event.target.value,
                      }))
                    }
                    required
                  />
                </div>
                <Input
                  label="Hoạt động"
                  placeholder="VD: Chạy bộ, Yoga, Đạp xe…"
                  value={trainingForm.activity}
                  onChange={(event) =>
                    setTrainingForm((current) => ({ ...current, activity: event.target.value }))
                  }
                  required
                />
                <Input
                  label="Địa điểm (không bắt buộc)"
                  placeholder="VD: Nhà riêng, công viên…"
                  value={trainingForm.location}
                  onChange={(event) =>
                    setTrainingForm((current) => ({ ...current, location: event.target.value }))
                  }
                />
                <label className="block text-sm font-semibold text-text" htmlFor="training-notes">
                  Ghi chú (không bắt buộc)
                  <textarea
                    id="training-notes"
                    rows={3}
                    maxLength={1000}
                    value={trainingForm.notes}
                    onChange={(event) =>
                      setTrainingForm((current) => ({ ...current, notes: event.target.value }))
                    }
                    className="field-control mt-1.5 resize-none"
                    placeholder="Ví dụ: chạy 5 km, tập 3 hiệp…"
                  />
                </label>
                {trainingError && (
                  <p role="alert" className="rounded-lg bg-error/5 p-3 text-sm text-error">
                    {trainingError}
                  </p>
                )}
                <Button type="submit" loading={createTrainingLog.isPending}>
                  Lưu buổi tập
                </Button>
              </form>
            )}

            <div className="mt-4 space-y-2">
              {me.recentTrainingLogs.length === 0 ? (
                <p className="rounded-lg bg-background p-4 text-sm text-text-muted">
                  Chưa có buổi tập ngoài CLB nào.
                </p>
              ) : (
                me.recentTrainingLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background p-3"
                  >
                    <div>
                      <p className="font-semibold text-navy">{log.activity}</p>
                      <p className="text-xs text-text-muted">
                        {formatFullDate(`${log.trainingDate}T00:00:00+07:00`)} ·{' '}
                        {log.durationMinutes} phút
                        {log.location ? ` · ${log.location}` : ''}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Xóa buổi tập ${log.activity}`}
                      loading={
                        deleteTrainingLog.isPending && deleteTrainingLog.variables === log.id
                      }
                      onClick={() => {
                        deleteTrainingLog.mutate(log.id, {
                          onSuccess: () =>
                            toast('Đã xóa buổi tập ngoài CLB.', { variant: 'success' }),
                          onError: (caught) =>
                            toast(
                              caught instanceof Error ? caught.message : 'Không thể xóa buổi tập.',
                              { variant: 'error' },
                            ),
                        })
                      }}
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-heading text-xl font-bold text-navy">Lịch sử điểm danh</h2>
            <div className="mt-4 overflow-x-auto">
              {me.recentAttendance.length === 0 ? (
                <p className="rounded-lg bg-background p-4 text-sm text-text-muted">
                  Chưa có buổi điểm danh nào.
                </p>
              ) : (
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead className="text-xs uppercase text-text-muted">
                    <tr>
                      <th className="pb-2">Buổi tập</th>
                      <th className="pb-2">Thời gian</th>
                      <th className="pb-2">Trạng thái</th>
                      <th className="pb-2">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody>
                    {me.recentAttendance.map((record) => (
                      <tr key={record.id} className="border-t border-border">
                        <td className="py-3">
                          <p className="font-semibold text-navy">{record.sessionTitle}</p>
                          <p className="text-xs text-text-muted">{record.clubName}</p>
                        </td>
                        <td className="py-3 text-xs text-text-muted">
                          {formatFullDate(record.startsAt)}
                        </td>
                        <td className="py-3">
                          <Badge
                            variant={
                              record.status === 'PRESENT'
                                ? 'success'
                                : record.status === 'EXCUSED'
                                  ? 'info'
                                  : 'error'
                            }
                          >
                            {MHC_ATTENDANCE_LABELS[record.status]}
                          </Badge>
                        </td>
                        <td className="max-w-56 py-3 text-xs text-text-muted">
                          {record.reason ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2 text-navy">
              <Stethoscope aria-hidden="true" className="size-5 text-primary" />
              <h2 className="font-heading text-lg font-bold">Hồ sơ sức khỏe của bạn</h2>
            </div>
            <p className="mt-1 text-xs text-text-muted">
              Chỉ bạn và quản lý MHC nhìn thấy nội dung này.
            </p>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-text-muted">Trạng thái</dt>
                <dd className="font-semibold text-navy">{MHC_STATUS_LABELS[member.status]}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-text-muted">Môn thể thao</dt>
                <dd className="font-semibold text-navy">{member.sport ?? '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-text-muted">Năm sàng lọc</dt>
                <dd className="font-semibold text-navy">
                  {me.screening?.year ?? member.screeningYear ?? '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-text-muted">Mức rủi ro</dt>
                <dd className="font-semibold text-navy">
                  {me.screening?.riskLevel
                    ? (MHC_RISK_LABELS[me.screening.riskLevel] ?? me.screening.riskLevel)
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-text-muted">Lý do gia nhập</dt>
                <dd className="mt-1 rounded-lg bg-background p-3 text-sm text-navy">
                  {member.reasonIn ?? '—'}
                </dd>
              </div>
              {member.notes && (
                <div>
                  <dt className="text-text-muted">Ghi chú</dt>
                  <dd className="mt-1 text-sm text-navy">{member.notes}</dd>
                </div>
              )}
            </dl>
          </Card>

          <Card className="bg-navy p-5 text-white">
            <ShieldCheck aria-hidden="true" className="size-8 text-gold" />
            <h2 className="mt-3 font-heading text-lg font-bold">Cam kết rèn luyện</h2>
            <p className="mt-2 text-sm text-white/75">
              Duy trì tối thiểu 3 buổi/tuần và báo vắng trước buổi tập nếu không thể tham dự. Điểm
              rèn luyện được cộng theo số buổi có mặt.
            </p>
          </Card>

          {me.recentAttendance.length > 0 && (
            <Card className="p-5">
              <div className="flex items-center gap-2 text-navy">
                <CalendarDays aria-hidden="true" className="size-5 text-primary" />
                <h2 className="font-heading text-lg font-bold">Buổi tập gần nhất</h2>
              </div>
              <p className="mt-2 text-sm text-text-muted">{me.recentAttendance[0]?.sessionTitle}</p>
              <p className="text-xs text-text-muted">
                {formatFullDate(me.recentAttendance[0]?.startsAt ?? '')}
              </p>
            </Card>
          )}
        </aside>
      </div>

      <Dialog
        open={Boolean(selectedSession)}
        onOpenChange={(open) => {
          if (!open) setSelectedSession(null)
        }}
      >
        <DialogContent
          title="Báo vắng buổi rèn luyện"
          description={
            selectedSession
              ? `${selectedSession.title} · ${formatFullDate(selectedSession.startsAt)}`
              : undefined
          }
        >
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (!selectedSession || !reason.trim()) return
              absence.mutate(
                { sessionId: selectedSession.id, reason: reason.trim() },
                {
                  onSuccess: () => {
                    toast('Đã gửi báo vắng buổi rèn luyện.', { variant: 'success' })
                    setSelectedSession(null)
                  },
                  onError: (caught) => {
                    setError(
                      caught instanceof Error ? caught.message : 'Không thể báo vắng lúc này.',
                    )
                  },
                },
              )
            }}
          >
            <label className="block text-sm font-bold text-navy" htmlFor="mhc-absence-reason">
              Lý do vắng
            </label>
            <textarea
              id="mhc-absence-reason"
              required
              rows={4}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="field-control resize-none"
              placeholder="Ví dụ: trùng lịch công tác, khám bệnh định kỳ…"
            />
            {error && (
              <p role="alert" className="rounded-lg bg-error/5 p-3 text-sm text-error">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setSelectedSession(null)}>
                Hủy
              </Button>
              <Button type="submit" loading={absence.isPending} disabled={!reason.trim()}>
                Gửi báo vắng
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(selectedMeeting)}
        onOpenChange={(open) => {
          if (!open) setSelectedMeeting(null)
        }}
      >
        <DialogContent
          title="Báo vắng họp Hội MHC"
          description={
            selectedMeeting
              ? `${selectedMeeting.title} · ${formatFullDate(selectedMeeting.startsAt)}`
              : undefined
          }
        >
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (!selectedMeeting || !reason.trim()) return
              meetingAbsence.mutate(
                { meetingId: selectedMeeting.id, reason: reason.trim() },
                {
                  onSuccess: () => {
                    toast('Đã gửi báo vắng họp Hội MHC.', { variant: 'success' })
                    setSelectedMeeting(null)
                  },
                  onError: (caught) => {
                    setError(
                      caught instanceof Error ? caught.message : 'Không thể báo vắng lúc này.',
                    )
                  },
                },
              )
            }}
          >
            <label
              className="block text-sm font-bold text-navy"
              htmlFor="mhc-meeting-absence-reason"
            >
              Lý do vắng
            </label>
            <textarea
              id="mhc-meeting-absence-reason"
              required
              rows={4}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="field-control resize-none"
              placeholder="Ví dụ: trùng lịch công tác, khám bệnh định kỳ…"
            />
            {error && (
              <p role="alert" className="rounded-lg bg-error/5 p-3 text-sm text-error">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setSelectedMeeting(null)}>
                Hủy
              </Button>
              <Button type="submit" loading={meetingAbsence.isPending} disabled={!reason.trim()}>
                Gửi báo vắng
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
