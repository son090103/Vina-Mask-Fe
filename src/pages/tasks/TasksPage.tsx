import { useEffect, useRef, useState } from "react";
import { ACL_ACTION } from "@share/constants";
import { TASK_EXTEND_ROLES } from "@share/fields_task";
import { access_rules, isAllowed } from "@share/rules";
import {
  taskApi,
  type AssigneeStat,
  type TaskQuery,
  type TaskSummary,
} from "../../api/tasks";
import { useAuth } from "../../auth/useAuth";
import { useLiveTasks } from "../../hooks/useSocketEvent";
import { ApiError } from "../../libs/ajax";
import AclButton from "../../components/acl/AclButton";
import { useAcl } from "../../hooks/useAcl";
import SearchBar from "../../components/search/SearchBar";
import StatCards from "../../components/sub_views/StatCards";
import ConfirmModal from "../../components/modals/ConfirmModal";
import CompleteModal from "./CompleteModal";
import ExtendModal from "./ExtendModal";
import FilesModal from "./FilesModal";
import TaskModal from "./TaskModal";
import TaskColGroup from "./TaskColGroup";
import TaskGroup, { type GroupData } from "./TaskGroup";
import {
  exportCsv,
  getRange,
  STATUS_LABEL,
  stepAnchor,
  toIso,
  type ApiTask,
  type TaskStatus,
  type View,
} from "./taskUtils";

const VIEWS: [View, string][] = [
  ["week", "Tuần"],
  ["month", "Tháng"],
  ["quarter", "Quý"],
];

// Ô thống kê: [giá trị lọc, khoá đếm, nhãn, màu số]
const STATS: ["" | TaskStatus, "ALL" | TaskStatus, string, string][] = [
  ["", "ALL", "Tổng công việc", ""],
  ["TODO", "TODO", "Chưa bắt đầu", "text-muted"],
  ["DOING", "DOING", "Đang làm", "text-info"],
  ["EXTENDED", "EXTENDED", "Đã gia hạn", "text-warn"],
  ["LATE", "LATE", "Quá hạn", "text-danger"],
  ["DONE", "DONE", "Hoàn thành", "text-brand-2"],
];

// Mỗi lần mở / cuộn trong 1 người: gọi api lấy bao nhiêu việc
const PAGE_SIZE = 5;

const EMPTY_SUMMARY: TaskSummary = {
  ALL: 0,
  TODO: 0,
  DOING: 0,
  EXTENDED: 0,
  LATE: 0,
  DONE: 0,
};

// Số liệu chung: ô thống kê + danh sách người (chưa tải công việc nào)
type Overview = {
  key: string;
  summary: TaskSummary;
  byAssignee: AssigneeStat[];
  error: string;
};

const EMPTY_OVERVIEW: Overview = {
  key: "",
  summary: EMPTY_SUMMARY,
  byAssignee: [],
  error: "",
};

const errorText = (error: unknown, fallback: string) =>
  error instanceof ApiError ? error.message : fallback;

