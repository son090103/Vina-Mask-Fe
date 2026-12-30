import { useEffect, useRef, useState } from "react";
import {
  NOTIFICATION_INFO,
  NOTIFICATION_TYPE,
  SOCKET_EVENT,
} from "@share/notifications";
import {
  notificationApi,
  type AppNotification,
  type NotificationNewPayload,
  type NotificationReadPayload,
} from "../../api/notifications";
import { useSocketEvent } from "../../hooks/useSocketEvent";
import { onResync } from "../../libs/socket";
import {
  browserNotifyPermission,
  requestBrowserNotify,
  showBrowserNotification,
} from "../../libs/browserNotify";
import TaskDetailModal from "../../pages/tasks/TaskDetailModal";

type Tone = "info" | "success" | "warn" | "danger";
const TONE_CLASS: Record<Tone, string> = {
  info: "bg-info-soft text-info",
  success: "bg-brand-soft text-brand-2",
  warn: "bg-warn-soft text-warn",
  danger: "bg-danger-soft text-danger",
};
const infoOf = (type: string) =>
  (NOTIFICATION_INFO as Record<string, { label: string; tone: Tone }>)[
    type
  ] ?? {
    label: "Thông báo",
    tone: "info" as Tone,
  };

const TOAST_MS = 6000;
const MAX_TOASTS = 3;

// "vừa xong", "5 phút trước", "3 giờ trước", quá 1 ngày thì hiện ngày giờ
const timeAgo = (iso: string) => {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return "vừa xong";
  if (min < 60) return `${min} phút trước`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return new Date(iso).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

type ListState = {
  rows: AppNotification[];
  hasMore: boolean;
  unread: number;
  loaded: boolean;
  error: string;
};

function BellIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      aria-hidden="true"
    >
      <path
        d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10.3 21a1.94 1.94 0 0 0 3.4 0"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Item({
  n,
  onOpen,
  compact,
}: {
  n: AppNotification;
  onOpen: (n: AppNotification) => void;
  compact?: boolean;
}) {
  const info = infoOf(n.type);
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className={`block w-full border-b border-line px-4 py-3 text-left last:border-b-0 hover:bg-app ${
        n.read_at || compact ? "bg-white" : "bg-[#f4faf6]"
      }`}
    >
      <div className="mb-1 flex items-center gap-2">
        <span
          className={`px-1.5 py-px text-xs font-semibold ${TONE_CLASS[info.tone]}`}
        >
          {info.label}
        </span>
        <span className="text-xs text-muted">{timeAgo(n.created_at)}</span>
        {!n.read_at && !compact && (
          <span
            className="ml-auto size-2 shrink-0 bg-brand-2"
            aria-label="Chưa đọc"
          />
        )}
      </div>
      <p className={`text-sm text-ink ${n.read_at ? "" : "font-semibold"}`}>
        {n.title}
      </p>
      {n.body && (
        <p className="mt-0.5 line-clamp-2 text-sm text-muted">{n.body}</p>
      )}
    </button>
  );
}

