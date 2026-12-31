import { useEffect, useState, type FormEvent } from "react";
import { TASK_PERIOD, TASK_PERIOD_OPTIONS } from "@share/fields_task";
import { DateTime, Input, Select, TextArea } from "../../components/fields";
import FormModal from "../../components/modals/FormModal";
import { taskApi, type Assignee, type TaskUpdate } from "../../api/tasks";
import { ApiError } from "../../libs/ajax";
import FilePicker from "./FilePicker";
import { checkFiles } from "./fileRules";
import { diffDays, fmtIso, parseDate, toIso, type ApiTask } from "./taskUtils";

type Props = {
  today: Date;
  task?: ApiTask; // có = sửa việc này (PUT), không có = giao việc mới (POST)
  onSaved: (task: ApiTask) => void;
  onClose: () => void;
};

const periodOptions = TASK_PERIOD_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

// Pop-up giao việc (POST /api/tasks) / sửa việc (PUT /api/tasks/:id)
export default function TaskModal({ today, task, onSaved, onClose }: Props) {
  const editing = !!task;
  const [assignees, setAssignees] = useState<Assignee[]>([]);
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [assigneeId, setAssigneeId] = useState(
    task ? String(task.assignee_id) : "",
  );
  const [period, setPeriod] = useState<string>(
    task?.period_type ?? TASK_PERIOD.DAY,
  );
  const [start, setStart] = useState(() => task?.start_date ?? toIso(today));
  const [due, setDue] = useState(task?.original_due_date ?? "");
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    taskApi
      .assignees()
      .then(setAssignees)
      .catch((error) => {
        // Sửa việc: không tải được danh sách thì vẫn sửa được các ô khác (giữ người phụ trách cũ)
        if (!editing)
          setFormError(
            error instanceof ApiError
              ? error.message
              : "Không tải được danh sách người nhận",
          );
      });
  }, [editing]);

  // Người phụ trách hiện tại luôn có trong danh sách (kể cả khi không còn được giao việc mới)
  const people =
    task && !assignees.some((a) => a.id === task.assignee_id)
      ? [
          { id: task.assignee_id, full_name: task.assignee_name, email: "" },
          ...assignees,
        ]
      : assignees;

  // Sửa: tính tới hạn hiện tại (đã gồm gia hạn)
  const end = task?.due_date ?? due;
  const days =
    start && end ? diffDays(parseDate(end), parseDate(start)) + 1 : 0;

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!title.trim()) errs.title = "Vui lòng nhập tên công việc";
    if (!assigneeId) errs.assignee_id = "Vui lòng chọn người phụ trách";
    if (!start) errs.start_date = "Vui lòng chọn ngày giao task";
    if (!task) {
      if (!due) errs.original_due_date = "Vui lòng chọn hạn hoàn thành";
      else if (start && days < 1)
        errs.original_due_date = "Hạn hoàn thành phải từ ngày giao task trở đi";
      const fileError = checkFiles(files);
      if (fileError) errs.files = fileError;
    }
    return errs;
  };

  // Sửa: chỉ sửa được tên + người phụ trách (api cũng chặn ô khác), chỉ gửi ô đã đổi
  const changes = (t: ApiTask) => {
    const body: TaskUpdate = {};
    if (title.trim() !== t.title) body.title = title.trim();
    if (Number(assigneeId) !== t.assignee_id)
      body.assignee_id = Number(assigneeId);
    return body;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs = validate();
    setErrors(errs);
    setFormError("");
    if (Object.keys(errs).length) return;

    const body = task ? changes(task) : null;
    if (task && body && !Object.keys(body).length) return onClose();

    setSubmitting(true);
    try {
      const saved =
        task && body
          ? await taskApi.update(task.id, body)
          : await taskApi.create(
              {
                title: title.trim(),
                description: description.trim() || undefined,
                assignee_id: Number(assigneeId),
                period_type: period,
                start_date: start,
                original_due_date: due,
              },
              files,
            );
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
      title={editing ? "Sửa công việc" : "Giao việc mới"}
      description={
        editing
          ? "Chỉ sửa được tên công việc và người phụ trách · đổi hạn dùng nút Gia hạn"
          : "Điền thông tin công việc và người phụ trách"
      }
      size="lg"
      submitLabel={editing ? "Lưu thay đổi" : "Giao việc"}
      submitting={submitting}
      formError={formError}
      onSubmit={submit}
      onClose={onClose}
    >
      <Input
        name="title"
        label="Tên công việc"
        required
        autoFocus
        placeholder="VD: Chốt công nợ nhà cung cấp tháng 12"
        value={title}
        onChange={setTitle}
        error={errors.title}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          name="assignee_id"
          label="Người phụ trách"
          required
          placeholder="— Chọn người —"
          options={people.map((a) => ({
            value: String(a.id),
            label: a.email ? `${a.full_name} (${a.email})` : a.full_name,
          }))}
          value={assigneeId}
          onChange={setAssigneeId}
          error={errors.assignee_id}
        />
        <Select
          name="period_type"
          label="Loại công việc"
          options={periodOptions}
          disabled={editing}
          value={period}
          onChange={setPeriod}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <DateTime
          name="start_date"
          label="Ngày giao task"
          required={!editing}
          disabled={editing}
          value={start}
          onChange={setStart}
          error={errors.start_date}
        />
        <DateTime
          name="original_due_date"
          label={editing ? "Hạn hiện tại" : "Hạn hoàn thành"}
          required={!editing}
          disabled={editing}
          hint={
            task && task.extension_count > 0
              ? `Hạn ban đầu ${fmtIso(task.original_due_date)}, đã gia hạn ${task.extension_count} lần`
              : undefined
          }
          min={start}
          value={task?.due_date ?? due}
          onChange={setDue}
          error={errors.original_due_date}
        />
      </div>

      {task && assigneeId && Number(assigneeId) !== task.assignee_id && (
        <p className="bg-warn-soft px-3.5 py-2.5 text-sm text-warn">
          Chuyển cho người khác: việc về lại <b>Chưa bắt đầu</b>
          {task.completed_at ? ", bài đang đợi duyệt bị hủy" : ""}. Cả hai người
          đều nhận thông báo.
        </p>
      )}

      {days > 0 && (
        <p className="bg-brand-soft px-3.5 py-2.5 text-sm text-brand-2">
          Thời gian thực hiện: <b>{days} ngày</b>
        </p>
      )}

      <TextArea
        name="description"
        label="Mô tả"
        rows={3}
        placeholder={editing ? "" : "Không bắt buộc"}
        disabled={editing}
        value={description}
        onChange={setDescription}
        error={errors.description}
      />

      {!editing && (
        <FilePicker
          files={files}
          onChange={setFiles}
          error={errors.files}
          onError={(message) =>
            setErrors((prev) => ({ ...prev, files: message }))
          }
          disabled={submitting}
        />
      )}
    </FormModal>
  );
}
