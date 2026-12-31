import { TASK_PERIOD_OPTIONS, TASK_STATUS, TASK_STATUS_LABEL } from '@share/fields_task'

export type TaskStatus = (typeof TASK_STATUS)[keyof typeof TASK_STATUS]
export type View = 'week' | 'month' | 'quarter'
export type ApprovalStatus = 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED'
// Giai đoạn (Share TASK_STAGE): chưa bắt đầu / đang làm / đợi duyệt / đã duyệt
export type TaskStage = 'TODO' | 'DOING' | 'LATE' | 'EXTENDED' | 'PENDING' | 'APPROVED'
export type ReasonType = 'REASONABLE' | 'UNREASONABLE'

export type Extension = {
  old_due_date: string
  new_due_date: string
  reason: string
  reason_type?: ReasonType | null // admin đánh giá; lần gia hạn cũ có thể chưa có
  extended_at: string
}

// Một dòng công việc do api trả về (ngày dạng yyyy-mm-dd)
export type ApiTask = {
  id: number
  title: string
  description: string | null
  period_type: string
  assignee_id: number
  assignee_name: string
  assigned_by_name?: string // người giao (chi tiết)
  assigned_at?: string
  start_date: string
  original_due_date: string
  due_date: string
  extension_count: number
  total_days: number
  status: TaskStatus
  stage: TaskStage
  manual_status?: TaskStatus | null
  completed_at: string | null
  approval_status: ApprovalStatus
  reviewed_by?: number | null
  reviewed_by_name?: string | null
  reviewed_at?: string | null
  review_note?: string | null
  extensions: Extension[]
  file_name?: string | null // tên tệp đầu tiên (danh sách)
  file_count?: number // tệp lúc giao việc
  result_file_count?: number // tệp kết quả người làm nộp khi hoàn thành
  completion_note?: string | null // ghi chú khi hoàn thành
  files?: TaskFile[] // chỉ có ở chi tiết (GET /api/tasks/:id)
}

export type TaskFile = {
  id: number
  kind: 'ASSIGN' | 'RESULT'
  display_name: string
  mime_type: string | null
  size_bytes: number | string
  uploaded_by_name: string
  uploaded_at: string
}

export const fmtSize = (bytes: number | string) => {
  const n = Number(bytes)
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

export const STATUS_LABEL = TASK_STATUS_LABEL as Record<TaskStatus, string>

// Trạng thái người phụ trách tự chọn được
export const SELF_STATUSES: TaskStatus[] = [TASK_STATUS.TODO, TASK_STATUS.DOING, TASK_STATUS.DONE]

export const STATUS_CLASS: Record<TaskStatus, string> = {
  TODO: 'bg-gray-100 text-muted',
  DOING: 'bg-blue-50 text-blue-600',
  EXTENDED: 'bg-amber-50 text-amber-700',
  LATE: 'bg-red-50 text-danger',
  DONE: 'bg-green-50 text-brand-2',
}

export const periodLabel = (value: string) => TASK_PERIOD_OPTIONS.find((o) => o.value === value)?.label ?? value

// "yyyy-mm-dd" <-> Date (giờ địa phương, không lệch múi giờ)
export const parseDate = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const addDays = (s: string, n: number) => {
  const d = parseDate(s)
  d.setDate(d.getDate() + n)
  return toIso(d)
}

export const fmt = (x: Date) =>
  `${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')}/${x.getFullYear()}`
export const fmtIso = (s: string) => fmt(parseDate(s))

export const dayOnly = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate())

export const diffDays = (a: Date, b: Date) => Math.round((dayOnly(a).getTime() - dayOnly(b).getTime()) / 864e5)

export function getRange(view: View, a: Date) {
  // Tuần: thứ 2 -> chủ nhật
  if (view === 'week') {
    const s = dayOnly(a)
    s.setDate(s.getDate() - ((s.getDay() + 6) % 7))
    const e = new Date(s)
    e.setDate(e.getDate() + 6)
    const dm = (x: Date) => fmt(x).slice(0, 5)
    return { s, e, label: `Tuần ${dm(s)} – ${dm(e)}/${e.getFullYear()}` }
  }
  if (view === 'month') {
    return {
      s: new Date(a.getFullYear(), a.getMonth(), 1),
      e: new Date(a.getFullYear(), a.getMonth() + 1, 0),
      label: `Tháng ${a.getMonth() + 1}/${a.getFullYear()}`,
    }
  }
  const q = Math.floor(a.getMonth() / 3)
  return {
    s: new Date(a.getFullYear(), q * 3, 1),
    e: new Date(a.getFullYear(), q * 3 + 3, 0),
    label: `Quý ${q + 1}/${a.getFullYear()}`,
  }
}

// Lùi / tiến 1 kỳ theo chế độ xem
export function stepAnchor(view: View, a: Date, k: number) {
  if (view === 'week') {
    const n = new Date(a)
    n.setDate(n.getDate() + 7 * k)
    return n
  }
  // Về ngày 1 trước khi cộng tháng (tránh 31/01 + 1 tháng nhảy sang tháng 3)
  return new Date(a.getFullYear(), a.getMonth() + (view === 'month' ? 1 : 3) * k, 1)
}

// Thanh tiến độ thời gian
export function timeProgress(t: ApiTask, today: Date) {
  const start = parseDate(t.start_date)
  const total = Math.max(1, t.total_days)
  const used = t.completed_at
    ? diffDays(new Date(t.completed_at), start) + 1
    : Math.min(diffDays(today, start) + 1, total)
  const pct = Math.max(0, Math.min(100, Math.round((used / total) * 100)))
  return { total, used: Math.max(used, 0), pct }
}

// Xuất CSV (Excel mở được, có BOM để hiện đúng tiếng Việt)
export function exportCsv(list: ApiTask[]) {
  const rows: (string | number)[][] = [
    ['STT', 'Công việc', 'Người phụ trách', 'Loại', 'Ngày giao task', 'Ngày kết thúc', 'Trạng thái', 'Ngày hoàn thành', 'Lịch sử gia hạn', 'Tệp'],
  ]
  list.forEach((t, i) => {
    rows.push([
      i + 1,
      t.title,
      t.assignee_name,
      periodLabel(t.period_type),
      fmtIso(t.start_date),
      fmtIso(t.due_date),
      STATUS_LABEL[t.status],
      t.completed_at ? fmt(new Date(t.completed_at)) : '',
      t.extensions.map((ext, j) => `Gia hạn lần ${j + 1} (${fmtIso(ext.new_due_date)}): ${ext.reason}`).join('\n'),
      t.file_name || '',
    ])
  })
  const csv = '\ufeff' + rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'tien-do-cong-viec.csv'
  a.click()
  URL.revokeObjectURL(url)
}
