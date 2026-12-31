import { useEffect, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { TASK_STAGE_LABEL } from "@share/fields_task";
import { access_rules, isAllowed } from "@share/rules";
import Modal from "../../components/modals/Modal";
import { btnPrimary, btnSecondary } from "../../components/modals/buttons";
import { taskApi } from "../../api/tasks";
import { useAuth } from "../../auth/useAuth";
import {
  useSocketEvent,
  type TaskChangedPayload,
} from "../../hooks/useSocketEvent";
import { ApiError } from "../../libs/ajax";
import { SOCKET_EVENT } from "@share/notifications";
import {
  fmtIso,
  fmtSize,
  periodLabel,
  type ApiTask,
  type TaskStage,
} from "./taskUtils";

type Props = {
  taskId: number;
  onClose: () => void;
};

const STAGE_CLASS: Record<TaskStage, string> = {
  TODO: "bg-gray-100 text-muted",
  DOING: "bg-info-soft text-info",
  LATE: "bg-danger-soft text-danger",
  EXTENDED: "bg-warn-soft text-warn",
  PENDING: "bg-warn-soft text-warn",
  APPROVED: "bg-brand-soft text-brand-2",
};

const fmtDateTime = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "–";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[140px_minmax(0,1fr)] gap-3 py-1.5 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  );
}

