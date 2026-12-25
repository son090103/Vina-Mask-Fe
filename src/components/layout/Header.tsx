import { useEffect, useState } from "react";
import { NavLink } from "react-router";
import { ACL_ACTION } from "@share/constants";
import { access_rules, isAllowed } from "@share/rules";
import type { AclAction, AclRole } from "@share/types";
import { useAuth } from "../../auth/useAuth";
import NotificationBell from "../notifications/NotificationBell";
import ProfileModal from "./ProfileModal";

// action: tab chỉ hiện khi các quyền của user có thao tác đó
// roles: tab chỉ hiện khi user có 1 quyền nằm trong danh sách (Share/rules.js)
const TABS: {
  to: string;
  label: string;
  action?: AclAction;
  roles?: readonly AclRole[];
}[] = [
  // Không có quyền xem (READ) thì chỉ còn "Công việc của tôi" (api cũng chặn đánh giá)
  { to: "/", label: "Công việc công ty", action: ACL_ACTION.READ },
  { to: "/my-tasks", label: "Công việc của tôi" },
  { to: "/evaluation", label: "Đánh giá", action: ACL_ACTION.READ },
  { to: "/members", label: "Thành viên", action: ACL_ACTION.READ },
  {
    to: "/approvals",
    label: "Phê duyệt công việc",
    roles: access_rules.DATA_PAGES.ADD,
  },
];

export default function Header() {
  const { user, logout, can } = useAuth();
  const [editingProfile, setEditingProfile] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  return (
    <header className="flex items-end justify-between gap-4 bg-brand px-3 pt-3 md:px-6 md:pt-4">
      <nav className="flex items-end gap-1 overflow-x-auto md:gap-2">
        {TABS.filter(
          (tab) =>
            (!tab.action || can(tab.action)) &&
            (!tab.roles || isAllowed(user?.acl_roles, tab.roles)),
        ).map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === "/"}
            className={({ isActive }) =>
              `inline-flex items-center whitespace-nowrap px-3 py-3 text-xs font-semibold transition-colors md:px-[22px] md:py-4 md:text-sm ${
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
            className="hidden bg-white/10 px-3.5 py-1.5 hover:bg-white/20 sm:inline"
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
          className="fixed bottom-4 left-4 z-[60] bg-brand-2 px-4 py-2.5 text-sm font-semibold text-white shadow-xl"
        >
          {notice}
        </p>
      )}
    </header>
  );
}
