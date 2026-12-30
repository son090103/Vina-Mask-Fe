import { useEffect, useRef, useState } from "react";
import { taskApi, type TaskQuery } from "../../api/tasks";
import { useAuth } from "../../auth/useAuth";
import { useLiveTasks } from "../../hooks/useSocketEvent";
import SearchBar from "../../components/search/SearchBar";
import { ApiError } from "../../libs/ajax";
import {
  diffDays,
  fmt,
  fmtIso,
  parseDate,
  periodLabel,
  type ApiTask,
  type ApprovalStatus,
} from "../tasks/taskUtils";
import ReviewModal from "./ReviewModal";
import FilesModal from "../tasks/FilesModal";

// Mỗi lần bấm "Xem thêm" lấy bao nhiêu việc
const PAGE_SIZE = 10;

type Tab = Exclude<ApprovalStatus, "NONE">;

// [trạng thái duyệt, nhãn, cách sắp xếp]
const TABS: [Tab, string, string][] = [
  ["PENDING", "Chờ duyệt", "completed_at:asc"], // chờ lâu nhất lên đầu
  ["APPROVED", "Đã duyệt", "reviewed_at:desc"],
  ["REJECTED", "Đã trả lại", "reviewed_at:desc"],
];

type ListState = {
  key: string;
  rows: ApiTask[];
  page: number;
  totalPages: number;
  total: number;
  error: string;
};

const errorText = (error: unknown, fallback: string) =>
  error instanceof ApiError ? error.message : fallback;

const fmtDateTime = (iso: string) => {
  const d = new Date(iso);
  return `${d.toTimeString().slice(0, 5)} ${fmt(d)}`;
};

// Hoàn thành đúng hạn hay trễ (quá 10:00 sáng ngày hạn là trễ)
function Timeliness({ task }: { task: ApiTask }) {
  if (!task.completed_at) return null;
  const doneAt = new Date(task.completed_at);
  const deadline = parseDate(task.due_date);
  deadline.setHours(10, 0, 0, 0);
  if (doneAt <= deadline)
    return (
      <span className="bg-green-50 px-1.5 py-px text-xs font-semibold text-brand-2">
        Đúng hạn
      </span>
    );
  const days = Math.max(1, diffDays(doneAt, parseDate(task.due_date)));
  return (
    <span className="bg-red-50 px-1.5 py-px text-xs font-semibold text-danger">
      Trễ {days} ngày
    </span>
  );
}

