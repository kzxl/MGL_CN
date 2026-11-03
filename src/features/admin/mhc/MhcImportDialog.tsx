import { useState } from 'react'
import { Download, FileUp, Upload } from 'lucide-react'

import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { useToast } from '@/components/ui/toast-context'
import type { MhcImportResult } from '@/features/mhc/mhc-types'
import { useImportMhcRows } from './mhc-admin-query'
import { CSV_TEMPLATE, parseMhcImportCsv } from './mhc-form-utils'

interface MhcImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function MhcImportDialog({ open, onOpenChange }: MhcImportDialogProps) {
  const { toast } = useToast()
  const importRows = useImportMhcRows()
  const [text, setText] = useState('')
  const [parseErrors, setParseErrors] = useState<Array<{ row: number; message: string }>>([])
  const [result, setResult] = useState<MhcImportResult | null>(null)
  const [error, setError] = useState('')
  const parsed = parseMhcImportCsv(text)

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([`\uFEFF${CSV_TEMPLATE}`], { type: 'text/csv' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'mhc-import-template.csv'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Import danh sách MHC"
        description="Tải CSV từ đợt khám sàng lọc sức khỏe. Chỉ quản lý MHC được import dữ liệu nhạy cảm."
        className="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={downloadTemplate}>
              <Download aria-hidden="true" className="size-4" />
              Tải file mẫu
            </Button>
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-navy">
              <FileUp aria-hidden="true" className="size-4" />
              Chọn CSV
              <input
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (!file) return
                  void file.text().then((content) => {
                    setText(content)
                    setResult(null)
                    setError('')
                  })
                }}
              />
            </label>
          </div>
          <label className="block text-sm font-semibold text-text" htmlFor="mhc-import-text">
            Nội dung CSV
          </label>
          <textarea
            id="mhc-import-text"
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              setResult(null)
              setError('')
              setParseErrors([])
            }}
            rows={8}
            className="field-control resize-y font-mono text-xs"
            placeholder={CSV_TEMPLATE}
          />
          <p className="text-xs text-text-muted">
            Cột bắt buộc: <code>employeeId</code>. Hỗ trợ thêm: joinedAt, reasonIn, sport, notes,
            screeningYear, riskLevel, screeningReason, clubId.
          </p>
          {text && (
            <p className="text-sm text-text-muted">
              Đọc được <strong className="text-navy">{parsed.rows.length}</strong> dòng hợp lệ
              {parsed.errors.length > 0 ? `, ${parsed.errors.length} dòng lỗi` : ''}.
            </p>
          )}
          {[...parsed.errors, ...parseErrors].slice(0, 5).map((item) => (
            <p key={`${item.row}-${item.message}`} className="text-xs text-error">
              Dòng {item.row}: {item.message}
            </p>
          ))}
          {result && (
            <div className="rounded-lg border border-teal/30 bg-teal/5 p-4 text-sm">
              <p className="font-bold text-teal">
                Đã import {result.imported} hội viên · bỏ qua {result.skipped}
              </p>
              {result.errors.length > 0 && (
                <ul className="mt-2 list-inside list-disc text-xs text-error">
                  {result.errors.slice(0, 5).map((item) => (
                    <li key={`${item.row}-${item.employeeId}`}>
                      Dòng {item.row} · {item.employeeId}: {item.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="rounded-lg bg-error/5 p-3 text-sm text-error">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Đóng
            </Button>
            <Button
              type="button"
              loading={importRows.isPending}
              disabled={parsed.rows.length === 0}
              onClick={() => {
                setError('')
                setParseErrors([])
                importRows.mutate(parsed.rows, {
                  onSuccess: (value) => {
                    setResult(value)
                    toast(`Đã import ${value.imported} hội viên MHC.`, { variant: 'success' })
                  },
                  onError: (caught) => {
                    setError(caught instanceof Error ? caught.message : 'Không thể import dữ liệu.')
                  },
                })
              }}
            >
              <Upload aria-hidden="true" className="size-4" />
              Import {parsed.rows.length > 0 ? `${parsed.rows.length} dòng` : ''}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