// Chi tiết 1 công việc (mở từ thông báo): không phụ thuộc bộ lọc của trang đang mở.
// Có nút đi tới trang làm việc phù hợp (việc của mình / phê duyệt / công việc công ty).
export default function TaskDetailModal({ taskId, onClose }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [result, setResult] = useState<{
    key: string;
    task?: ApiTask;
    error?: string;
  }>({ key: "" });
  const [reloadTick, setReloadTick] = useState(0);
  const [downloading, setDownloading] = useState<number | null>(null);
  const [fileError, setFileError] = useState("");

  const key = `${taskId}#${reloadTick}`;
  useEffect(() => {
    let cancelled = false;
    taskApi.get(taskId).then(
      (task) => !cancelled && setResult({ key, task }),
      (err: unknown) =>
        !cancelled &&
        setResult({
          key,
          error:
            err instanceof ApiError && err.status === 404
              ? "Công việc không còn (đã bị xóa) hoặc bạn không còn quyền xem."
              : err instanceof Error
                ? err.message
                : "Không tải được công việc",
        }),
    );
    return () => {
      cancelled = true;
    };
  }, [taskId, key]);

  // Đang mở mà người khác vừa đổi đúng việc này -> tải lại
  useSocketEvent<TaskChangedPayload>(SOCKET_EVENT.TASK_CHANGED, (p) => {
    if (p.id === taskId) setReloadTick((t) => t + 1);
  });

  // Lần đầu chưa có dữ liệu thì hiện "Đang tải"; tải lại thì giữ nội dung cũ
  const task = result.task;
  const error = result.error;
  const loading = !task && !error;

  const target = !task
    ? null
    : task.assignee_id === user?.id
      ? { to: "/my-tasks", label: "Mở Công việc của tôi" }
      : task.approval_status === "PENDING" &&
          isAllowed(user?.acl_roles, access_rules.DATA_PAGES.ADD)
        ? { to: "/approvals", label: "Mở trang Phê duyệt" }
        : { to: "/", label: "Mở Công việc công ty" };

  const save = async (fileId: number, name: string) => {
    setDownloading(fileId);
    setFileError("");
    try {
      await taskApi.downloadFile(taskId, fileId, name);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : "Không tải được tệp");
    } finally {
      setDownloading(null);
    }
  };

  return (
    <Modal
      title={task?.title ?? "Chi tiết công việc"}
      description={
        task
          ? `${task.assignee_name} · ${periodLabel(task.period_type)}`
          : undefined
      }
      size="lg"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondary}>
            Đóng
          </button>
          {target && target.to !== pathname && (
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate(target.to);
              }}
              className={btnPrimary}
            >
              {target.label}
            </button>
          )}
        </>
      }
    >
      <div className="overflow-y-auto px-4 py-4 md:px-6 md:py-5">
        {loading && <p className="text-sm text-muted">Đang tải…</p>}
        {!task && error && (
          <p
            role="alert"
            className="bg-danger-soft px-4 py-3 text-sm text-danger"
          >
            {error}
          </p>
        )}
        {task && (
          <div className="space-y-5">
            <dl className="divide-y divide-line border-y border-line">
              <Row label="Giai đoạn">
                <span
                  className={`px-2 py-0.5 text-xs font-semibold ${STAGE_CLASS[task.stage]}`}
                >
                  {TASK_STAGE_LABEL[task.stage] ?? task.stage}
                </span>
              </Row>
              <Row label="Người phụ trách">{task.assignee_name}</Row>
              {task.assigned_by_name && (
                <Row label="Người giao">
                  {task.assigned_by_name}
                  {task.assigned_at && (
                    <span className="text-muted">
                      {" "}
                      · {fmtDateTime(task.assigned_at)}
                    </span>
                  )}
                </Row>
              )}
              <Row label="Ngày giao task">{fmtIso(task.start_date)}</Row>
              <Row label="Hạn hoàn thành">
                23:59 {fmtIso(task.due_date)}
                {task.due_date !== task.original_due_date && (
                  <span className="text-muted">
                    {" "}
                    (hạn ban đầu {fmtIso(task.original_due_date)})
                  </span>
                )}
              </Row>
              {task.completed_at && (
                <Row label="Hoàn thành lúc">
                  {fmtDateTime(task.completed_at)}
                </Row>
              )}
              {task.reviewed_at && (
                <Row
                  label={
                    task.approval_status !== "APPROVED"
                      ? "Trả lại"
                      : task.reviewed_by === task.assignee_id
                        ? "Tự xác nhận"
                        : "Duyệt"
                  }
                >
                  {task.reviewed_by_name} · {fmtDateTime(task.reviewed_at)}
                </Row>
              )}
            </dl>

            {task.description && (
              <section>
                <h3 className="mb-1.5 text-sm font-semibold">Mô tả</h3>
                <p className="text-sm whitespace-pre-line text-ink">
                  {task.description}
                </p>
              </section>
            )}

            {task.review_note && (
              <section>
                <h3 className="mb-1.5 text-sm font-semibold">
                  Nhận xét của người duyệt
                </h3>
                <p
                  className={`px-3.5 py-2.5 text-sm whitespace-pre-line ${
                    task.approval_status === "APPROVED"
                      ? "bg-brand-soft text-brand"
                      : "bg-danger-soft text-danger"
                  }`}
                >
                  {task.review_note}
                </p>
              </section>
            )}

            {task.completion_note && (
              <section>
                <h3 className="mb-1.5 text-sm font-semibold">
                  Ghi chú khi hoàn thành
                </h3>
                <p className="bg-info-soft px-3.5 py-2.5 text-sm whitespace-pre-line text-[#1e3a8a]">
                  {task.completion_note}
                </p>
              </section>
            )}

            {task.extensions.length > 0 && (
              <section>
                <h3 className="mb-1.5 text-sm font-semibold">
                  Lịch sử gia hạn ({task.extensions.length})
                </h3>
                <ul className="divide-y divide-line border border-line">
                  {task.extensions.map((e) => (
                    <li
                      key={`${e.old_due_date}-${e.new_due_date}`}
                      className="px-3 py-2 text-sm"
                    >
                      <span className="font-semibold">
                        {fmtIso(e.old_due_date)} → {fmtIso(e.new_due_date)}
                      </span>
                      <span className="text-muted">
                        {" "}
                        · {fmtDateTime(e.extended_at)}
                      </span>
                      <p className="text-ink">{e.reason}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {(task.files?.length ?? 0) > 0 && (
              <section>
                <h3 className="mb-1.5 text-sm font-semibold">
                  Tệp đính kèm ({task.files!.length})
                </h3>
                <ul className="divide-y divide-line border border-line">
                  {task.files!.map((f) => (
                    <li
                      key={f.id}
                      className="flex items-center gap-3 px-3 py-2 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <div
                          className="truncate font-semibold"
                          title={f.display_name}
                        >
                          {f.kind === "RESULT" ? "📤" : "📎"} {f.display_name}
                        </div>
                        <div className="text-xs text-muted">
                          {f.kind === "RESULT" ? "Kết quả" : "Giao việc"} ·{" "}
                          {fmtSize(f.size_bytes)} · {f.uploaded_by_name}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => save(f.id, f.display_name)}
                        disabled={downloading !== null}
                        className="shrink-0 border border-line px-3 py-1.5 text-xs font-semibold text-brand-2 hover:bg-brand-soft disabled:opacity-60"
                      >
                        {downloading === f.id ? "Đang tải…" : "⬇ Tải về"}
                      </button>
                    </li>
                  ))}
                </ul>
                {fileError && (
                  <p className="mt-2 text-sm text-danger">{fileError}</p>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