export default function TasksPage() {
  // Trang công việc dùng chung luật với api (task.routes.js): access_rules.DATA_PAGES
  const acl = useAcl(access_rules.DATA_PAGES);
  const { user } = useAuth();
  const canExtend = isAllowed(user?.acl_roles, TASK_EXTEND_ROLES);
  const [today] = useState(() => new Date());
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [extending, setExtending] = useState<ApiTask | null>(null);
  const [completing, setCompleting] = useState<ApiTask | null>(null);
  const [viewingFiles, setViewingFiles] = useState<ApiTask | null>(null);
  // Mới vào trang: xem theo tuần hiện tại
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(() => new Date(today));
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [quick, setQuick] = useState<"" | TaskStatus>("");
  const [q, setQ] = useState("");
  const [owner, setOwner] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | TaskStatus>("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ApiTask | null>(null);
  const [deleting, setDeleting] = useState<ApiTask | null>(null);
  const [removing, setRemoving] = useState(false);
  const [flash, setFlash] = useState("");

  const range = getRange(view, anchor);
  const from = toIso(range.s);
  const to = toIso(range.e);

  // Gõ tìm kiếm: đợi 300ms rồi mới gọi api
  const [keyword, setKeyword] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setKeyword(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);

  // Bộ lọc gửi lên api: việc của mọi người, gồm cả việc của chính mình
  const fs = quick || statusFilter;
  const [reloadCount, setReloadCount] = useState(0);
  const query: TaskQuery = {
    from,
    to,
    keyword,
    assignee_id: owner,
    status: fs,
  };
  // key đổi (đổi kỳ, bộ lọc, bấm tải lại) thì tải lại số liệu và các nhóm đang mở
  const key = JSON.stringify([query, reloadCount]);
  const reload = () => setReloadCount((n) => n + 1);

  // 1) Số liệu chung + danh sách người: 1 lần gọi (limit=1, chỉ lấy summary / by_assignee)
  const [overview, setOverview] = useState<Overview>(EMPTY_OVERVIEW);
  const overviewLoading = overview.key !== key;
  useEffect(() => {
    let cancelled = false;
    taskApi
      .list(JSON.parse(key)[0], 1, 1)
      .then(
        (res) =>
          !cancelled &&
          setOverview({
            key,
            summary: res.summary,
            byAssignee: res.by_assignee,
            error: "",
          }),
      )
      .catch(
        (error) =>
          !cancelled &&
          setOverview({
            ...EMPTY_OVERVIEW,
            key,
            error: errorText(error, "Không tải được danh sách công việc"),
          }),
      );
    return () => {
      cancelled = true;
    };
  }, [key]);

  // Người hiện trên bảng: có việc khớp bộ lọc (chọn 1 người thì chỉ người đó)
  const people = overviewLoading
    ? []
    : overview.byAssignee.filter(
        (p) =>
          (p.matched ?? p.total) > 0 &&
          (!owner || String(p.assignee_id) === owner),
      );
  // Chọn 1 người phụ trách thì tự mở nhóm người đó
  const isOpen = (id: number) => expanded.has(id) || String(id) === owner;

  // 2) Công việc của từng người: chỉ tải khi nhóm được mở, mỗi lần PAGE_SIZE việc
  const [groups, setGroups] = useState<Record<number, GroupData>>({});
  const [loadingMore, setLoadingMore] = useState<Set<number>>(new Set());
  const inflight = useRef(new Set<string>());
  // Bộ lọc của lần tải trang 1 mới nhất mỗi người: kết quả cũ về muộn thì bỏ
  const latestKey = useRef<Record<number, string>>({});

  const fetchPage = (
    id: number,
    forKey: string,
    page: number,
    limit = PAGE_SIZE,
  ) =>
    taskApi.list(
      // Trong nhóm từng người: hạn hiện tại sớm nhất lên đầu
      {
        ...JSON.parse(forKey)[0],
        assignee_id: String(id),
        sort: "due_date:asc",
      },
      page,
      limit,
    );

  // Nhóm mở mà chưa có dữ liệu theo bộ lọc hiện tại -> tải trang 1
  const openIds = people.map((p) => p.assignee_id).filter(isOpen);
  const needFirstPage = openIds.filter((id) => groups[id]?.key !== key);
  const needKey = JSON.stringify(needFirstPage);
  useEffect(() => {
    for (const id of JSON.parse(needKey) as number[]) {
      const tag = `${id}|${key}`;
      if (inflight.current.has(tag)) continue;
      inflight.current.add(tag);
      latestKey.current[id] = key;
      const isLatest = () => latestKey.current[id] === key;
      fetchPage(id, key, 1)
        .then(
          (res) =>
            isLatest() &&
            setGroups((prev) => ({
              ...prev,
              [id]: {
                key,
                rows: res.rows,
                page: 1,
                totalPages: res.pagination.totalPages,
                total: res.pagination.total,
                error: "",
              },
            })),
        )
        .catch(
          (error) =>
            isLatest() &&
            setGroups((prev) => ({
              ...prev,
              [id]: {
                key,
                rows: [],
                page: 0,
                totalPages: 0,
                total: 0,
                error: errorText(error, "Không tải được công việc"),
              },
            })),
        )
        .finally(() => inflight.current.delete(tag));
    }
  }, [needKey, key]);

  // Tải thêm PAGE_SIZE việc của 1 người
  const loadMore = async (id: number) => {
    const g = groups[id];
    if (!g || g.key !== key || g.page >= g.totalPages || loadingMore.has(id))
      return;
    setLoadingMore((prev) => new Set(prev).add(id));
    try {
      const res = await fetchPage(id, g.key, g.page + 1);
      setGroups((prev) => {
        const cur = prev[id];
        if (!cur || cur.key !== g.key) return prev; // bộ lọc đã đổi trong lúc tải
        const seen = new Set(cur.rows.map((t) => t.id));
        return {
          ...prev,
          [id]: {
            ...cur,
            rows: [...cur.rows, ...res.rows.filter((t) => !seen.has(t.id))],
            page: cur.page + 1,
            totalPages: res.pagination.totalPages,
            total: res.pagination.total,
          },
        };
      });
    } catch (error) {
      setNotice(errorText(error, "Không tải thêm được công việc"));
    } finally {
      setLoadingMore((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  // Realtime: người khác đổi công việc -> làm mới ngầm (giữ nguyên bảng, không hiện "Đang tải"):
  // số liệu chung + các nhóm đã tải (tải lại đúng số việc đang hiện, tối đa 100)
  const liveRef = useRef({ key, groups });
  useEffect(() => {
    liveRef.current = { key, groups };
  });
  const refreshSilently = () => {
    const { key: k, groups: loaded } = liveRef.current;
    const isCurrent = () => liveRef.current.key === k;
    taskApi
      .list(JSON.parse(k)[0], 1, 1)
      .then(
        (res) =>
          isCurrent() &&
          setOverview({
            key: k,
            summary: res.summary,
            byAssignee: res.by_assignee,
            error: "",
          }),
      )
      .catch(() => {});
    for (const [idText, g] of Object.entries(loaded)) {
      if (g.key !== k || g.error) continue;
      const id = Number(idText);
      const pages = Math.min(
        Math.max(1, Math.ceil(g.rows.length / PAGE_SIZE)),
        Math.floor(100 / PAGE_SIZE),
      );
      fetchPage(id, k, 1, pages * PAGE_SIZE)
        .then((res) =>
          setGroups((prev) =>
            !isCurrent() || prev[id]?.key !== k
              ? prev
              : {
                  ...prev,
                  [id]: {
                    ...prev[id],
                    rows: res.rows,
                    page: pages,
                    totalPages: Math.ceil(res.pagination.total / PAGE_SIZE),
                    total: res.pagination.total,
                  },
                },
          ),
        )
        .catch(() => {});
    }
  };
  useLiveTasks(refreshSilently);

  // Báo thành công ngắn, tự ẩn sau 3 giây
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(""), 3000);
    return () => clearTimeout(timer);
  }, [flash]);

  // Tải lại trang 1 của 1 người (bấm "Thử lại")
  const retryGroup = (id: number) =>
    setGroups((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });

  // Thay 1 việc bằng dữ liệu mới api trả về, cập nhật luôn số liệu
  const replaceTask = (row: ApiTask) => {
    const old = groups[row.assignee_id]?.rows.find((t) => t.id === row.id);
    if (!old) return;
    setGroups((prev) => {
      const g = prev[row.assignee_id];
      return {
        ...prev,
        [row.assignee_id]: {
          ...g,
          rows: g.rows.map((t) =>
            t.id === row.id
              ? {
                  ...t,
                  ...row,
                  file_name: t.file_name,
                  file_count: t.file_count,
                  result_file_count: row.files
                    ? row.files.filter((f) => f.kind === "RESULT").length
                    : t.result_file_count,
                }
              : t,
          ),
        },
      };
    });
    const doneDiff =
      Number(row.status === "DONE") - Number(old.status === "DONE");
    setOverview((prev) => {
      const summary = { ...prev.summary };
      if (old.status !== row.status) {
        summary[old.status]--;
        summary[row.status]++;
      }
      return {
        ...prev,
        summary,
        byAssignee: prev.byAssignee.map((a) =>
          a.assignee_id === row.assignee_id
            ? { ...a, done: a.done + doneDiff }
            : a,
        ),
      };
    });
  };

  // Xuất Excel: lấy toàn bộ theo bộ lọc hiện tại (không chỉ phần đã mở)
  const [exporting, setExporting] = useState(false);
  const exportAll = async () => {
    setExporting(true);
    setNotice("");
    try {
      exportCsv(await taskApi.listAll(query));
    } catch (error) {
      setNotice(errorText(error, "Không xuất được file"));
    } finally {
      setExporting(false);
    }
  };

  const changeStatus = async (task: ApiTask, status: TaskStatus) => {
    // Hoàn thành: mở pop-up ghi chú + tệp kết quả như trang "Công việc của tôi"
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

  const toggleGroup = (id: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allOpen =
    people.length > 0 && people.every((p) => isOpen(p.assignee_id));

  const navBtn =
    "border border-line bg-white px-2.5 py-1.5 text-sm font-semibold hover:bg-app";
  const primaryBtn =
    "bg-brand-2 px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm shadow-brand-2/30 hover:bg-brand";
  const field =
    "border border-line bg-white px-2 py-1.5 text-sm max-md:min-w-0 max-md:flex-1";

  const afterCreate = () => {
    setCreating(false);
    reload();
  };

  // Sửa xong: làm mới ngầm (việc có thể đổi người phụ trách / ra khỏi kỳ đang xem)
  const afterEdit = (row: ApiTask) => {
    setEditing(null);
    setFlash(`Đã lưu công việc «${row.title}»`);
    refreshSilently();
  };

  // Xóa (ẩn): bỏ ngay khỏi bảng rồi làm mới ngầm số liệu; máy khác nhận realtime
  const confirmDelete = async () => {
    if (!deleting) return;
    const t = deleting;
    setRemoving(true);
    setNotice("");
    try {
      await taskApi.remove(t.id);
      setGroups((prev) => {
        const g = prev[t.assignee_id];
        if (!g) return prev;
        return {
          ...prev,
          [t.assignee_id]: {
            ...g,
            rows: g.rows.filter((r) => r.id !== t.id),
            total: Math.max(0, g.total - 1),
          },
        };
      });
      setFlash(`Đã xóa công việc «${t.title}»`);
      setDeleting(null);
      refreshSilently();
    } catch (error) {
      setNotice(errorText(error, "Không xóa được công việc"));
      setDeleting(null);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <>
      {/* Thanh công cụ */}
      <div className="sticky top-0 z-20 max-md:static grid grid-cols-1 items-center gap-3 border-b border-line bg-white p-3 md:grid-cols-[max-content_minmax(0,1fr)_max-content] md:gap-[70px] md:px-8 md:py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex overflow-hidden border border-line">
            {VIEWS.map(([v, label]) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={`px-3.5 py-1.5 text-sm font-semibold ${
                  view === v ? "bg-brand-2 text-white" : "bg-white text-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className={navBtn}
              onClick={() => setAnchor(stepAnchor(view, anchor, -1))}
            >
              ‹
            </button>
            <span className="min-w-[110px] whitespace-nowrap text-center font-semibold">
              {range.label}
            </span>
            <button
              type="button"
              className={navBtn}
              onClick={() => setAnchor(stepAnchor(view, anchor, 1))}
            >
              ›
            </button>
            <button
              type="button"
              className={navBtn}
              onClick={() => setAnchor(new Date(today))}
            >
              Hiện tại
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <SearchBar
            className="w-full md:w-[240px]"
            placeholder="Tìm tên công việc…"
            value={q}
            onChange={setQ}
          />
          <select
            className={field}
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
          >
            <option value="">Tất cả người phụ trách</option>
            {overview.byAssignee.map((a) => (
              <option key={a.assignee_id} value={String(a.assignee_id)}>
                {a.assignee_name}
              </option>
            ))}
          </select>
          <select
            className={field}
            value={statusFilter}
            onChange={(e) => {
              setQuick("");
              setStatusFilter(e.target.value as "" | TaskStatus);
            }}
          >
            <option value="">Tất cả trạng thái</option>
            {Object.entries(STATUS_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2 md:justify-self-end max-md:[&>*]:flex-1 max-md:[&>*]:py-2">
          <AclButton
            action={ACL_ACTION.ADD}
            roles={access_rules.DATA_PAGES.ADD}
            className={primaryBtn}
            onClick={() => setCreating(true)}
          >
            + Giao việc
          </AclButton>
          <AclButton
            action={ACL_ACTION.EXPORT}
            className={navBtn}
            disabled={exporting}
            onClick={exportAll}
          >
            {exporting ? "Đang xuất…" : "Xuất Excel"}
          </AclButton>
        </div>
      </div>

      {flash && (
        <div
          role="status"
          className="mx-3 mt-4 border border-brand-2/20 bg-brand-soft px-4 py-2.5 text-sm text-brand-2 md:mx-8"
        >
          ✓ {flash}
        </div>
      )}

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

      {/* Thống kê, bấm để lọc nhanh */}
      <StatCards
        className="mx-3 mt-4 md:mx-8 md:mt-5"
        items={STATS.map(([k, c, label, color]) => ({
          key: k,
          value: overview.summary[c],
          label,
          colorClass: color,
        }))}
        active={fs}
        onSelect={(k) => {
          setQuick(quick === k ? "" : k);
          setStatusFilter("");
        }}
      />

      {/* Bảng công việc, nhóm theo người phụ trách: bấm tên người để tải công việc */}
      {people.length > 0 && (
        <div className="mx-3 mt-4 flex items-center justify-between text-sm text-muted md:mx-8">
          <span>
            {people.length} người phụ trách · bấm tên để xem công việc (mỗi lần{" "}
            {PAGE_SIZE} việc)
          </span>
          <button
            type="button"
            onClick={() =>
              setExpanded(
                allOpen ? new Set() : new Set(people.map((p) => p.assignee_id)),
              )
            }
            className="font-semibold text-brand-2 hover:underline"
          >
            {allOpen ? "Thu gọn tất cả" : "Mở tất cả"}
          </button>
        </div>
      )}
      <div className="mx-3 mt-4 mb-8 overflow-auto border border-line bg-white md:mx-8">
        <table className="m-cards w-full min-w-[1100px] table-fixed border-collapse">
          <TaskColGroup />
          <thead>
            <tr className="[&>th]:sticky [&>th]:top-0 [&>th]:whitespace-nowrap [&>th]:border-b-2 [&>th]:border-line [&>th]:bg-[#f7f9f8] [&>th]:px-2.5 [&>th]:py-[11px] [&>th]:text-left [&>th]:text-sm [&>th]:font-semibold [&>th]:text-[#3f4a44]">
              <th className="!text-center">STT</th>
              <th>Công việc</th>
              <th>Ngày giao task</th>
              <th>Ngày kết thúc</th>
              <th>Thời gian</th>
              <th>Trạng thái</th>
              <th>Ngày hoàn thành</th>
            </tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <TaskGroup
                key={p.assignee_id}
                person={p}
                isMe={p.assignee_id === user?.id}
                open={isOpen(p.assignee_id)}
                data={groups[p.assignee_id]}
                loading={groups[p.assignee_id]?.key !== key}
                loadingMore={loadingMore.has(p.assignee_id)}
                today={today}
                canExtend={canExtend}
                busyId={busyId}
                onToggle={() => toggleGroup(p.assignee_id)}
                onLoadMore={() => loadMore(p.assignee_id)}
                onRetry={() => retryGroup(p.assignee_id)}
                onStatusChange={changeStatus}
                onExtend={setExtending}
                onOpenFiles={setViewingFiles}
                onEdit={acl.canEdit ? setEditing : undefined}
                onDelete={acl.canDelete ? setDeleting : undefined}
              />
            ))}
            {overviewLoading && (
              <tr>
                <td colSpan={7} className="p-10 text-center text-muted">
                  Đang tải…
                </td>
              </tr>
            )}
            {!overviewLoading && overview.error && (
              <tr>
                <td colSpan={7} className="p-10 text-center text-danger">
                  {overview.error}{" "}
                  <button
                    type="button"
                    onClick={reload}
                    className="ml-2 font-semibold underline"
                  >
                    Thử lại
                  </button>
                </td>
              </tr>
            )}
            {!overviewLoading && !overview.error && people.length === 0 && (
              <tr>
                <td colSpan={7} className="p-10 text-center text-muted">
                  {keyword || owner || fs
                    ? "Không có công việc phù hợp bộ lọc."
                    : "Chưa có công việc nào trong kỳ này."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="mx-3 mb-6 text-xs text-muted md:mx-8">
        Mẹo: bấm vào ô số liệu phía trên để lọc nhanh · bấm tên người để thu
        gọn/mở rộng · nhóm có nhãn "Của bạn" là công việc của bạn
        {canExtend ? " · bạn có thể gia hạn (ADMIN, OPERATOR)" : ""}.
      </p>

      {creating && acl.canAdd && (
        <TaskModal
          today={today}
          onSaved={afterCreate}
          onClose={() => setCreating(false)}
        />
      )}

      {editing && acl.canEdit && (
        <TaskModal
          today={today}
          task={editing}
          onSaved={afterEdit}
          onClose={() => setEditing(null)}
        />
      )}

      {deleting && acl.canDelete && (
        <ConfirmModal
          title="Xóa công việc"
          danger
          loading={removing}
          confirmLabel="Xóa công việc"
          message={
            <>
              Xóa việc <b>«{deleting.title}»</b> của{" "}
              <b>{deleting.assignee_name}</b>?
              <br />
              Việc sẽ ẩn khỏi mọi danh sách, báo cáo đánh giá; người phụ trách
              nhận thông báo. Lịch sử thay đổi vẫn được lưu.
            </>
          }
          onConfirm={confirmDelete}
          onClose={() => !removing && setDeleting(null)}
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
