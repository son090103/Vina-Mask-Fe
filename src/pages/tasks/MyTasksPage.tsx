import { useEffect, useRef, useState } from "react";
import { ACL_ROLE } from "@share/constants";
import {
  MY_TASK_HISTORY,
  MY_TASK_STATS,
  TASK_EXTEND_ROLES,
} from "@share/fields_task";
import { isAllowed } from "@share/rules";
import { taskApi, type StageSummary, type TaskQuery } from "../../api/tasks";
import { useAuth } from "../../auth/useAuth";
import { useLiveTasks } from "../../hooks/useSocketEvent";
import { ApiError } from "../../libs/ajax";
import SearchBar from "../../components/search/SearchBar";
import StatCards from "../../components/sub_views/StatCards";
import CompleteModal from "./CompleteModal";
import ExtendModal from "./ExtendModal";
import FilesModal from "./FilesModal";
import TaskColGroup from "./TaskColGroup";
import TaskRow from "./TaskRow";
import { type ApiTask, type TaskStage, type TaskStatus } from "./taskUtils";

// Ô thống kê + ô con lấy từ Share (MY_TASK_STATS): thêm / sửa ô chỉ cần sửa ở Share
type StatDef = {
  key: string;
  label: string;
  stages: readonly TaskStage[];
  tone: string;
  children?: readonly StatDef[];
  showCompletedAt?: boolean;
};
const STATS = MY_TASK_STATS as readonly StatDef[];
// Không có ô "Tổng": ô đầu tiên trong Share được chọn sẵn, luôn có 1 ô đang chọn
const DEFAULT_STAT = STATS[0];
const HISTORY_STAGES = MY_TASK_HISTORY.stages.join(",");

// Màu số theo tone trong Share
const TONE_CLASS: Record<string, string> = {
  default: "",
  muted: "text-muted",
  info: "text-info",
  warn: "text-warn",
  danger: "text-danger",
  success: "text-brand-2",
};

const PAGE_SIZE = 10;
const EMPTY_STAGES: StageSummary = {
  TODO: 0,
  DOING: 0,
  LATE: 0,
  EXTENDED: 0,
  PENDING: 0,
  APPROVED: 0,
};

type ListState = {
  key: string;
  rows: ApiTask[];
  page: number;
  totalPages: number;
  total: number;
  stages: StageSummary;
  error: string;
};

const errorText = (error: unknown, fallback: string) =>
  error instanceof ApiError ? error.message : fallback;

