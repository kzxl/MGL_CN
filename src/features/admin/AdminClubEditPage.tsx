import { ArrowLeft, Save, Trash2, Users } from 'lucide-react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { ErrorState } from '@/components/ui/ErrorState'
import { ImageUploadField } from '@/components/ui/ImageUploadField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { clubKeys, useClub } from '@/features/clubs/club-query'
import { CLUB_CATEGORY_LABELS } from '@/features/clubs/mock-clubs-data'
import type { ClubCategory, ClubItem } from '@/features/clubs/club-types'
import { deleteApiClub, updateApiClub } from '@/features/admin/admin-api-service'
import { isApiMode } from '@/lib/api-client'

export function AdminClubEditPage() {
  const { clubId } = useParams<{ clubId: string }>()
  const query = useClub(clubId)

  if (!isApiMode())
    return <ErrorState title="Chỉ hỗ trợ API" description="Trang này cần dữ liệu API thật." />
  if (query.isPending) return <CenteredSpinner label="Đang tải câu lạc bộ…" />
  if (query.isError)
    return <ErrorState title="Không thể tải câu lạc bộ" onRetry={() => void query.refetch()} />
  if (!query.data)
    return <ErrorState title="Không tìm thấy câu lạc bộ" description="CLB có thể đã bị xóa." />

  return <AdminClubEditForm key={query.data.id} club={query.data} />
}

