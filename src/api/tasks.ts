import { API } from "../config/api";
import { api, download } from "../libs/ajax";
import type { ApiTask, TaskStage, TaskStatus } from "../pages/tasks/taskUtils";

export type TaskSummary = Record<TaskStatus | "ALL", number>;
export type StageSummary = Record<TaskStage, number>;
export type AssigneeStat = {
  assignee_id: number;
  assignee_name: string;
  total: number; // tổng việc (không tính lọc trạng thái)
  done: number;
  matched: number; // số việc khớp lọc trạng thái
};
export type TaskListResult = {
  rows: ApiTask[];
  summary: TaskSummary;
  stage_summary: StageSummary;
  by_assignee: AssigneeStat[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};
export type TaskQuery = {
  from?: string;
  to?: string;
  keyword?: string;
  assignee_id?: string;
  status?: string; // 1 hoặc nhiều, cách nhau dấu phẩy: "TODO,DOING"
  approval_status?: string; // NONE | PENDING | APPROVED | REJECTED
  stage?: string; // 1 hoặc nhiều giai đoạn: "TODO,DOING,PENDING" | "APPROVED"
  mine?: "true"; // chỉ việc của mình
  exclude_me?: "true"; // việc của người khác
  sort?: string; // vd "completed_at:asc"
};
export type Assignee = { id: number; full_name: string; email: string };
export type NewTask = {
  title: string;
  description?: string;
  assignee_id: number;
  period_type: string;
  start_date: string;
  original_due_date: string;
};

// Sửa việc: chỉ tên + người phụ trách (api chặn ô khác)
export type TaskUpdate = Partial<Pick<NewTask, "title" | "assignee_id">>;

const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});

const toQs = (query: TaskQuery, page: number, limit: number) => {
  const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
  for (const [k, v] of Object.entries(query)) if (v) qs.set(k, v);
  return qs.toString();
};

export const taskApi = {
  // 1 trang (ui gọi lần lượt khi cuộn xuống)
  list: (query: TaskQuery, page: number, limit: number) =>
    api<TaskListResult>(`${API.TASKS.LIST}?${toQs(query, page, limit)}`),
  // Toàn bộ kết quả theo bộ lọc (dùng khi xuất Excel), mỗi lần 100 dòng
  async listAll(query: TaskQuery) {
    const rows: ApiTask[] = [];
    for (let page = 1; ; page++) {
      const data = await taskApi.list(query, page, 100);
      rows.push(...data.rows);
      if (page >= data.pagination.totalPages) return rows;
    }
  },
  // Có tệp đính kèm thì gửi multipart/form-data (trường "files", nhiều tệp)
  create: (body: NewTask, files: File[] = []) => {
    if (!files.length) return api<ApiTask>(API.TASKS.LIST, json("POST", body));
    const form = new FormData();
    for (const [k, v] of Object.entries(body))
      if (v !== undefined) form.append(k, String(v));
    for (const file of files) form.append("files", file);
    return api<ApiTask>(API.TASKS.LIST, { method: "POST", body: form });
  },
  // Sửa bài nộp khi đang đợi duyệt: ghi chú ("" = xóa), bỏ tệp kết quả cũ, thêm tệp mới
  editSubmission: (
    id: number,
    body: { note: string; removeFileIds: number[]; files: File[] },
  ) => {
    const form = new FormData();
    form.append("note", body.note);
    if (body.removeFileIds.length)
      form.append("remove_file_ids", body.removeFileIds.join(","));
    for (const file of body.files) form.append("files", file);
    return api<ApiTask>(API.TASKS.SUBMISSION(id), {
      method: "PATCH",
      body: form,
    });
  },
  get: (id: number) => api<ApiTask>(API.TASKS.DETAIL(id)),
  // Sửa tên / người phụ trách, chỉ gửi ô đã đổi (đổi hạn dùng gia hạn)
  update: (id: number, body: TaskUpdate) =>
    api<ApiTask>(API.TASKS.DETAIL(id), json("PUT", body)),
  // Xóa mềm: việc ẩn khỏi mọi danh sách, báo cáo; lịch sử vẫn giữ
  remove: (id: number) => api<null>(API.TASKS.DETAIL(id), { method: "DELETE" }),
  downloadFile: (taskId: number, fileId: number, name: string) =>
    download(API.TASKS.FILE(taskId, fileId), name),
  // Hoàn thành có thể kèm ghi chú + tệp kết quả (gửi multipart khi có tệp)
  updateStatus: (
    id: number,
    status: TaskStatus,
    extra: { note?: string; files?: File[] } = {},
  ) => {
    const files = extra.files ?? [];
    if (!files.length)
      return api<ApiTask>(
        API.TASKS.STATUS(id),
        json("PATCH", { status, note: extra.note }),
      );
    const form = new FormData();
    form.append("status", status);
    if (extra.note) form.append("note", extra.note);
    for (const file of files) form.append("files", file);
    return api<ApiTask>(API.TASKS.STATUS(id), { method: "PATCH", body: form });
  },
  extend: (
    id: number,
    body: { new_due_date: string; reason: string; reason_type: string },
  ) => api<ApiTask>(API.TASKS.EXTENSIONS(id), json("POST", body)),
  // Duyệt / trả lại việc đã hoàn thành (trả lại phải có lý do)
  review: (id: number, decision: "APPROVED" | "REJECTED", note?: string) =>
    api<ApiTask>(API.TASKS.APPROVAL(id), json("PATCH", { decision, note })),
  assignees: () => api<Assignee[]>(API.TASKS.ASSIGNEES),
};
