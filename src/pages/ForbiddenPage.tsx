import { Link } from "react-router";

// Đã đăng nhập nhưng không có quyền xem trang (ACL)
export default function ForbiddenPage() {
  return (
    <main className="grid place-items-center px-4 py-20 text-center">
      <div className="max-w-md">
        <p className="text-6xl font-semibold text-brand-2">403</p>
        <h1 className="mt-3 text-2xl font-semibold text-ink">Bạn không có quyền xem trang này</h1>
        <p className="mt-2 text-muted">
          Liên hệ trưởng nhóm để được cấp quyền nếu bạn cần dùng chức năng này.
        </p>
        <Link
          to="/"
          className="mt-6 inline-block bg-brand-2 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand"
        >
          Về trang Công việc
        </Link>
      </div>
    </main>
  );
}
