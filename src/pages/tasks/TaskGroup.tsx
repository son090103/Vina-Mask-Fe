import { useEffect, useRef } from "react";
import type { AssigneeStat } from "../../api/tasks";
import TaskColGroup from "./TaskColGroup";
import TaskRow from "./TaskRow";
import type { ApiTask, TaskStatus } from "./taskUtils";

// Dữ liệu đã tải của 1 người (mỗi lần 1 trang PAGE_SIZE việc)
export type GroupData = {
  key: string; // bộ lọc lúc tải; khác bộ lọc hiện tại = đang tải lại
  rows: ApiTask[];
  page: number;
  totalPages: number;
  total: number;
  error: string;
};

type Props = {
  person: AssigneeStat;
  isMe: boolean;
  open: boolean;
  data?: GroupData;
  loading: boolean; // đang tải trang đầu
  loadingMore: boolean;
  today: Date;
  canExtend: boolean;
  busyId: number | null;
  onToggle: () => void;
  onLoadMore: () => void;
  onRetry: () => void;
  onStatusChange: (task: ApiTask, status: TaskStatus) => void;
  onExtend: (task: ApiTask) => void;
  onOpenFiles: (task: ApiTask) => void;
  onEdit?: (task: ApiTask) => void;
  onDelete?: (task: ApiTask) => void;
};

const cell = "px-2.5 py-3 text-center text-sm text-muted";

// Một người phụ trách: bấm tiêu đề để mở. Mở ra là 1 khung cuộn riêng (cao tối đa 420px):
// tải 5 việc đầu; dòng cuối hiện ra trên màn hình (cuộn khung hoặc cuộn trang) thì tự tải tiếp
// 5 việc, giống Messenger, không cần bấm nút
export default function TaskGroup({
  person,
  isMe,
  open,
  data,
  loading,
  loadingMore,
  today,
  canExtend,
  busyId,
  onToggle,
  onLoadMore,
  onRetry,
  onStatusChange,
  onExtend,
  onOpenFiles,
  onEdit,
  onDelete,
}: Props) {
  const { assignee_name: name, total, done } = person;
  const matched = person.matched ?? total; // api cũ chưa có matched thì coi như tất cả
  const pct = total ? Math.round((done / total) * 100) : 0;
  const rows = data?.rows ?? [];
  const hasMore =
    open && !loading && !!data && !data.error && data.page < data.totalPages;

  // Theo dõi dòng cuối: hiện ra (trong khung và trên màn hình) thì tải tiếp.
  // Tạo lại sau mỗi lần tải để nếu dòng cuối vẫn còn thấy (khung chưa đầy) thì tải tiếp luôn.
  const bottomRef = useRef<HTMLTableRowElement>(null);
  const loadMoreRef = useRef(onLoadMore);
  useEffect(() => {
    loadMoreRef.current = onLoadMore;
  });
  useEffect(() => {
    const el = bottomRef.current;
    if (!el || !hasMore || loadingMore) return;
    const observer = new IntersectionObserver(
      (entries) => entries[0]?.isIntersecting && loadMoreRef.current(),
      { rootMargin: "0px 0px 80px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, rows.length]);

  return (
    <>
      <tr onClick={onToggle} className="cursor-pointer select-none">
        <td
          colSpan={7}
          className="border-b border-line bg-[#eef4f0] px-2.5 py-[9px] font-semibold hover:bg-[#e4eee8]"
        >
          <span
            className={`inline-block w-4 transition-transform ${open ? "" : "-rotate-90"}`}
          >
            ▾
          </span>
          {name}
          {isMe && (
            <span className="ml-2 bg-brand-2 px-1.5 py-px text-xs font-semibold text-white">
              Của bạn
            </span>
          )}
          <span className="ml-2 text-sm font-medium text-muted">
            hoàn thành {done}/{total} việc ({pct}%)
            {matched !== total && ` · ${matched} việc khớp bộ lọc`}
          </span>
          <span className="ml-2.5 inline-block h-[7px] w-[90px] overflow-hidden bg-[#d6e0da] align-middle">
            <i
              className="block h-full bg-brand-2"
              style={{ width: `${pct}%` }}
            />
          </span>
          {open ? (
            data &&
            !loading &&
            !data.error && (
              <span className="ml-3 text-xs font-medium text-muted">
                đang hiện {rows.length}/{data.total}
              </span>
            )
          ) : (
            <span className="ml-3 text-xs font-medium text-brand-2">
              Bấm để xem
            </span>
          )}
        </td>
      </tr>

      {open && (
        <tr>
          <td colSpan={7} className="border-b border-line p-0">
            {/* Khung cuộn riêng của người này */}
            <div className="max-h-[420px] overflow-y-auto overscroll-contain [scrollbar-width:thin] max-md:max-h-none max-md:overflow-visible">
              <table className="m-cards w-full table-fixed border-collapse">
                <TaskColGroup />
                <tbody>
                  {!loading &&
                    rows.map((t, i) => (
                      <TaskRow
                        key={t.id}
                        task={t}
                        stt={i + 1}
                        today={today}
                        mine={isMe}
                        canExtend={canExtend}
                        busy={busyId === t.id}
                        onStatusChange={onStatusChange}
                        onExtend={onExtend}
                        onOpenFiles={onOpenFiles}
                        onEdit={onEdit}
                        onDelete={onDelete}
                      />
                    ))}

                  <tr ref={bottomRef}>
                    <td colSpan={7} className={cell}>
                      {loading ? (
                        <>
                          <Spinner /> Đang tải công việc của {name}…
                        </>
                      ) : data?.error ? (
                        <span className="text-danger">
                          {data.error}{" "}
                          <button
                            type="button"
                            onClick={onRetry}
                            className="ml-1 font-semibold underline"
                          >
                            Thử lại
                          </button>
                        </span>
                      ) : loadingMore ? (
                        <>
                          <Spinner /> Đang tải thêm…
                        </>
                      ) : hasMore ? (
                        // Thường không thấy dòng này: vừa hiện ra là đã tự tải
                        <>
                          <Spinner /> Đang tải thêm ({rows.length}/{data?.total}
                          )…
                        </>
                      ) : rows.length ? (
                        `Đã hiện hết ${data?.total} công việc của ${name}`
                      ) : (
                        "Không có công việc phù hợp bộ lọc."
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function Spinner() {
  return (
    <span className="mr-1.5 inline-block size-3.5 animate-spin rounded-full border-2 border-line border-t-brand-2 align-[-2px]" />
  );
}