// Chuông thông báo trên header: số chưa đọc, danh sách (bấm để xem chi tiết công việc),
// popup nhỏ khi có thông báo mới, thông báo của trình duyệt khi đang ở tab khác
export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  // Công việc đang xem chi tiết (mở từ thông báo)
  const [detailId, setDetailId] = useState<number | null>(null);
  const [permission, setPermission] = useState(browserNotifyPermission);
  const [list, setList] = useState<ListState>({
    rows: [],
    hasMore: false,
    unread: 0,
    loaded: false,
    error: "",
  });
  const [reloadTick, setReloadTick] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [toasts, setToasts] = useState<AppNotification[]>([]);
  const boxRef = useRef<HTMLDivElement>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  // Tải trang đầu (và tải lại khi vừa nối lại mạng: có thể đã lỡ thông báo)
  useEffect(() => {
    let cancelled = false;
    notificationApi.list().then(
      (res) =>
        !cancelled &&
        setList({
          rows: res.rows,
          hasMore: res.has_more,
          unread: res.unread,
          loaded: true,
          error: "",
        }),
      (err: unknown) =>
        !cancelled &&
        setList((prev) => ({
          ...prev,
          loaded: true,
          error:
            err instanceof Error ? err.message : "Không tải được thông báo",
        })),
    );
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);
  useEffect(() => onResync(() => setReloadTick((t) => t + 1)), []);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  // Số chưa đọc hiện cả trên tab trình duyệt
  useEffect(() => {
    document.title = list.unread ? `(${list.unread}) VinaMask` : "VinaMask";
  }, [list.unread]);

  const openItem = (n: AppNotification) => {
    setOpen(false);
    setToasts((prev) => prev.filter((t) => t.id !== n.id));
    if (!n.read_at) {
      const now = new Date().toISOString();
      setList((prev) => ({
        ...prev,
        unread: Math.max(0, prev.unread - 1),
        rows: prev.rows.map((r) =>
          r.id === n.id ? { ...r, read_at: now } : r,
        ),
      }));
      notificationApi
        .markRead(n.id)
        .then(({ unread }) => setList((prev) => ({ ...prev, unread })))
        .catch(() => {});
    }
    // Việc đã bị xóa / thông báo không gắn việc: chỉ đánh dấu đã đọc
    if (n.task_id && n.type !== NOTIFICATION_TYPE.TASK_DELETED)
      setDetailId(n.task_id);
  };
  useSocketEvent<NotificationNewPayload>(
    SOCKET_EVENT.NOTIFICATION_NEW,
    ({ notification, unread }) => {
      setList((prev) => ({
        ...prev,
        unread,
        rows: [
          notification,
          ...prev.rows.filter((r) => r.id !== notification.id),
        ],
      }));
      setToasts((prev) => [notification, ...prev].slice(0, MAX_TOASTS));
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        setToasts((prev) => prev.filter((t) => t.id !== notification.id));
      }, TOAST_MS);
      timers.current.add(timer);
      // openItem chỉ dùng setState dạng hàm nên gọi muộn (khi bấm thông báo) vẫn đúng
      showBrowserNotification(notification, () => openItem(notification));
    },
  );

  // Đã đọc ở tab / thiết bị khác
  useSocketEvent<NotificationReadPayload>(
    SOCKET_EVENT.NOTIFICATION_READ,
    ({ ids, unread }) => {
      const now = new Date().toISOString();
      setList((prev) => ({
        ...prev,
        unread,
        rows: prev.rows.map((r) =>
          !r.read_at && (ids === "all" || ids.includes(r.id))
            ? { ...r, read_at: now }
            : r,
        ),
      }));
    },
  );

  // Bấm ra ngoài hoặc Esc thì đóng
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const enableBrowserNotify = async () =>
    setPermission(await requestBrowserNotify());

  const markAll = () => {
    const now = new Date().toISOString();
    setList((prev) => ({
      ...prev,
      unread: 0,
      rows: prev.rows.map((r) => (r.read_at ? r : { ...r, read_at: now })),
    }));
    notificationApi
      .markAllRead()
      .then(({ unread }) => setList((prev) => ({ ...prev, unread })))
      .catch(() => {});
  };

  const loadMore = async () => {
    const last = list.rows[list.rows.length - 1];
    if (!last || loadingMore || !list.hasMore) return;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const res = await notificationApi.list({ before: last.id });
      setList((prev) => {
        const seen = new Set(prev.rows.map((r) => r.id));
        return {
          ...prev,
          rows: [...prev.rows, ...res.rows.filter((r) => !seen.has(r.id))],
          hasMore: res.has_more,
          unread: res.unread,
        };
      });
    } catch {
      setMoreError(true); // giữ nguyên danh sách, hiện nút "Thử lại"
    } finally {
      setLoadingMore(false);
    }
  };

  // Cuộn gần cuối danh sách thì tự tải thêm (như Messenger), mỗi lần NOTIFICATION_PAGE_SIZE thông báo
  const loadMoreRef = useRef(loadMore);
  useEffect(() => {
    loadMoreRef.current = loadMore;
  });
  useEffect(() => {
    const root = scrollRef.current;
    const el = sentinelRef.current;
    if (!open || !root || !el || !list.hasMore || loadingMore || moreError)
      return;
    const observer = new IntersectionObserver(
      (entries) => entries[0]?.isIntersecting && loadMoreRef.current(),
      { root, rootMargin: "0px 0px 120px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [open, list.hasMore, list.rows.length, loadingMore, moreError]);

  const badge = list.unread > 99 ? "99+" : String(list.unread);

  return (
    <>
      <div ref={boxRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={
            list.unread ? `Thông báo (${list.unread} chưa đọc)` : "Thông báo"
          }
          aria-expanded={open}
          className={`relative flex items-center border border-white/30 px-2.5 py-1.5 hover:bg-white/10 ${
            open ? "bg-white/10" : ""
          }`}
        >
          <BellIcon />
          {list.unread > 0 && (
            <span className="absolute -top-2 -right-2 min-w-5 bg-danger px-1 text-center text-xs leading-5 font-semibold text-white">
              {badge}
            </span>
          )}
        </button>

        {open && (
          <div className="absolute top-full right-0 z-50 mt-2 flex max-h-[min(560px,calc(100svh-90px))] w-[380px] max-w-[calc(100vw-24px)] flex-col border border-line bg-white text-ink shadow-xl max-md:fixed max-md:inset-x-2 max-md:top-[calc(3.75rem+env(safe-area-inset-top))] max-md:mt-0 max-md:max-h-[calc(100svh-9rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] max-md:w-auto max-md:max-w-none">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="text-base font-semibold">Thông báo</span>
              {list.unread > 0 && (
                <button
                  type="button"
                  onClick={markAll}
                  className="text-sm font-semibold text-brand-2 hover:underline"
                >
                  Đánh dấu đã đọc hết
                </button>
              )}
            </div>
            {permission === "default" && (
              <div className="flex items-center gap-3 border-b border-line bg-info-soft px-4 py-2.5 text-sm text-info">
                <span className="flex-1">
                  Nhận thông báo cả khi đang mở tab khác?
                </span>
                <button
                  type="button"
                  onClick={enableBrowserNotify}
                  className="shrink-0 border border-info/40 bg-white px-2.5 py-1 font-semibold hover:bg-info-soft"
                >
                  Bật thông báo
                </button>
              </div>
            )}
            <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
              {list.rows.map((n) => (
                <Item key={n.id} n={n} onOpen={openItem} />
              ))}
              {list.loaded && list.rows.length === 0 && (
                <p className="px-4 py-10 text-center text-sm text-muted">
                  {list.error || "Chưa có thông báo nào"}
                </p>
              )}
              {!list.loaded && (
                <p className="px-4 py-10 text-center text-sm text-muted">
                  Đang tải…
                </p>
              )}
              {list.hasMore && (
                <div
                  ref={sentinelRef}
                  className="flex items-center justify-center gap-2 px-4 py-3 text-sm text-muted"
                >
                  {moreError ? (
                    <>
                      Không tải thêm được.
                      <button
                        type="button"
                        onClick={() => setMoreError(false)}
                        className="font-semibold text-brand-2 hover:underline"
                      >
                        Thử lại
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="size-4 animate-spin rounded-full border-2 border-line border-t-brand-2" />
                      Đang tải…
                    </>
                  )}
                </div>
              )}
              {list.loaded && !list.hasMore && list.rows.length > 0 && (
                <p className="px-4 py-3 text-center text-xs text-muted">
                  Đã hiện hết thông báo
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Popup nhỏ góc dưới khi có thông báo mới (tự ẩn sau vài giây) */}
      {toasts.length > 0 && (
        <div
          className="fixed right-4 bottom-4 z-[60] flex w-[360px] max-w-[calc(100vw-32px)] flex-col gap-2 max-md:inset-x-2 max-md:top-[calc(3.75rem+env(safe-area-inset-top))] max-md:bottom-auto max-md:w-auto max-md:max-w-none"
          role="status"
          aria-live="polite"
        >
          {toasts.map((n) => (
            <div
              key={n.id}
              className="relative border border-line bg-white shadow-xl"
            >
              <Item n={n} onOpen={openItem} compact />
              <button
                type="button"
                onClick={() =>
                  setToasts((prev) => prev.filter((t) => t.id !== n.id))
                }
                aria-label="Đóng"
                className="absolute top-2 right-2 px-1.5 text-base leading-none text-muted hover:text-ink"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      {detailId !== null && (
        <TaskDetailModal
          key={detailId}
          taskId={detailId}
          onClose={() => setDetailId(null)}
        />
      )}
    </>
  );
}
