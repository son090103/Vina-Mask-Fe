import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router";
import { ACL_ACTION } from "@share/constants";
import { access_rules, isAllowed } from "@share/rules";
import type { AclAction, AclRole } from "@share/types";
import { useAuth } from "../../auth/useAuth";
import NotificationBell from "../notifications/NotificationBell";
import ProfileModal from "./ProfileModal";

// Biểu tượng tab (thanh dưới đáy trên điện thoại)
const icon = (path: ReactNode) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="size-6"
    aria-hidden="true"
  >
    {path}
  </svg>
);
const ICONS = {
  company: icon(
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18" />
    </>,
  ),
  mine: icon(
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="m9 12 2 2 4-4M9 17h6" />
    </>,
  ),
  evaluation: icon(<path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />),
  members: icon(
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a5.5 5.5 0 0 1 3.5 6" />
    </>,
  ),
  approvals: icon(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 3 3 5-6" />
    </>,
  ),
};

// action: tab chỉ hiện khi các quyền của user có thao tác đó
// roles: tab chỉ hiện khi user có 1 quyền nằm trong danh sách (Share/rules.js)
// short + icon: nhãn ngắn và biểu tượng ở thanh tab dưới đáy (điện thoại)
const TABS: {
  to: string;
  label: string;
  short: string;
  icon: ReactNode;
  action?: AclAction;
  roles?: readonly AclRole[];
}[] = [
  // Không có quyền xem (READ) thì chỉ còn "Công việc của tôi" (api cũng chặn đánh giá)
  {
    to: "/",
    label: "Công việc công ty",
    short: "Công ty",
    icon: ICONS.company,
    action: ACL_ACTION.READ,
  },
  {
    to: "/my-tasks",
    label: "Công việc của tôi",
    short: "Của tôi",
    icon: ICONS.mine,
  },
  {
    to: "/approvals",
    label: "Phê duyệt công việc",
    short: "Duyệt",
    icon: ICONS.approvals,
    roles: access_rules.DATA_PAGES.ADD,
  },
  {
    to: "/evaluation",
    label: "Đánh giá",
    short: "Đánh giá",
    icon: ICONS.evaluation,
    action: ACL_ACTION.READ,
  },
  {
    to: "/members",
    label: "Thành viên",
    short: "Thành viên",
    icon: ICONS.members,
    action: ACL_ACTION.READ,
  },
];

// Thứ tự tab trên máy tính giữ như cũ
const DESKTOP_ORDER = [
  "/",
  "/my-tasks",
  "/evaluation",
  "/members",
  "/approvals",
];

export default function Header() {
  const { user, logout, can } = useAuth();
  const { pathname } = useLocation();
  const [editingProfile, setEditingProfile] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  const tabs = TABS.filter(
    (tab) =>
      (!tab.action || can(tab.action)) &&
      (!tab.roles || isAllowed(user?.acl_roles, tab.roles)),
  );
  const desktopTabs = [...tabs].sort(
    (a, b) => DESKTOP_ORDER.indexOf(a.to) - DESKTOP_ORDER.indexOf(b.to),
  );
  const current =
    tabs.find((t) =>
      t.to === "/" ? pathname === "/" : pathname.startsWith(t.to),
    ) ?? null;
  const initial = user?.full_name.trim().split(/\s+/).at(-1)?.[0] ?? "?";

  return (
    <>
      {/* Máy tính: tab ngang trên nền xanh */}
      <header className="hidden items-end justify-between gap-4 bg-brand px-6 pt-4 md:flex">
        <nav className="flex items-end gap-2 overflow-x-auto">
          {desktopTabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.to === "/"}
              className={({ isActive }) =>
                `inline-flex items-center whitespace-nowrap px-[22px] py-4 text-sm font-semibold transition-colors ${
                  isActive
                    ? "bg-app text-ink"
                    : "text-[#d5e8dc] hover:bg-white/10"
                }`
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>

        {user && (
          <div className="mb-3 flex shrink-0 items-center gap-3 text-sm text-white">
            <NotificationBell />
            <button
              type="button"
              onClick={() => setEditingProfile(true)}
              title="Hồ sơ của tôi / đổi mật khẩu"
              className="bg-white/10 px-3.5 py-1.5 hover:bg-white/20"
            >
              {user.full_name}
            </button>
            <button
              type="button"
              onClick={logout}
              className="border border-white/30 px-3 py-1.5 font-semibold hover:bg-white/10"
            >
              Đăng xuất
            </button>
          </div>
        )}
      </header>

      {/* Điện thoại: thanh trên gọn (tên trang, chuông, tài khoản) */}
      <header className="sticky top-0 z-30 bg-brand pt-[env(safe-area-inset-top)] text-white md:hidden">
        <div className="flex h-14 items-center justify-between gap-3 px-4">
          <h1 className="truncate text-[17px] font-semibold">
            {current?.label ?? "VinaMask"}
          </h1>
          {user && (
            <div className="flex shrink-0 items-center gap-2">
              <NotificationBell />
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Tài khoản"
                className="grid size-9 place-items-center rounded-full bg-white/15 text-base font-semibold active:bg-white/25"
              >
                {initial}
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Điện thoại: thanh tab dưới đáy như app */}
      {user && (
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
          <div
            className="grid h-16"
            style={{
              gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`,
            }}
          >
            {tabs.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.to === "/"}
                className={({ isActive }) =>
                  `flex select-none flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                    isActive ? "text-brand-2" : "text-muted active:text-ink"
                  }`
                }
              >
                {tab.icon}
                <span className="max-w-full truncate px-1">{tab.short}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      )}

      {/* Điện thoại: menu tài khoản trượt từ dưới lên */}
      {menuOpen && user && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/40 md:hidden"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="w-full rounded-t-2xl bg-white pb-[calc(0.75rem+env(safe-area-inset-bottom))] text-ink"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-line" />
            <div className="border-b border-line px-5 py-4">
              <p className="font-semibold">{user.full_name}</p>
              <p className="text-sm text-muted">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setEditingProfile(true);
              }}
              className="block w-full px-5 py-4 text-left text-base active:bg-app"
            >
              Hồ sơ của tôi / đổi mật khẩu
            </button>
            <button
              type="button"
              onClick={logout}
              className="block w-full px-5 py-4 text-left text-base font-semibold text-danger active:bg-app"
            >
              Đăng xuất
            </button>
          </div>
        </div>
      )}

      {editingProfile && user && (
        <ProfileModal
          user={user}
          onClose={() => setEditingProfile(false)}
          onSaved={(message) => {
            setEditingProfile(false);
            setNotice(message);
          }}
        />
      )}
      {notice && (
        <p
          role="status"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-4 z-[60] bg-brand-2 px-4 py-2.5 text-sm font-semibold text-white shadow-xl md:bottom-4"
        >
          {notice}
        </p>
      )}
    </>
  );
}
