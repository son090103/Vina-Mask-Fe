import { useEffect, useState, type FormEvent } from "react";
import { TASK_PERIOD, TASK_PERIOD_OPTIONS } from "@share/fields_task";
import { DateTime, Input, Select, TextArea } from "../../components/fields";
import FormModal from "../../components/modals/FormModal";
import { taskApi, type Assignee } from "../../api/tasks";
import { ApiError } from "../../libs/ajax";
import FilePicker from "./FilePicker";
import { checkFiles } from "./fileRules";
import { diffDays, parseDate, toIso, type ApiTask } from "./taskUtils";

type Props = {
  today: Date;
  onSaved: (task: ApiTask) => void;
  onClose: () => void;
};

const periodOptions = TASK_PERIOD_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

// Pop-up giao việc: gửi lên api POST /api/tasks
export default function TaskModal({ today, onSaved, onClose }: Props) {
  const [assignees, setAssignees] = useState<Assignee[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [period, setPeriod] = useState<string>(TASK_PERIOD.DAY);
  const [start, setStart] = useState(() => toIso(today));
  const [due, setDue] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    taskApi
      .assignees()
      .then(setAssignees)
      .catch((error) =>
        setFormError(
          error instanceof ApiError
            ? error.message
            : "Không tải được danh sách người nhận",
        ),
      );
  }, []);

  const days =
    start && due ? diffDays(parseDate(due), parseDate(start)) + 1 : 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!title.trim()) errs.title = "Vui lòng nhập tên công việc";
    if (!assigneeId) errs.assignee_id = "Vui lòng chọn người phụ trách";
    if (!start) errs.start_date = "Vui lòng chọn ngày giao task";
    if (!due) errs.original_due_date = "Vui lòng chọn hạn hoàn thành";
    else if (start && days < 1)
      errs.original_due_date = "Hạn hoàn thành phải từ ngày giao task trở đi";
    const fileError = checkFiles(files);
    if (fileError) errs.files = fileError;
    setErrors(errs);
    setFormError("");
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    try {
      const task = await taskApi.create(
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
      onSaved(task);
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
      title="Giao việc mới"
      description="Điền thông tin công việc và người phụ trách"
      size="lg"
      submitLabel="Giao việc"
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
          options={assignees.map((a) => ({
            value: String(a.id),
            label: `${a.full_name} (${a.email})`,
          }))}
          value={assigneeId}
          onChange={setAssigneeId}
          error={errors.assignee_id}
        />
        <Select
          name="period_type"
          label="Loại công việc"
          options={periodOptions}
          value={period}
          onChange={setPeriod}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <DateTime
          name="start_date"
          label="Ngày giao task"
          required
          value={start}
          onChange={setStart}
          error={errors.start_date}
        />
        <DateTime
          name="original_due_date"
          label="Hạn hoàn thành"
          required
          min={start}
          value={due}
          onChange={setDue}
          error={errors.original_due_date}
        />
      </div>

      {days > 0 && (
        <p className="bg-brand-soft px-3.5 py-2.5 text-sm text-brand-2">
          Thời gian thực hiện: <b>{days} ngày</b>
        </p>
      )}

      <TextArea
        name="description"
        label="Mô tả"
        rows={3}
        placeholder="Không bắt buộc"
        value={description}
        onChange={setDescription}
        error={errors.description}
      />

      <FilePicker
        files={files}
        onChange={setFiles}
        error={errors.files}
        onError={(message) =>
          setErrors((prev) => ({ ...prev, files: message }))
        }
        disabled={submitting}
      />
    </FormModal>
  );
}