// Trang phê duyệt: việc đã hoàn thành chờ người có quyền giao việc (DATA_PAGES.ADD) duyệt
export default function ApprovalsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("PENDING");
  const [q, setQ] = useState("");
  const [keyword, setKeyword] = useState("");
  const [reloadCount, setReloadCount] = useState(0);
  const [viewingFiles, setViewingFiles] = useState<ApiTask | null>(null);
  const [reviewing, setReviewing] = useState<{
    task: ApiTask;
    decision: "APPROVED" | "REJECTED";
  } | null>(null);
  const [notice, setNotice] = useState("");

  // Gõ tìm kiếm: đợi 300ms rồi mới gọi api
  useEffect(() => {
    const timer = setTimeout(() => setKeyword(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);

  const sort = TABS.find(([t]) => t === tab)![2];
  const query: TaskQuery = { keyword, approval_status: tab, sort };
  const key = JSON.stringify([query, reloadCount]);

  // Số việc mỗi tab (3 lần gọi limit=1, chỉ lấy tổng)
  // liveTick: realtime làm mới số đếm các tab (không làm nháy danh sách)
  const [liveTick, setLiveTick] = useState(0);
  const countKey = JSON.stringify([keyword, reloadCount, liveTick]);
  const [counts, setCounts] = useState<Partial<Record<Tab, number>>>({});
  useEffect(() => {
    let cancelled = false;
    const kw = JSON.parse(countKey)[0] as string;
    Promise.all(
      TABS.map(([t]) =>
        taskApi
          .list({ keyword: kw, approval_status: t }, 1, 1)
          .then((res) => [t, res.pagination.total] as const),
      ),
    )
      .then((pairs) => !cancelled && setCounts(Object.fromEntries(pairs)))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [countKey]);

  // Danh sách của tab đang chọn: trang 1 khi đổi tab / tìm kiếm
  const [list, setList] = useState<ListState>({
    key: "",
    rows: [],
    page: 0,
    totalPages: 0,
    total: 0,
    error: "",
  });
  const loading = list.key !== key;
  // Chỉ hiện đúng việc thuộc tab (phòng khi api trả thừa, vd api cũ chưa lọc approval_status)
  const rows = loading
    ? []
    : list.rows.filter((t) => t.approval_status === tab);
  const hasMore = !loading && !list.error && list.page < list.totalPages;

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
            error: "",
          }),
      )
      .catch(
        (error) =>
          !cancelled &&
          setList({
            key,
            rows: [],
            page: 0,
            totalPages: 0,
            total: 0,
            error: errorText(error, "Không tải được danh sách"),
          }),
      );
    return () => {
      cancelled = true;
    };
  }, [key]);

  // Realtime: có việc mới gửi duyệt / người khác vừa duyệt -> làm mới ngầm đúng số việc đang hiện (tối đa 100)
  const liveRef = useRef({ key, list });
  useEffect(() => {
    liveRef.current = { key, list };
  });
  useLiveTasks(() => {
    setLiveTick((t) => t + 1);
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
              },
        ),
      )
      .catch(() => {});
  });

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
      setNotice(errorText(error, "Không tải thêm được"));
    } finally {
      setLoadingMore(false);
    }
  };

  // Duyệt / trả lại xong: bỏ khỏi danh sách chờ, cập nhật số đếm các tab
  const afterReview = (task: ApiTask) => {
    setReviewing(null);
    setNotice("");
    setList((prev) => ({
      ...prev,
      rows: prev.rows.filter((t) => t.id !== task.id),
      total: prev.total - 1,
    }));
    setCounts((prev) => ({
      ...prev,
      PENDING: (prev.PENDING ?? 1) - 1,
      [task.approval_status]: (prev[task.approval_status as Tab] ?? 0) + 1,
    }));
  };

  // Việc không còn chờ duyệt (người khác vừa duyệt / bị mở lại): bỏ khỏi danh sách, tải lại số liệu
  const onStale = (id: number, message: string) => {
    setReviewing(null);
    setNotice(message);
    setList((prev) => ({
      ...prev,
      rows: prev.rows.filter((t) => t.id !== id),
    }));
    setReloadCount((n) => n + 1);
  };

  const th =
    "sticky top-0 whitespace-nowrap border-b-2 border-line bg-[#f7f9f8] px-3 py-[11px] text-left text-sm font-semibold text-[#3f4a44]";
  const td = "border-b border-line px-3 py-3 align-top";
  const pending = tab === "PENDING";

  return (
    <main className="px-3 pt-4 pb-10 md:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink max-md:hidden md:text-2xl">
            Phê duyệt công việc
          </h1>
          <p className="text-sm text-muted">
            Việc người phụ trách đã bấm "Hoàn thành" sẽ chờ ở đây. Duyệt thì
            việc được khóa, trả lại thì việc được mở lại để làm tiếp.
          </p>
        </div>
        <SearchBar
          className="w-full md:w-[280px]"
          placeholder="Tìm tên công việc…"
          value={q}
          onChange={setQ}
        />
      </div>

      {/* Tab theo trạng thái duyệt */}
      <div className="mb-4 flex gap-2 border-b border-line">
        {TABS.map(([t, label]) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold max-md:flex-1 max-md:px-1 ${
              tab === t
                ? "border-brand-2 text-brand-2"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {label}
            {counts[t] !== undefined && (
              <span
                className={`ml-2 px-2 py-px text-xs ${
                  t === "PENDING" && counts[t]
                    ? "bg-amber-100 text-amber-800"
                    : "bg-app text-muted"
                }`}
              >
                {counts[t]}
              </span>
            )}
          </button>
        ))}
      </div>

      {notice && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between border border-danger/20 bg-danger-soft px-4 py-2.5 text-sm text-danger"
        >
          {notice}
          <button
            type="button"
            onClick={() => setNotice("")}
            className="px-2 font-semibold"
          >
            ×
          </button>
        </div>
      )}

      <div className="overflow-auto border border-line bg-white">
        <table className="m-cards w-full min-w-[980px] border-collapse">
          <thead>
            <tr>
              <th className={`${th} w-12 !text-center`}>STT</th>
              <th className={th}>Công việc</th>
              <th className={th}>Thời hạn</th>
              <th className={th}>
                {pending ? "Hoàn thành lúc" : "Người duyệt"}
              </th>
              <th className={th}>{pending ? "" : "Nhận xét"}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t, i) => {
              const own = t.assignee_id === user?.id;
              return (
                <tr key={t.id} className="hover:bg-[#fafcfb]">
                  <td className={`${td} m-hide text-center`}>{i + 1}</td>

                  <td className={`${td} m-full`}>
                    <div className="font-semibold leading-snug">{t.title}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                      <span className="bg-brand-soft px-1.5 py-px text-xs font-semibold text-brand-2">
                        {periodLabel(t.period_type)}
                      </span>
                      <span>👤 {t.assignee_name}</span>
                      {t.extension_count > 0 && (
                        <span className="text-warn">
                          Đã gia hạn {t.extension_count} lần
                        </span>
                      )}
                      {/* Tệp giao việc + tệp kết quả người làm nộp */}
                      {((t.result_file_count ?? 0) > 0 ||
                        (t.file_count ?? 0) > 0) && (
                        <button
                          type="button"
                          onClick={() => setViewingFiles(t)}
                          className="font-semibold text-info hover:underline"
                        >
                          {(t.result_file_count ?? 0) > 0
                            ? `📤 ${t.result_file_count} tệp kết quả`
                            : `📎 ${t.file_count} tệp giao việc`}
                        </button>
                      )}
                    </div>
                    {/* Ghi chú người làm gửi khi hoàn thành */}
                    {t.completion_note && (
                      <div className="mt-1.5 max-w-[560px] whitespace-pre-line bg-info-soft px-2.5 py-1.5 text-sm leading-snug text-[#1e3a8a]">
                        📝 {t.completion_note}
                      </div>
                    )}
                  </td>

                  <td
                    data-label="Thời hạn"
                    className={`${td} whitespace-nowrap tabular-nums max-md:whitespace-normal`}
                  >
                    {fmtIso(t.start_date)} → {fmtIso(t.due_date)}
                    {t.extension_count > 0 && (
                      <div className="text-xs text-muted line-through">
                        hạn gốc {fmtIso(t.original_due_date)}
                      </div>
                    )}
                  </td>

                  {pending ? (
                    <>
                      <td
                        data-label="Hoàn thành lúc"
                        className={`${td} whitespace-nowrap tabular-nums max-md:whitespace-normal`}
                      >
                        {t.completed_at && fmtDateTime(t.completed_at)}
                        <div className="mt-1">
                          <Timeliness task={t} />
                        </div>
                      </td>
                      <td
                        className={`${td} m-full whitespace-nowrap text-right`}
                      >
                        <span
                          title={
                            own
                              ? "Không thể tự duyệt công việc của mình"
                              : undefined
                          }
                          className={`inline-flex gap-2 max-md:flex max-md:[&>button]:flex-1 max-md:[&>button]:py-2.5 ${own ? "cursor-not-allowed" : ""}`}
                        >
                          <button
                            type="button"
                            disabled={own}
                            onClick={() =>
                              setReviewing({ task: t, decision: "APPROVED" })
                            }
                            className="bg-brand-2 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-brand disabled:pointer-events-none disabled:opacity-45"
                          >
                            ✓ Duyệt
                          </button>
                          <button
                            type="button"
                            disabled={own}
                            onClick={() =>
                              setReviewing({ task: t, decision: "REJECTED" })
                            }
                            className="border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-sm font-semibold text-amber-700 hover:bg-amber-100 disabled:pointer-events-none disabled:opacity-45"
                          >
                            ↩ Trả lại
                          </button>
                        </span>
                      </td>
                    </>
                  ) : (
                    <>
                      <td
                        data-label="Người duyệt"
                        className={`${td} whitespace-nowrap`}
                      >
                        <div className="font-semibold">
                          {t.reviewed_by_name}
                        </div>
                        {t.reviewed_at && (
                          <div className="text-xs text-muted tabular-nums">
                            {fmtDateTime(t.reviewed_at)}
                          </div>
                        )}
                      </td>
                      <td
                        data-label="Nhận xét"
                        className={`${td} m-full text-sm`}
                      >
                        {t.review_note || (
                          <span className="text-[#b5bdb8]">—</span>
                        )}
                      </td>
                    </>
                  )}
                </tr>
              );
            })}

            {loading && (
              <tr>
                <td colSpan={5} className="p-10 text-center text-muted">
                  Đang tải…
                </td>
              </tr>
            )}
            {!loading && list.error && (
              <tr>
                <td colSpan={5} className="p-10 text-center text-danger">
                  {list.error}{" "}
                  <button
                    type="button"
                    onClick={() => setReloadCount((n) => n + 1)}
                    className="ml-2 font-semibold underline"
                  >
                    Thử lại
                  </button>
                </td>
              </tr>
            )}
            {!loading && !list.error && rows.length === 0 && (
              <tr>
                <td colSpan={5} className="p-10 text-center text-muted">
                  {keyword
                    ? "Không có công việc phù hợp."
                    : pending
                      ? "Không có công việc nào chờ duyệt 🎉"
                      : "Chưa có công việc nào."}
                </td>
              </tr>
            )}
            {hasMore && (
              <tr>
                <td colSpan={5} className="px-3 py-3 text-center">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={loadMore}
                    className="border border-line bg-white px-3 py-1 text-sm font-semibold text-brand-2 hover:bg-app disabled:opacity-60"
                  >
                    {loadingMore
                      ? "Đang tải…"
                      : `Xem thêm (${rows.length}/${list.total})`}
                  </button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {viewingFiles && (
        <FilesModal task={viewingFiles} onClose={() => setViewingFiles(null)} />
      )}

      {reviewing && (
        <ReviewModal
          task={reviewing.task}
          decision={reviewing.decision}
          onDone={afterReview}
          onStale={onStale}
          onClose={() => setReviewing(null)}
        />
      )}
    </main>
  );
}
