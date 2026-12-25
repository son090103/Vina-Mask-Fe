// Hiện trong lúc kiểm tra phiên đăng nhập (mở lại trang khi còn token)
export default function FullScreenLoader() {
  return (
    <div className="grid h-svh place-items-center bg-app" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3 text-muted">
        <span className="size-8 animate-spin rounded-full border-[3px] border-brand-2/25 border-t-brand-2" />
        <span className="text-sm">Đang tải…</span>
      </div>
    </div>
  );
}
