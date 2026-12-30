import { useEffect, useState } from "react";
import Modal from "../../components/modals/Modal";
import { taskApi } from "../../api/tasks";
import { ApiError } from "../../libs/ajax";
import { fmtSize, type ApiTask, type TaskFile } from "./taskUtils";

type Props = {
  task: ApiTask;
  onClose: () => void;
};

// Tệp lúc giao việc / tệp kết quả người làm nộp khi hoàn thành
const GROUPS: [TaskFile["kind"], string][] = [
  ["ASSIGN", "Tệp giao việc"],
  ["RESULT", "Tệp kết quả (người làm nộp)"],
];

const errorText = (err: unknown, fallback: string) =>
  err instanceof ApiError ? err.message : fallback;

// Pop-up danh sách tệp đính kèm của 1 việc, bấm để tải về (giữ tên gốc)
export default function FilesModal({ task, onClose }: Props) {
  const [files, setFiles] = useState<TaskFile[] | null>(null);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    taskApi
      .get(task.id)
      .then((detail) => !cancelled && setFiles(detail.files ?? []))
      .catch(
        (err) =>
          !cancelled &&
          setError(errorText(err, "Không tải được danh sách tệp")),
      );
    return () => {
      cancelled = true;
    };
  }, [task.id]);

  const save = async (file: TaskFile) => {
    setDownloading(file.id);
    setError("");
    try {
      await taskApi.downloadFile(task.id, file.id, file.display_name);
    } catch (err) {
      setError(errorText(err, "Không tải được tệp"));
    } finally {
      setDownloading(null);
    }
  };

  return (
    <Modal title="Tệp đính kèm" description={task.title} onClose={onClose}>
      <div className="space-y-3 overflow-y-auto px-4 py-4 md:px-6 md:py-5">
        {!files && !error && <p className="text-sm text-muted">Đang tải…</p>}
        {files?.length === 0 && (
          <p className="text-sm text-muted">
            Công việc này không có tệp đính kèm.
          </p>
        )}
        {files &&
          GROUPS.map(([kind, label]) => {
            const group = files.filter((f) => (f.kind ?? "ASSIGN") === kind);
            if (!group.length) return null;
            return (
              <section key={kind}>
                <h3 className="mb-1.5 text-sm font-semibold text-ink">
                  {label} ({group.length})
                </h3>
                <ul className="divide-y divide-line border border-line">
                  {group.map((f) => (
                    <li
                      key={f.id}
                      className="flex items-center gap-3 px-3 py-2.5 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <div
                          className="truncate font-semibold"
                          title={f.display_name}
                        >
                          {kind === "RESULT" ? "📤" : "📎"} {f.display_name}
                        </div>
                        <div className="text-xs text-muted">
                          {fmtSize(f.size_bytes)} · {f.uploaded_by_name}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => save(f)}
                        disabled={downloading !== null}
                        className="shrink-0 border border-line px-3 py-1.5 text-xs font-semibold text-brand-2 hover:bg-brand-soft disabled:opacity-60"
                      >
                        {downloading === f.id ? "Đang tải…" : "⬇ Tải về"}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        {task.completion_note && (
          <section>
            <h3 className="mb-1.5 text-sm font-semibold text-ink">
              Ghi chú khi hoàn thành
            </h3>
            <p className="whitespace-pre-line bg-info-soft px-3.5 py-2.5 text-sm text-[#1e3a8a]">
              {task.completion_note}
            </p>
          </section>
        )}
        {error && (
          <p
            role="alert"
            className="bg-danger-soft px-4 py-3 text-sm text-danger"
          >
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
