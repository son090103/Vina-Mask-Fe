import { useEffect, useState, type FormEvent } from "react";
import { ACL_ROLE } from "@share/constants";
import { COMPLETION_NOTE_MAX, TASK_FILE_RULES } from "@share/fields_task";
import { isAllowed } from "@share/rules";
import { useAuth } from "../../auth/useAuth";
import { TextArea } from "../../components/fields";
import FormModal from "../../components/modals/FormModal";
import { taskApi } from "../../api/tasks";
import { ApiError } from "../../libs/ajax";
import FilePicker from "./FilePicker";
import { checkFiles } from "./fileRules";
import { fmtIso, fmtSize, type ApiTask, type TaskFile } from "./taskUtils";

type Props = {
  task: ApiTask;
  // complete: bấm Hoàn thành (gửi duyệt) | edit: sửa bài nộp khi đang đợi duyệt
  mode?: "complete" | "edit";
  onSaved: (task: ApiTask) => void;
  onClose: () => void;
};

// Pop-up hoàn thành công việc / sửa bài nộp: ghi chú + tệp kết quả (không bắt buộc) để người duyệt xem
export default function CompleteModal({
  task,
  mode = "complete",
  onSaved,
  onClose,
}: Props) {
  const editing = mode === "edit";
  // Việc của Quản trị không cần duyệt: hoàn thành là vào thẳng lịch sử (api tự xác nhận)
  const { user } = useAuth();
  const noApproval = isAllowed(user?.acl_roles, [ACL_ROLE.ADMIN]);
  const [note, setNote] = useState(editing ? (task.completion_note ?? "") : "");
  const [files, setFiles] = useState<File[]>([]);
  // Sửa: tệp kết quả đã nộp (tải từ chi tiết) + các tệp đánh dấu bỏ
  const [submitted, setSubmitted] = useState<TaskFile[] | null>(
    editing ? null : [],
  );
  const [removeIds, setRemoveIds] = useState<Set<number>>(new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const rejected = task.approval_status === "REJECTED";

  useEffect(() => {
    if (!editing) return;
    let cancelled = false;
    taskApi
      .get(task.id)
      .then((detail) => {
        if (cancelled) return;
        setSubmitted((detail.files ?? []).filter((f) => f.kind === "RESULT"));
        setNote(detail.completion_note ?? "");
      })
      .catch((error) => {
        if (cancelled) return;
        setSubmitted([]);
        setFormError(
          error instanceof ApiError ? error.message : "Không tải được bài nộp",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [editing, task.id]);

  const toggleRemove = (id: number) =>
    setRemoveIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const kept = (submitted?.length ?? 0) - removeIds.size;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (note.trim().length > COMPLETION_NOTE_MAX)
      errs.note = `Ghi chú tối đa ${COMPLETION_NOTE_MAX} ký tự`;
    const fileError = checkFiles(files);
    if (fileError) errs.files = fileError;
    else if (kept + files.length > TASK_FILE_RULES.MAX_FILES)
      errs.files = `Bài nộp tối đa ${TASK_FILE_RULES.MAX_FILES} tệp`;
    setErrors(errs);
    setFormError("");
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    try {
      const saved = editing
        ? await taskApi.editSubmission(task.id, {
            note: note.trim(),
            removeFileIds: [...removeIds],
            files,
          })
        : await taskApi.updateStatus(task.id, "DONE", {
            note: note.trim() || undefined,
            files,
          });
      onSaved(saved);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors(error.errors);
        setFormError(Object.keys(error.errors).length ? "" : error.message);
      } else setFormError("Có lỗi xảy ra, vui lòng thử lại");
      setSubmitting(false);
    }
  };

  return (
    <FormModal
      title={editing ? "Sửa bài nộp" : "Hoàn thành công việc"}
      description={task.title}
      submitLabel={
        editing
          ? "Lưu bài nộp"
          : noApproval
            ? "✓ Hoàn thành"
            : "✓ Hoàn thành và gửi duyệt"
      }
      submitting={submitting || submitted === null}
      formError={formError}
      onSubmit={submit}
      onClose={onClose}
    >
      <div className="grid grid-cols-2 gap-3 bg-app px-4 py-3 text-sm">
        <div>
          <div className="text-xs text-muted">Thời hạn</div>
          <div className="font-semibold tabular-nums">
            {fmtIso(task.start_date)} → {fmtIso(task.due_date)}
          </div>
        </div>
        <div>
          <div className="text-xs text-muted">
            {editing
              ? "Trạng thái"
              : noApproval
                ? "Sau khi hoàn thành"
                : "Sau khi gửi"}
          </div>
          <div className="font-semibold">
            {editing
              ? "Đang đợi duyệt"
              : noApproval
                ? "Vào Lịch sử hoàn thành"
                : "Chờ người giao việc duyệt"}
          </div>
        </div>
      </div>

      {rejected && task.review_note && (
        <p className="bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800">
          ↩ Lần trước bị trả lại: <b>{task.review_note}</b>
        </p>
      )}

      <TextArea
        name="note"
        label={
          noApproval && !editing
            ? "Ghi chú khi hoàn thành"
            : "Ghi chú cho người duyệt"
        }
        autoFocus
        rows={4}
        placeholder="Không bắt buộc. VD: Đã đối chiếu đủ 3 nhà cung cấp, số liệu trong file đính kèm"
        value={note}
        onChange={setNote}
        error={errors.note}
      />

      {/* Sửa: tệp đã nộp, bấm ✕ để bỏ (bấm lại để giữ) */}
      {editing && (
        <div>
          <div className="mb-1.5 text-sm font-semibold text-ink">
            Tệp đã nộp
          </div>
          {submitted === null ? (
            <p className="text-sm text-muted">Đang tải…</p>
          ) : submitted.length === 0 ? (
            <p className="text-sm text-muted">Chưa nộp tệp nào.</p>
          ) : (
            <ul className="divide-y divide-line border border-line">
              {submitted.map((f) => {
                const removing = removeIds.has(f.id);
                return (
                  <li
                    key={f.id}
                    className="flex items-center gap-3 px-3 py-2 text-sm"
                  >
                    <span
                      className={`min-w-0 flex-1 truncate ${removing ? "text-muted line-through" : ""}`}
                      title={f.display_name}
                    >
                      📤 {f.display_name}
                    </span>
                    <span className="shrink-0 text-xs text-muted tabular-nums">
                      {fmtSize(f.size_bytes)}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleRemove(f.id)}
                      disabled={submitting}
                      className={`shrink-0 px-1.5 text-xs font-semibold ${
                        removing
                          ? "text-brand-2 hover:bg-brand-soft"
                          : "text-muted hover:bg-danger-soft hover:text-danger"
                      }`}
                      aria-label={
                        removing
                          ? `Giữ tệp ${f.display_name}`
                          : `Bỏ tệp ${f.display_name}`
                      }
                    >
                      {removing ? "↺ Giữ lại" : "✕"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <FilePicker
        label={editing ? "Thêm tệp kết quả" : "Tệp kết quả"}
        files={files}
        onChange={setFiles}
        error={errors.files}
        onError={(message) =>
          setErrors((prev) => ({ ...prev, files: message }))
        }
        disabled={submitting}
      />

      <p className="text-xs text-muted">
        {editing
          ? "Sửa được cho tới khi người giao việc duyệt hoặc trả lại. Tệp bỏ đi vẫn được lưu trong lịch sử."
          : noApproval
            ? "Ghi chú và tệp không bắt buộc. Việc của Quản trị không cần duyệt; hoàn thành xong không sửa được nữa."
            : 'Ghi chú và tệp không bắt buộc. Gửi xong công việc chuyển sang "Đợi duyệt"; trước khi được duyệt vẫn sửa được bài nộp.'}
      </p>
    </FormModal>
  );
}
