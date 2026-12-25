import { useState, type FormEvent } from "react";
import { EXTENSION_REASON_TYPE_OPTIONS } from "@share/fields_task";
import { DateTime, TextArea } from "../../components/fields";
import FormModal from "../../components/modals/FormModal";
import { taskApi } from "../../api/tasks";
import { ApiError } from "../../libs/ajax";
import {
  addDays,
  diffDays,
  fmtIso,
  parseDate,
  type ApiTask,
} from "./taskUtils";

type Props = {
  task: ApiTask;
  onSaved: (task: ApiTask) => void;
  onClose: () => void;
};

// Pop-up gia hạn (ADMIN, OPERATOR): chọn hạn mới (sau hạn hiện tại) + lý do
export default function ExtendModal({ task, onSaved, onClose }: Props) {
  const minDate = addDays(task.due_date, 1);
  const [newDue, setNewDue] = useState(minDate);
  const [reason, setReason] = useState("");
  const [reasonType, setReasonType] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const extra = newDue
    ? diffDays(parseDate(newDue), parseDate(task.due_date))
    : 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!newDue) errs.new_due_date = "Vui lòng chọn hạn mới";
    else if (newDue < minDate)
      errs.new_due_date = `Hạn mới phải sau ${fmtIso(task.due_date)}`;
    if (!reason.trim()) errs.reason = "Vui lòng nhập lý do gia hạn";
    if (!reasonType)
      errs.reason_type = "Vui lòng chọn lý do gia hạn hợp lý hay bất hợp lý";
    setErrors(errs);
    setFormError("");
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    try {
      onSaved(
        await taskApi.extend(task.id, {
          new_due_date: newDue,
          reason: reason.trim(),
          reason_type: reasonType,
        }),
      );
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
      title="Gia hạn công việc"
      description={task.title}
      submitLabel="Gia hạn"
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
          <div className="text-xs text-muted">Hạn hiện tại</div>
          <div className="font-semibold tabular-nums">
            {fmtIso(task.due_date)}
            {task.extension_count > 0 && (
              <span className="ml-1.5 text-xs font-normal text-warn">
                (đã gia hạn {task.extension_count} lần)
              </span>
            )}
          </div>
        </div>
      </div>

      <DateTime
        name="new_due_date"
        label="Hạn mới"
        required
        autoFocus
        min={minDate}
        value={newDue}
        onChange={setNewDue}
        error={errors.new_due_date}
        hint={extra > 0 ? `Thêm ${extra} ngày so với hạn hiện tại` : undefined}
      />

      <TextArea
        name="reason"
        label="Lý do gia hạn"
        required
        rows={3}
        placeholder="VD: Chờ xác nhận từ khách hàng"
        value={reason}
        onChange={setReason}
        error={errors.reason}
      />

      {/* Đánh giá lý do: 2 ô tick, chọn 1 (hợp lý: xanh, bất hợp lý: đỏ) */}
      <fieldset aria-invalid={Boolean(errors.reason_type)}>
        <legend className="mb-1.5 text-sm font-semibold text-ink">
          Đánh giá lý do<span className="ml-0.5 text-danger">*</span>
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {EXTENSION_REASON_TYPE_OPTIONS.map((o) => {
            const checked = reasonType === o.value;
            const good = o.value === "REASONABLE";
            const tone = good
              ? "border-brand-2 bg-brand-soft text-brand-2"
              : "border-danger bg-danger-soft text-danger";
            const box = good
              ? "border-brand-2 bg-brand-2"
              : "border-danger bg-danger";
            return (
              <label
                key={o.value}
                className={`flex cursor-pointer items-center gap-2.5 border px-3.5 py-3 text-sm font-semibold transition ${
                  checked ? tone : "border-line bg-white text-ink hover:bg-app"
                }`}
              >
                <input
                  type="radio"
                  name="reason_type"
                  value={o.value}
                  checked={checked}
                  disabled={submitting}
                  onChange={() => {
                    setReasonType(o.value);
                    setErrors((prev) => ({ ...prev, reason_type: "" }));
                  }}
                  className="peer sr-only"
                />
                <span
                  aria-hidden
                  className={`grid size-5 shrink-0 place-items-center border-2 text-sm leading-none text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand-2/40 ${
                    checked ? box : "border-[#c5cec9] bg-white"
                  }`}
                >
                  {checked && "✓"}
                </span>
                {o.label}
              </label>
            );
          })}
        </div>
        {errors.reason_type ? (
          <p className="mt-1 text-sm text-danger">{errors.reason_type}</p>
        ) : (
          <p className="mt-1 text-xs text-muted">
            Chỉ người có quyền gia hạn thấy đánh giá này, dùng để đánh giá nhân
            viên sau này.
          </p>
        )}
      </fieldset>
    </FormModal>
  );
}