// Trang "Công việc của tôi": việc được giao cho người đang đăng nhập.
// Nút "Lịch sử hoàn thành công việc": việc đã hoàn thành và được duyệt.
export default function MyTasksPage() {
  const { user } = useAuth();
  const canExtend = isAllowed(user?.acl_roles, TASK_EXTEND_ROLES);
  const noApproval = isAllowed(user?.acl_roles, [ACL_ROLE.ADMIN]);
  const [today] = useState(() => new Date());
  const [history, setHistory] = useState(false);
  // Ô đang chọn (key trong MY_TASK_STATS) và ô con đang chọn ("" = tất cả ô con)
  const [quick, setQuick] = useState(DEFAULT_STAT.key);
  const [sub, setSub] = useState("");
  const activeStat = STATS.find((x) => x.key === quick) ?? DEFAULT_STAT;
  const activeSub = activeStat.children?.find((x) => x.key === sub);
  // Ô chưa bắt đầu / đang làm / quá thời gian: chưa có ngày hoàn thành -> ẩn cột (Share showCompletedAt)
  const showCompleted =
    history || ((activeSub ?? activeStat).showCompletedAt ?? true);
  const cols = showCompleted ? 7 : 6;
  const [q, setQ] = useState("");
  const [keyword, setKeyword] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [extending, setExtending] = useState<ApiTask | null>(null);
  const [completing, setCompleting] = useState<ApiTask | null>(null);
  const [editingSubmission, setEditingSubmission] = useState<ApiTask | null>(
    null,
  );
  const [viewingFiles, setViewingFiles] = useState<ApiTask | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  // Gõ tìm kiếm: đợi 300ms rồi mới gọi api
  useEffect(() => {
    const timer = setTimeout(() => setKeyword(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);

  // Không lọc theo kỳ: lấy toàn bộ việc của mình theo ô đang chọn
  // Lịch sử: toàn bộ việc đã duyệt, mới duyệt lên trước
  const query: TaskQuery = history
    ? {
        mine: "true",
        stage: HISTORY_STAGES,
        keyword,
        sort: MY_TASK_HISTORY.sort,
      }
    : {
        mine: "true",
        keyword,
        stage: (activeSub ?? activeStat).stages.join(","),
        // Hạn hiện tại (đã tính gia hạn) sớm nhất lên đầu
        sort: "due_date:asc",
      };
  const key = JSON.stringify([query, reloadCount]);

  const [list, setList] = useState<ListState>({
    key: "",
    rows: [],
    page: 0,
    totalPages: 0,
    total: 0,
    stages: EMPTY_STAGES,
    error: "",
  });
  const loading = list.key !== key;
  const rows = loading ? [] : list.rows;
  const hasMore = !loading && !list.error && list.page < list.totalPages;

  // Trang 1 (đổi kỳ / lọc / tìm kiếm / chuyển lịch sử)
  useEffect(() => {
    let cancelled = false;
    taskApi
      .list(JSON.parse(key)[0], 1, PAGE_SIZE)
      .then(
        (res) =>
          !cancelled &&
          setList({
            key,
            rows: res.rows,
            page: 1,
            totalPages: res.pagination.totalPages,
            total: res.pagination.total,
            stages: res.stage_summary ?? EMPTY_STAGES,
            error: "",
          }),
      )
      .catch(
        (error) =>
          !cancelled &&
          setList((prev) => ({
            ...prev,
            key,
            rows: [],
            page: 0,
            totalPages: 0,
            total: 0,
            error: errorText(error, "Không tải được công việc"),
          })),
      );
    return () => {
      cancelled = true;
    };
  }, [key]);

  // Realtime: việc của mình bị sửa / gia hạn / duyệt -> làm mới ngầm đúng số việc đang hiện (tối đa 100)
  const liveRef = useRef({ key, list });
  useEffect(() => {
    liveRef.current = { key, list };
  });
  useLiveTasks(() => {
    const { key: k, list: cur } = liveRef.current;
    if (cur.key !== k || cur.error) return;
    const pages = Math.min(Math.max(1, cur.page), Math.floor(100 / PAGE_SIZE));
    taskApi
      .list(JSON.parse(k)[0], 1, pages * PAGE_SIZE)
      .then((res) =>
        setList((prev) =>
          prev.key !== k || liveRef.current.key !== k
            ? prev
            : {
                ...prev,
                rows: res.rows,
                page: pages,
                totalPages: Math.ceil(res.pagination.total / PAGE_SIZE),
                total: res.pagination.total,
                stages: res.stage_summary ?? prev.stages,
              },
        ),
      )
      .catch(() => {});
  });

  // Cuộn gần cuối khung (hoặc bấm "Xem thêm") -> tải thêm PAGE_SIZE việc
  const [loadingMore, setLoadingMore] = useState(false);
  const loadMore = async () => {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    const forKey = list.key;
    try {
      const res = await taskApi.list(
        JSON.parse(forKey)[0],
        list.page + 1,
        PAGE_SIZE,
      );
      setList((prev) => {
        if (prev.key !== forKey) return prev;
        const seen = new Set(prev.rows.map((t) => t.id));
        return {
          ...prev,
          rows: [...prev.rows, ...res.rows.filter((t) => !seen.has(t.id))],
          page: prev.page + 1,
          totalPages: res.pagination.totalPages,
          total: res.pagination.total,
        };
      });
    } catch (error) {
      setNotice(errorText(error, "Không tải thêm được công việc"));
    } finally {
      setLoadingMore(false);
    }
  };
  // Không dùng khung cuộn riêng: bảng dài theo trang, cuộn trang tới dòng cuối thì tự tải thêm
  const bottomRef = useRef<HTMLTableRowElement>(null);
  const loadMoreRef = useRef(loadMore);
  useEffect(() => {
    loadMoreRef.current = loadMore;
  });
  useEffect(() => {
    const el = bottomRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => entries[0]?.isIntersecting && loadMoreRef.current(),
      { rootMargin: "200px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, list.page, list.key]);

  // Thay 1 việc bằng dữ liệu mới, cập nhật số đếm theo giai đoạn
  const replaceTask = (row: ApiTask) =>
    setList((prev) => {
      const old = prev.rows.find((t) => t.id === row.id);
      if (!old) return prev;
      const stages = { ...prev.stages };
      if (old.stage !== row.stage) {
        stages[old.stage]--;
        stages[row.stage]++;
      }
      return {
        ...prev,
        stages,
        rows: prev.rows.map((t) =>
          t.id === row.id
            ? {
                ...t,
                ...row,
                file_name: t.file_name,
                file_count: t.file_count,
                // Chi tiết trả danh sách tệp: đếm lại tệp kết quả (vừa nộp / sửa bài nộp)
                result_file_count: row.files
                  ? row.files.filter((f) => f.kind === "RESULT").length
                  : t.result_file_count,
              }
            : t,
        ),
      };
    });

  const changeStatus = async (task: ApiTask, status: TaskStatus) => {
    // Hoàn thành: mở pop-up ghi chú + tệp kết quả trước khi gửi duyệt
    if (status === "DONE") {
      setCompleting(task);
      return;
    }
    setBusyId(task.id);
    setNotice("");
    try {
      replaceTask(await taskApi.updateStatus(task.id, status));
    } catch (error) {
      setNotice(errorText(error, "Không cập nhật được trạng thái"));
    } finally {
      setBusyId(null);
    }
  };

  // Số của 1 ô = tổng số các giai đoạn thuộc ô (stage_summary từ api)
  const countOf = (stat: StatDef) =>
    stat.stages.reduce((sum, st) => sum + (list.stages[st] ?? 0), 0);

  const historyBtn = history
    ? "bg-brand-2 px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm shadow-brand-2/30 hover:bg-brand"
    : "border border-brand-2 bg-white px-3.5 py-1.5 text-sm font-semibold text-brand-2 hover:bg-brand-soft";

  return (
    <>
      {/* Thanh công cụ */}
      <div className="sticky top-0 z-20 max-md:static grid grid-cols-1 items-center gap-3 border-b border-line bg-white p-3 md:grid-cols-[max-content_minmax(0,1fr)_max-content] md:gap-[70px] md:px-8 md:py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          {history ? (
            <span className="font-semibold text-ink">
              {MY_TASK_HISTORY.label}
            </span>
          ) : (
            <span className="font-semibold text-ink max-md:hidden">
              Công việc của tôi
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <SearchBar
            className="w-full md:w-[240px]"
            placeholder="Tìm tên công việc…"
            value={q}
            onChange={setQ}
          />
          <button
            type="button"
            aria-pressed={history}
            className={historyBtn}
            onClick={() => setHistory((h) => !h)}
          >
            {history ? "← Công việc đang làm" : MY_TASK_HISTORY.label}
          </button>
        </div>

        <div />
      </div>

      {notice && (
        <div
          role="alert"
          className="mx-3 mt-4 flex items-center justify-between border border-danger/20 bg-danger-soft px-4 py-2.5 text-sm text-danger md:mx-8"
        >
          {notice}
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Đóng"
            className="px-2 font-semibold"
          >
            ×
          </button>
        </div>
      )}

      {history ? (
        <p className="mx-3 mt-4 text-sm text-muted md:mx-8">
          {loading
            ? "Đang tải…"
            : noApproval
              ? `${list.total} công việc đã hoàn thành (mới nhất hiện trước)`
              : `${list.total} công việc đã hoàn thành và được duyệt (mới duyệt hiện trước)`}
        </p>
      ) : (
        /* Thống kê theo giai đoạn, bấm để lọc nhanh */
        <StatCards
          className="mx-3 mt-4 md:mx-8 md:mt-5"
          items={STATS.map((stat) => ({
            key: stat.key,
            value: countOf(stat),
            label: stat.label,
            colorClass: TONE_CLASS[stat.tone] ?? "",
          }))}
          active={quick}
          onSelect={(k) => {
            setQuick(k);
            setSub("");
          }}
        />
      )}

      {/* Ô có ô con (vd Công việc quá thời gian: Quá hạn / Đã được gia hạn) */}
      {!history && activeStat.children && (
        <div className="mx-3 mt-3 flex flex-wrap gap-2 md:mx-8">
          {[
            { ...activeStat, key: "", label: "Tất cả" },
            ...activeStat.children,
          ].map((stat) => {
            const n = countOf(stat);
            const color = TONE_CLASS[stat.tone] ?? "";
            const label = stat.label;
            const k = stat.key;
            const active = sub === k;
            return (
              <button
                key={k || "ALL"}
                type="button"
                aria-pressed={active}
                onClick={() => setSub(k)}
                className={`border px-3.5 py-1.5 text-sm font-semibold ${
                  active
                    ? "border-brand-2 bg-brand-2 text-white"
                    : "border-line bg-white text-ink hover:bg-app"
                }`}
              >
                {label}{" "}
                <span className={active ? "text-white" : color}>({n})</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="mx-3 mt-4 mb-8 overflow-hidden border border-line bg-white md:mx-8">
        {/* Chỉ cuộn ngang khi màn hình hẹp hơn bảng */}
        <div className="overflow-x-auto">
          <table className="m-cards w-full min-w-[1100px] table-fixed border-collapse">
            <TaskColGroup hideCompleted={!showCompleted} />
            <thead>
              <tr className="[&>th]:sticky [&>th]:top-0 [&>th]:z-10 [&>th]:whitespace-nowrap [&>th]:border-b-2 [&>th]:border-line [&>th]:bg-[#f7f9f8] [&>th]:px-2.5 [&>th]:py-[11px] [&>th]:text-left [&>th]:text-sm [&>th]:font-semibold [&>th]:text-[#3f4a44]">
                <th className="!text-center">STT</th>
                <th>Công việc</th>
                <th>Ngày giao task</th>
                <th>Ngày kết thúc</th>
                <th>Thời gian</th>
                <th>Trạng thái</th>
                {showCompleted && <th>Ngày hoàn thành</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((t, i) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  stt={i + 1}
                  today={today}
                  mine
                  canExtend={canExtend}
                  busy={busyId === t.id}
                  onStatusChange={changeStatus}
                  onExtend={setExtending}
                  onOpenFiles={setViewingFiles}
                  hideCompleted={!showCompleted}
                  onEditSubmission={setEditingSubmission}
                />
              ))}

              <tr ref={bottomRef}>
                <td
                  colSpan={cols}
                  className="p-6 text-center text-sm text-muted"
                >
                  {loading ? (
                    "Đang tải…"
                  ) : list.error ? (
                    <span className="text-danger">
                      {list.error}{" "}
                      <button
                        type="button"
                        onClick={() => setReloadCount((n) => n + 1)}
                        className="ml-2 font-semibold underline"
                      >
                        Thử lại
                      </button>
                    </span>
                  ) : rows.length === 0 ? (
                    history ? (
                      noApproval ? (
                        "Chưa có công việc nào hoàn thành."
                      ) : (
                        "Chưa có công việc nào được duyệt."
                      )
                    ) : keyword ? (
                      "Không có công việc phù hợp bộ lọc."
                    ) : (
                      "Không có công việc nào."
                    )
                  ) : loadingMore ? (
                    "Đang tải thêm…"
                  ) : hasMore ? (
                    <button
                      type="button"
                      onClick={loadMore}
                      className="font-semibold text-brand-2 hover:underline"
                    >
                      Xem thêm ({rows.length}/{list.total})
                    </button>
                  ) : (
                    `Đã hiện hết ${list.total} công việc`
                  )}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {!history && (
        <p className="mx-3 mb-6 text-xs text-muted md:mx-8">
          Mẹo: chọn "Bắt đầu" ở cột trạng thái khi bắt tay vào làm, xong thì
          chọn "Hoàn thành"{" "}
          {noApproval
            ? `· việc của Quản trị không cần duyệt, hoàn thành là chuyển sang "${MY_TASK_HISTORY.label}"`
            : `để gửi duyệt · việc được duyệt sẽ chuyển sang "${MY_TASK_HISTORY.label}"`}{" "}
          · việc quá hạn nằm ở "Công việc quá thời gian" và bị khóa, được gia
          hạn thì quay về "Đang làm" để làm tiếp.
        </p>
      )}

      {editingSubmission && (
        <CompleteModal
          mode="edit"
          task={editingSubmission}
          onSaved={(row) => {
            replaceTask(row);
            setEditingSubmission(null);
          }}
          onClose={() => setEditingSubmission(null)}
        />
      )}

      {completing && (
        <CompleteModal
          task={completing}
          onSaved={(row) => {
            replaceTask(row);
            setCompleting(null);
          }}
          onClose={() => setCompleting(null)}
        />
      )}

      {viewingFiles && (
        <FilesModal task={viewingFiles} onClose={() => setViewingFiles(null)} />
      )}

      {extending && (
        <ExtendModal
          task={extending}
          onSaved={(row) => {
            replaceTask(row);
            setExtending(null);
          }}
          onClose={() => setExtending(null)}
        />
      )}
    </>
  );
}
