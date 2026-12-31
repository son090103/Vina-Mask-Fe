import { nextSelfStatus } from "@share/fields_task";
import {
  fmt,
  fmtIso,
  periodLabel,
  STATUS_CLASS,
  STATUS_LABEL,
  timeProgress,
  type ApiTask,
  type TaskStatus,
} from "./taskUtils";

type Props = {
  task: ApiTask;
  stt: number;
  today: Date;
  mine: boolean; // việc của người đang đăng nhập -> được đổi trạng thái
  canExtend: boolean; // ADMIN, OPERATOR -> được gia hạn
  busy: boolean;
  onStatusChange: (task: ApiTask, status: TaskStatus) => void;
  onExtend: (task: ApiTask) => void;
  onOpenFiles: (task: ApiTask) => void;
  hideCompleted?: boolean; // ẩn cột "Ngày hoàn thành"
  onEditSubmission?: (task: ApiTask) => void; // sửa bài nộp khi đang đợi duyệt
  onEdit?: (task: ApiTask) => void; // sửa việc (người có quyền sửa)
  onDelete?: (task: ApiTask) => void; // xóa việc (Quản trị)
};

const badge =
  "inline-block min-w-[125px] border border-line px-2 py-1.5 text-xs font-semibold";

export default function TaskRow({
  task: t,
  stt,
  today,
  mine,
  canExtend,
  busy,
  onStatusChange,
  onExtend,
  onOpenFiles,
  onEditSubmission,
  onEdit,
  onDelete,
  hideCompleted = false,
}: Props) {
  const s = t.status;
  const done = s === "DONE";
  const approved = t.approval_status === "APPROVED";
  // Bước tiếp theo người phụ trách được chọn: Bắt đầu làm / Hoàn thành (null: khóa)
  const next = mine ? (nextSelfStatus(t) as TaskStatus | null) : null;
  // Hiện tại: chưa bắt đầu thì ghi "Chưa bắt đầu" (kể cả việc đã gia hạn mà chưa bắt đầu)
  const currentLabel = next === "DOING" ? STATUS_LABEL.TODO : STATUS_LABEL[s];
  const { total, used, pct } = timeProgress(t, today);
  const barColor = done
    ? "bg-brand-2"
    : s === "LATE"
      ? "bg-danger"
      : pct >= 80
        ? "bg-[#e0a33a]"
        : "bg-[#6c8cf0]";
  const td = "border-b border-line p-2.5 align-middle";

  return (
    <tr className={`hover:bg-[#fafcfb] ${mine ? "bg-brand-soft/20" : ""}`}>
      <td className={`${td} m-hide text-center`}>{stt}</td>

      <td className={`${td} m-full`}>
        <div className="flex flex-col items-start gap-1">
          <span
            className={`font-semibold leading-snug ${done ? "text-muted line-through" : ""}`}
          >
            {t.title}
          </span>

          {t.file_name && (
            <button
              type="button"
              onClick={() => onOpenFiles(t)}
              title="Xem / tải tệp đính kèm"
              className="break-all text-left text-xs text-brand-2 hover:underline"
            >
              📎 {t.file_name}
              {(t.file_count ?? 1) > 1 && (
                <span className="ml-1 font-semibold">
                  +{(t.file_count ?? 1) - 1} tệp
                </span>
              )}
            </button>
          )}

          {/* Người làm nộp khi hoàn thành: tệp kết quả + ghi chú (người duyệt xem) */}
          {(t.result_file_count ?? 0) > 0 && (
            <button
              type="button"
              onClick={() => onOpenFiles(t)}
              title="Xem / tải tệp kết quả"
              className="text-left text-xs font-semibold text-info hover:underline"
            >
              📤 {t.result_file_count} tệp kết quả
            </button>
          )}
          {t.completion_note && (
            <div className="max-w-[420px] whitespace-pre-line bg-info-soft px-2 py-1 text-xs leading-snug text-[#1e3a8a]">
              📝 {t.completion_note}
            </div>
          )}

          {t.extensions.map((ext, i) => (
            <div key={i} className="pl-1 text-xs leading-normal text-warn">
              ↳ Gia hạn lần {i + 1} ({fmtIso(ext.new_due_date)}): {ext.reason}
              {/* Đánh giá lý do: chỉ người có quyền gia hạn (ADMIN, OPERATOR) thấy */}
              {canExtend && ext.reason_type && (
                <span
                  className={`ml-1.5 px-1.5 py-px text-xs font-semibold ${
                    ext.reason_type === "REASONABLE"
                      ? "bg-green-50 text-brand-2"
                      : "bg-red-50 text-danger"
                  }`}
                >
                  {ext.reason_type === "REASONABLE" ? "Hợp lý" : "Bất hợp lý"}
                </span>
              )}
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-2">
            <span className="bg-brand-soft px-1.5 py-px text-xs font-semibold text-brand-2">
              {periodLabel(t.period_type)}
            </span>
            {/* Việc đã duyệt là kết quả đã chốt: không sửa, không xóa (api cũng chặn) */}
            {!approved && onEdit && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onEdit(t)}
                title="Sửa tên công việc, người phụ trách"
                className="px-1 text-xs font-semibold text-brand-2 hover:underline disabled:opacity-50"
              >
                ✎ Sửa
              </button>
            )}
            {!approved && onDelete && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onDelete(t)}
                title="Xóa (ẩn) công việc này"
                className="px-1 text-xs font-semibold text-danger hover:underline disabled:opacity-50"
              >
                🗑 Xóa
              </button>
            )}
          </div>
        </div>
      </td>

      <td
        data-label="Ngày giao task"
        className={`${td} whitespace-nowrap tabular-nums`}
      >
        {fmtIso(t.start_date)}
      </td>

      <td
        data-label="Ngày kết thúc"
        className={`${td} whitespace-nowrap tabular-nums`}
      >
        {t.extension_count > 0 && (
          <span className="block text-xs text-muted line-through">
            {fmtIso(t.original_due_date)}
          </span>
        )}
        {fmtIso(t.due_date)}
        {!done && (
          <span
            title={
              canExtend ? undefined : "Chỉ ADMIN hoặc OPERATOR được gia hạn"
            }
            className={`mt-1 block ${canExtend ? "" : "cursor-not-allowed"}`}
          >
            <button
              type="button"
              disabled={!canExtend || busy}
              onClick={() => onExtend(t)}
              className="border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 hover:bg-amber-100 disabled:pointer-events-none disabled:opacity-45 disabled:grayscale"
            >
              ⏱ Gia hạn
            </button>
          </span>
        )}
      </td>

      <td data-label="Thời gian" className={td}>
        <div className="relative h-2 w-[120px] overflow-hidden bg-[#e8ece9]">
          <i
            className={`absolute inset-y-0 left-0 ${barColor}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-0.5 text-xs text-muted">
          {t.completed_at ? "Làm" : "Đã qua"} {used}/{total} ngày
        </div>
      </td>

      <td data-label="Trạng thái" className={td}>
        {next ? (
          // Chỉ 1 lựa chọn: bước tiếp theo (chưa bắt đầu -> Bắt đầu làm, đang làm -> Hoàn thành)
          <select
            value=""
            disabled={busy}
            onChange={(e) =>
              e.target.value && onStatusChange(t, e.target.value as TaskStatus)
            }
            aria-label="Cập nhật trạng thái công việc của bạn"
            title={next === "DOING" ? "Bắt đầu làm" : "Hoàn thành công việc"}
            className={`w-full max-w-[150px] border border-line px-2 py-1.5 text-xs font-semibold outline-none focus:border-brand-2 disabled:opacity-60 ${
              STATUS_CLASS[next === "DOING" ? "TODO" : s]
            }`}
          >
            <option value="" disabled hidden>
              {currentLabel}
            </option>
            <option value={next}>
              {next === "DOING" ? "▶ Bắt đầu" : "✓ Hoàn thành"}
            </option>
          </select>
        ) : (
          <span
            title={
              approved
                ? "Công việc đã được duyệt"
                : mine && s === "LATE"
                  ? "Công việc đã quá hạn, chờ ADMIN hoặc OPERATOR gia hạn để làm tiếp"
                  : mine && done
                    ? "Công việc đã hoàn thành"
                    : "Chỉ người phụ trách mới đổi được trạng thái"
            }
            className={`${badge} ${STATUS_CLASS[s]} ${mine ? "cursor-not-allowed" : ""}`}
          >
            {mine && s === "LATE" ? "🔒 " : ""}
            {STATUS_LABEL[s]}
          </span>
        )}
        {mine && s === "LATE" && (
          <div className="mt-1 max-w-[200px] text-xs leading-snug text-danger">
            Chờ gia hạn để làm tiếp
          </div>
        )}
        {t.approval_status === "PENDING" && (
          <div className="mt-1 text-xs text-muted">Chờ duyệt</div>
        )}
        {/* Chưa được duyệt: người làm vẫn sửa được ghi chú / tệp đã nộp */}
        {mine && t.approval_status === "PENDING" && onEditSubmission && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onEditSubmission(t)}
            className="mt-1 border border-line bg-white px-2 py-0.5 text-xs font-semibold text-brand-2 hover:bg-brand-soft disabled:opacity-50"
          >
            Sửa
          </button>
        )}
        {approved && (
          <div className="mt-1 text-xs text-brand-2">
            {/* Việc của Quản trị tự xác nhận khi hoàn thành, không qua duyệt */}
            {t.reviewed_by === t.assignee_id ? "✓ Đã xác nhận" : "✓ Đã duyệt"}
          </div>
        )}
        {t.approval_status === "REJECTED" && (
          <div
            className="mt-1 max-w-[200px] text-xs leading-snug text-amber-700"
            title={t.review_note ?? undefined}
          >
            ↩ Bị trả lại{t.review_note ? `: ${t.review_note}` : ""}
          </div>
        )}
      </td>

      {!hideCompleted && (
        <td
          data-label="Hoàn thành lúc"
          className={`${td} whitespace-nowrap tabular-nums ${t.completed_at ? "" : "m-hide"}`}
        >
          {t.completed_at ? (
            `${new Date(t.completed_at).toTimeString().slice(0, 5)} ${fmt(new Date(t.completed_at))}`
          ) : (
            <span className="text-[#b5bdb8]">—</span>
          )}
        </td>
      )}
    </tr>
  );
}
