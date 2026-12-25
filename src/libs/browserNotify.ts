// Thông báo của trình duyệt / hệ điều hành khi tab VinaMask không được xem (đang ở tab khác, thu nhỏ).
// Cần người dùng cho phép 1 lần; chỉ chạy trên https hoặc localhost.
export type BrowserNotifyPermission = NotificationPermission | "unsupported";

const supported = () =>
  typeof window !== "undefined" &&
  "Notification" in window &&
  window.isSecureContext;

export const browserNotifyPermission = (): BrowserNotifyPermission =>
  supported() ? Notification.permission : "unsupported";

export const requestBrowserNotify =
  async (): Promise<BrowserNotifyPermission> =>
    supported() ? Notification.requestPermission() : "unsupported";

// tag theo id: nhiều tab cùng mở thì trình duyệt chỉ hiện 1 thông báo
export function showBrowserNotification(
  n: { id: number; title: string; body: string | null },
  onClick: () => void,
) {
  if (!supported() || Notification.permission !== "granted" || !document.hidden)
    return;
  try {
    const notice = new Notification(n.title, {
      body: n.body ?? undefined,
      tag: `vinamask-${n.id}`,
      icon: "/favicon.svg",
    });
    notice.onclick = () => {
      window.focus();
      onClick();
      notice.close();
    };
  } catch {
    // Một số trình duyệt (vd Chrome Android) không cho tạo trực tiếp: bỏ qua, vẫn còn chuông trong app
  }
}