function AdminClubEditForm({ club }: { club: ClubItem }) {
  const { toast } = useToast()
  const { user } = useAuth()
  const isAdmin = Boolean(user?.roles.includes('ADMIN'))
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const isPresetCategory = Object.prototype.hasOwnProperty.call(
    CLUB_CATEGORY_LABELS,
    club.category,
  )
  const [name, setName] = useState(club.name)
  const [category, setCategory] = useState<string>(isPresetCategory ? club.category : 'OTHER')
  const [customCategory, setCustomCategory] = useState<string>(
    isPresetCategory ? '' : club.category,
  )
  const [description, setDescription] = useState(club.description)
  const [visibility, setVisibility] = useState<'PUBLIC' | 'PRIVATE'>(club.visibility ?? 'PUBLIC')
  const [imageUrl, setImageUrl] = useState<string | null>(club.imageUrl)
  const [logoUrl, setLogoUrl] = useState<string | null>(club.logoUrl ?? null)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [error, setError] = useState('')

  async function save() {
    if (name.trim().length < 3) {
      setError('Tên câu lạc bộ phải có ít nhất 3 ký tự.')
      return
    }
    if (description.trim().length < 10) {
      setError('Mô tả câu lạc bộ phải có ít nhất 10 ký tự.')
      return
    }
    const resolvedCategory = category === 'OTHER' ? customCategory.trim() : category
    if (category === 'OTHER' && resolvedCategory.length < 2) {
      setError('Vui lòng nhập tên nhóm hoạt động khác (tối thiểu 2 ký tự).')
      return
    }
    setSaving(true)
    setError('')
    try {
      await updateApiClub(club.id, {
        name: name.trim(),
        category: resolvedCategory,
        description: description.trim(),
        visibility,
        ...(isAdmin ? { imageUrl, logoUrl } : {}),
      })
      await queryClient.invalidateQueries({ queryKey: clubKeys.all })
      toast('Đã cập nhật câu lạc bộ.', { variant: 'success' })
      void navigate('/admin/clubs')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không thể cập nhật câu lạc bộ.')
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    setDeleting(true)
    setError('')
    try {
      await deleteApiClub(club.id)
      await queryClient.invalidateQueries({ queryKey: clubKeys.all })
      toast('Đã xóa câu lạc bộ.', { variant: 'success' })
      void navigate('/admin/clubs', { replace: true })
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Không thể xóa câu lạc bộ.'
      setError(message)
      toast(message, { variant: 'error' })
      setDeleteOpen(false)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <Link
        to="/admin/clubs"
        className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-text-muted hover:text-primary-strong"
      >
        <ArrowLeft aria-hidden="true" className="size-4" /> Quản lý câu lạc bộ
      </Link>
      <header>
        <Badge variant="info">
          {category === 'OTHER'
            ? customCategory.trim() || 'Nhóm khác'
            : CLUB_CATEGORY_LABELS[category as ClubCategory] ?? category}
        </Badge>
        <h1 className="mt-3 text-3xl font-bold text-navy">Chỉnh sửa câu lạc bộ</h1>
        <p className="mt-2 text-sm text-text-muted">
          Cập nhật thông tin và ảnh bìa. Trưởng CLB được quản lý riêng trong danh sách CLB.
        </p>
      </header>

      <Card className="space-y-5">
        <div className="flex items-center gap-3 rounded-lg bg-background p-3 text-sm text-text-muted">
          <Users aria-hidden="true" className="size-5 text-teal" />
          <span>
            <strong className="text-navy">{club.memberCount}</strong> thành viên · Trưởng CLB:{' '}
            <strong className="text-navy">{club.leaderName}</strong>
          </span>
        </div>
        <Input
          required
          label="Tên câu lạc bộ"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Select
          required
          label="Nhóm hoạt động"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          options={[
            ...Object.entries(CLUB_CATEGORY_LABELS).map(([value, label]) => ({
              value,
              label,
            })),
            { value: 'OTHER', label: 'Khác (tự nhập nhóm hoạt động)…' },
          ]}
        />
        {category === 'OTHER' && (
          <Input
            required
            label="Tên nhóm hoạt động khác"
            value={customCategory}
            maxLength={60}
            placeholder="Ví dụ: Công nghệ & AI, E-Sports, Gia đình & Trẻ em…"
            onChange={(event) => setCustomCategory(event.target.value)}
          />
        )}
        <Select
          label="Chế độ hoạt động"
          value={visibility}
          onChange={(event) => setVisibility(event.target.value as 'PUBLIC' | 'PRIVATE')}
          options={[
            { value: 'PUBLIC', label: 'Công khai — Hiển thị với toàn thể nhân viên' },
            { value: 'PRIVATE', label: 'Riêng tư — Chỉ hiển thị với thành viên trong nhóm' },
          ]}
        />
        <Textarea
          required
          label="Mô tả"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={5}
        />
        {isAdmin ? (
          <>
            <ImageUploadField
              label="Ảnh bìa câu lạc bộ"
              value={imageUrl}
              onChange={setImageUrl}
              disabled={saving || deleting}
            />
            <ImageUploadField
              label="Logo câu lạc bộ"
              value={logoUrl}
              onChange={setLogoUrl}
              hint="Ảnh vuông JPEG/PNG/WebP, tối đa 5 MB."
              aspect="square"
              disabled={saving || deleting}
            />
          </>
        ) : (
          <p className="rounded-lg border border-border bg-background/60 px-3.5 py-2.5 text-xs text-text-muted">
            Ảnh bìa và logo câu lạc bộ chỉ do Trưởng CLB, Phó CLB hoặc Quản trị viên (Admin) cập nhật.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm font-semibold text-error">
            {error}
          </p>
        )}
      </Card>

      <div className="flex flex-wrap justify-between gap-3">
        <Button
          type="button"
          variant="danger"
          iconLeft={<Trash2 className="size-4" />}
          disabled={saving}
          onClick={() => setDeleteOpen(true)}
        >
          Xóa câu lạc bộ
        </Button>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => void navigate('/admin/clubs')}>
            Hủy
          </Button>
          <Button
            loading={saving}
            iconLeft={<Save className="size-4" />}
            onClick={() => void save()}
          >
            Lưu thay đổi
          </Button>
        </div>
      </div>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent
          title="Xóa câu lạc bộ?"
          description={`CLB “${club.name}” và danh sách thành viên sẽ bị xóa. Nếu CLB còn giải đấu, lịch sinh hoạt hoặc dữ liệu Hội MHC, hệ thống sẽ chặn thao tác này.`}
        >
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
              Hủy
            </Button>
            <Button variant="danger" loading={deleting} onClick={() => void remove()}>
              Xóa câu lạc bộ
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
