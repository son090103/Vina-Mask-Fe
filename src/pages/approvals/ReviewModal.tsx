import { useState, type FormEvent } from "react";
import { TextArea } from "../../components/fields";
import FormModal from "../../components/modals/FormModal";
import { taskApi } from "../../api/tasks";
import { ApiError } from "../../libs/ajax";
import { fmtIso, type ApiTask } from "../tasks/taskUtils";

type Props = {
  task: ApiTask;
  decision: "APPROVED" | "REJECTED";
  onDone: (task: ApiTask) => void;
  onStale: (id: number, message: string) => void; // 409: việc không còn chờ duyệt
  onClose: () => void;
};

// Pop-up duyệt / trả lại 1 việc. Trả lại thì bắt buộc ghi lý do (người làm sẽ thấy)
export default function ReviewModal({
  task,
  decision,
  onDone,
  onStale,
  onClose,
}: Props) {
  const approve = decision === "APPROVED";
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!approve && !note.trim()) {
      setError("Vui lòng ghi lý do trả lại");
      return;
    }
    setError("");
    setFormError("");
    setSubmitting(true);
    try {
      onDone(await taskApi.review(task.id, decision, note.trim() || undefined));
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        onStale(
          task.id,
          `"${task.title}": ${err.message}. Danh sách đã được tải lại.`,
        );
        return;
      }
      if (err instanceof ApiError) {
        setError(err.errors.note ?? "");
        setFormError(err.errors.note ? "" : err.message);
      } else setFormError("Có lỗi xảy ra, vui lòng thử lại");
      setSubmitting(false);
    }
  };

  return (
    <FormModal
      title={approve ? "Duyệt công việc" : "Trả lại công việc"}
      description={task.title}
      submitLabel={approve ? "Duyệt" : "Trả lại"}
      submitting={submitting}
      formError={formError}
      onSubmit={submit}
      onClose={onClose}
    >
      <div className="grid grid-cols-2 gap-3 bg-app px-4 py-3 text-sm">
        <div>
          <div className="text-xs text-muted">Người phụ trách</div>
          <div className="font-semibold">{task.assignee_name}</div>
        </div>
        <div>
          <div className="text-xs text-muted">Thời hạn</div>
          <div className="font-semibold tabular-nums">
            {fmtIso(task.start_date)} → {fmtIso(task.due_date)}
          </div>
        </div>
      </div>

      <p
        className={`px-3.5 py-2.5 text-sm ${
          approve ? "bg-brand-soft text-brand-2" : "bg-amber-50 text-amber-800"
        }`}
      >
        {approve
          ? "Duyệt xong công việc sẽ được khóa, không sửa hay đổi trạng thái được nữa."
          : "Trả lại thì công việc được mở lại để người phụ trách làm tiếp, hoàn thành lại sẽ chờ duyệt lần nữa."}
      </p>

      {/* Người làm gửi kèm khi hoàn thành */}
      {task.completion_note && (
        <div>
          <div className="mb-1 text-xs text-muted">Ghi chú của người làm</div>
          <p className="whitespace-pre-line bg-info-soft px-3.5 py-2.5 text-sm text-[#1e3a8a]">
            {task.completion_note}
          </p>
        </div>
      )}
      {(task.result_file_count ?? 0) > 0 && (
        <p className="text-xs text-muted">
          📤 Có {task.result_file_count} tệp kết quả, xem ở nút "tệp kết quả"
          trên danh sách.
        </p>
      )}

      <TextArea
        name="note"
        label={approve ? "Nhận xét" : "Lý do trả lại"}
        required={!approve}
        autoFocus
        rows={3}
        placeholder={
          approve
            ? "Không bắt buộc"
            : "VD: Thiếu số liệu tháng 11, bổ sung giúp"
        }
        value={note}
        onChange={setNote}
        error={error}
      />
    </FormModal>
  );
}
