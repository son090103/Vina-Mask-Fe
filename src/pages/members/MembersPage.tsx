import { useCallback, useEffect, useRef, useState } from "react";
import { ACL_ACTION, ACL_ROLE } from "@share/constants";
import { access_rules } from "@share/rules";
import { ACL_ROLE_OPTIONS } from "@share/fields_user";
import { isAllowed } from "@share/rules";
import type { AclRole } from "@share/types";
import AclButton from "../../components/acl/AclButton";
import ConfirmModal from "../../components/modals/ConfirmModal";
import SearchBar from "../../components/search/SearchBar";
import { useAuth } from "../../auth/useAuth";
import { memberApi, type Member, type MemberQuery } from "../../api/members";
import MemberModal from "./MemberModal";
import RoleModal from "./RoleModal";
import { ROLE_BADGE, roleText } from "./roles";

const PAGE_SIZE = 20;
const DEFAULT_ACTIVE = "true";

const SORTS = [
  { value: "created_at:desc", label: "Mới thêm trước" },
  { value: "created_at:asc", label: "Cũ nhất trước" },
  { value: "full_name:asc", label: "Tên A → Z" },
  { value: "full_name:desc", label: "Tên Z → A" },
];

const fmtDate = (value: string) =>
  value ? new Date(value).toLocaleDateString("vi-VN") : "";

// Chờ người dùng gõ xong mới tìm
function useDebounced<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export default function MembersPage() {
  const { user, can } = useAuth();
  const isAdmin = isAllowed(user?.acl_roles, [ACL_ROLE.ADMIN]);
  const canEdit = can(ACL_ACTION.EDIT);

  const [search, setSearch] = useState("");
  const keyword = useDebounced(search.trim());
  const [role, setRole] = useState("");
  // Mặc định chỉ hiện người đang hoạt động (người đã khóa: chọn "Đã khóa" / "Tất cả trạng thái")
  const [active, setActive] = useState(DEFAULT_ACTIVE);
  const [sort, setSort] = useState(SORTS[0].value);

  const [rows, setRows] = useState<Member[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [loadedKey, setLoadedKey] = useState("");
  const [notice, setNotice] = useState("");
  const [exporting, setExporting] = useState(false);

  // undefined = modal đóng, null = thêm mới, Member = đang sửa
  const [editing, setEditing] = useState<Member | null | undefined>(undefined);
  // Không xóa thành viên: nghỉ việc thì khóa để giữ lịch sử công việc và người chịu trách nhiệm
  const [toggling, setToggling] = useState<Member | null>(null);
  // Đang chỉnh quyền (popup tick nhiều quyền)
  const [roleEditing, setRoleEditing] = useState<Member | null>(null);
  const [savingLock, setSavingLock] = useState(false);
  const [lockError, setLockError] = useState("");

  const query: MemberQuery = {
    keyword: keyword || undefined,
    acl_role: role || undefined,
    is_active: active || undefined,
    sort,
  };
  const queryKey = JSON.stringify(query);

  // Trang 1: tải lại mỗi khi đổi bộ lọc / sắp xếp (hoặc reload). Đang tải = chưa có kết quả của key hiện tại
  const fetchKey = `${queryKey}#${reloadTick}`;
  const loadingFirst = loadedKey !== fetchKey;
  const loading = loadingFirst || loadingMore;

  useEffect(() => {
    let cancelled = false;
    memberApi
      .list({
        ...(JSON.parse(queryKey) as MemberQuery),
        page: 1,
        limit: PAGE_SIZE,
      })
      .then(
        (data) => {
          if (cancelled) return;
          setRows(data.rows);
          setTotal(data.pagination.total);
          setPage(1);
          setError("");
        },
        (err: unknown) => {
          if (cancelled) return;
          setRows([]);
          setTotal(0);
          setError(
            err instanceof Error ? err.message : "Không tải được danh sách",
          );
        },
      )
      .finally(() => !cancelled && setLoadedKey(fetchKey));
    return () => {
      cancelled = true;
    };
  }, [queryKey, fetchKey]);

  const keyRef = useRef(fetchKey);
  useEffect(() => {
    keyRef.current = fetchKey;
  });

  // Trang tiếp theo (bỏ kết quả nếu bộ lọc đã đổi trong lúc chờ)
  const loadMore = useCallback(async () => {
    setLoadingMore(true);
    setError("");
    try {
      const data = await memberApi.list({
        ...(JSON.parse(queryKey) as MemberQuery),
        page: page + 1,
        limit: PAGE_SIZE,
      });
      if (keyRef.current !== fetchKey) return;
      setRows((prev) => [
        ...prev,
        ...data.rows.filter((r) => !prev.some((p) => p.id === r.id)),
      ]);
      setTotal(data.pagination.total);
      setPage(page + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tải được danh sách");
    } finally {
      setLoadingMore(false);
    }
  }, [queryKey, fetchKey, page]);
  const reload = () => setReloadTick((t) => t + 1);

  // Cuộn tới cuối bảng thì tự tải tiếp
  const hasMore = rows.length < total;
  const bottomRef = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    const el = bottomRef.current;
    if (!el || !hasMore || loading || error) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && void loadMore(),
      { rootMargin: "0px 0px 120px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loading, error, loadMore]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  const onRolesSaved = (member: Member) => {
    setRoleEditing(null);
    setNotice(`Đã cập nhật quyền của ${member.full_name}`);
    // Đang lọc theo quyền mà dòng không còn khớp thì bỏ khỏi bảng
    const stillMatch =
      !role ||
      (role === ACL_ROLE.NONE
        ? member.acl_roles.length === 0
        : member.acl_roles.includes(role as AclRole));
    if (stillMatch) {
      setRows((prev) => prev.map((m) => (m.id === member.id ? member : m)));
    } else {
      setRows((prev) => prev.filter((m) => m.id !== member.id));
      setTotal((t) => Math.max(0, t - 1));
    }
  };

  const onSaved = (member: Member, created: boolean) => {
    setEditing(undefined);
    if (created) {
      setNotice(`Đã thêm thành viên ${member.full_name}`);
      reload(); // tải lại để đúng thứ tự sắp xếp và bộ lọc
    } else {
      setNotice(`Đã cập nhật ${member.full_name}`);
      setRows((prev) => prev.map((m) => (m.id === member.id ? member : m)));
    }
  };

  const confirmToggleLock = async () => {
    if (!toggling) return;
    const { id, full_name, is_active } = toggling;
    setSavingLock(true);
    setLockError("");
    try {
      const saved = await memberApi.update(id, { is_active: !is_active });
      // Đang lọc theo trạng thái mà dòng không còn khớp thì bỏ khỏi bảng
      if (active && String(saved.is_active) !== active) {
        setRows((prev) => prev.filter((m) => m.id !== id));
        setTotal((t) => Math.max(0, t - 1));
      } else {
        setRows((prev) => prev.map((m) => (m.id === id ? saved : m)));
      }
      setNotice(
        saved.is_active
          ? `Đã mở khóa ${full_name}`
          : `Đã khóa tài khoản ${full_name}`,
      );
      setToggling(null);
    } catch (err) {
      setLockError(err instanceof Error ? err.message : "Lưu thất bại");
    } finally {
      setSavingLock(false);
    }
  };

  const exportExcel = async () => {
    setExporting(true);
    try {
      await memberApi.exportExcel(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xuất file thất bại");
    } finally {
      setExporting(false);
    }
  };

  const filtered = Boolean(keyword || role || active !== DEFAULT_ACTIVE);
  const resetFilters = () => {
    setSearch("");
    setRole("");
    setActive(DEFAULT_ACTIVE);
  };

  const th = "px-4 py-3 text-left text-sm font-semibold text-[#5e7167]";
  const td = "border-t border-[#e5eae7] px-4 py-3 text-sm text-[#263b31]";
  const select =
    "border border-[#d9e1dc] bg-white px-3 py-1.5 text-sm text-[#263b31] outline-none focus:border-[#18794e] max-md:min-w-[40%] max-md:flex-1";
  const btnLine =
    "border border-[#d9e1dc] bg-white px-4 py-[9px] text-sm font-semibold hover:border-[#18794e] hover:bg-[#eaf5ee]";

  return (
    <main className="min-h-[calc(100svh-75px)] bg-[#f1f8f4] px-3 pt-4 pb-6 md:px-6 md:pb-10">
      <div className="mb-[18px] flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-[#173c2d] md:text-2xl">
          Thành viên ({total})
        </h1>
        <div className="flex gap-2">
          <AclButton
            action={ACL_ACTION.EXPORT}
            onClick={exportExcel}
            disabled={exporting || total === 0}
            className={`${btnLine} disabled:opacity-60`}
          >
            {exporting ? "Đang xuất…" : "⬇ Xuất Excel"}
          </AclButton>
          {/* Thêm thành viên: chỉ ADMIN, OPERATOR (Share/rules.js SETTINGS_PAGES.ADD) */}
          <AclButton
            action={ACL_ACTION.ADD}
            roles={access_rules.SETTINGS_PAGES.ADD}
            onClick={() => setEditing(null)}
            className="bg-[#18794e] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#126640]"
          >
            + Thêm thành viên
          </AclButton>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Tìm theo tên hoặc email…"
          className="w-full sm:w-72"
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className={select}
          aria-label="Lọc theo quyền"
        >
          <option value="">Tất cả quyền</option>
          {ACL_ROLE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {ROLE_BADGE[o.value as AclRole].label}
            </option>
          ))}
        </select>
        <select
          value={active}
          onChange={(e) => setActive(e.target.value)}
          className={select}
          aria-label="Lọc theo trạng thái"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="true">Đang hoạt động</option>
          <option value="false">Đã khóa</option>
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className={select}
          aria-label="Sắp xếp"
        >
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        {filtered && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-sm font-semibold text-[#18794e] hover:underline"
          >
            Bỏ lọc
          </button>
        )}
      </div>

      {notice && (
        <p
          role="status"
          className="mb-3 bg-[#e1f4e9] px-4 py-2 text-sm font-semibold text-[#18794e]"
        >
          {notice}
        </p>
      )}

      <div className="overflow-x-auto border border-[#e0ebe4] bg-white">
        <table className="m-cards w-full min-w-[850px] border-collapse">
          <thead className="bg-[#e0f0e7]">
            <tr>
              <th className={th}>Họ và tên</th>
              <th className={th}>Chức vụ</th>
              <th className={th}>Email</th>
              <th className={th}>Quyền</th>
              <th className={th}>Trạng thái</th>
              <th className={th}>Ngày tạo</th>
              <th className={th}></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => {
              const isSelf = m.id === user?.id;
              // Tài khoản Quản trị: chỉ Quản trị khác mới sửa / khóa / đổi quyền được (api cũng chặn)
              const adminLocked =
                !isAdmin && m.acl_roles.includes(ACL_ROLE.ADMIN as AclRole);
              // Tự đổi quyền của mình không được (api cũng chặn)
              const roleEditable = canEdit && !isSelf && !adminLocked;
              const badges = m.acl_roles.length
                ? m.acl_roles
                : [ACL_ROLE.NONE as AclRole];
              return (
                <tr key={m.id} className="hover:bg-[#f7fbf8]">
                  <td className={`${td} m-full font-semibold`}>
                    {m.full_name}
                    {isSelf && (
                      <span className="ml-2 bg-[#e6effc] px-2 py-0.5 text-xs font-semibold text-[#1d4ed8]">
                        Bạn
                      </span>
                    )}
                  </td>
                  <td data-label="Chức vụ" className={td}>
                    {m.job_title || "–"}
                  </td>
                  <td data-label="Email" className={`${td} m-full break-all`}>
                    {m.email}
                  </td>
                  <td data-label="Quyền" className={td}>
                    <button
                      type="button"
                      disabled={!roleEditable}
                      onClick={() => setRoleEditing(m)}
                      title={
                        roleEditable
                          ? "Bấm để chỉnh quyền"
                          : isSelf
                            ? "Không thể tự đổi quyền của chính mình"
                            : adminLocked
                              ? "Chỉ Quản trị mới sửa được tài khoản Quản trị"
                              : badges.map(roleText).join("; ")
                      }
                      className={`group flex flex-wrap items-center gap-1 text-left ${
                        roleEditable ? "cursor-pointer" : "cursor-default"
                      }`}
                    >
                      {badges.map((r) => (
                        <span
                          key={r}
                          className={`inline-block px-2.5 py-1 text-sm font-semibold ${ROLE_BADGE[r].className}`}
                        >
                          {ROLE_BADGE[r].label}
                        </span>
                      ))}
                      {roleEditable && (
                        <span className="px-1 text-sm text-[#9aa59f] group-hover:text-[#18794e]">
                          ✎
                        </span>
                      )}
                    </button>
                  </td>
                  <td data-label="Trạng thái" className={td}>
                    {m.is_active ? (
                      <span className="text-sm font-semibold text-[#18794e]">
                        ● Đang hoạt động
                      </span>
                    ) : (
                      <span className="text-sm font-semibold text-[#9aa59f]">
                        ● Đã khóa
                      </span>
                    )}
                  </td>
                  <td
                    data-label="Ngày tạo"
                    className={`${td} text-sm text-[#64736a]`}
                  >
                    {fmtDate(m.created_at)}
                  </td>
                  <td className={`${td} m-full whitespace-nowrap text-right`}>
                    {!adminLocked && (
                      <AclButton
                        action={ACL_ACTION.EDIT}
                        onClick={() => setEditing(m)}
                        className={btnLine}
                      >
                        Sửa
                      </AclButton>
                    )}
                    {!isSelf && !adminLocked && (
                      <AclButton
                        action={ACL_ACTION.EDIT}
                        onClick={() => {
                          setLockError("");
                          setToggling(m);
                        }}
                        className={
                          m.is_active
                            ? "ml-2 border border-[#f1d4d4] bg-white px-4 py-[9px] text-sm font-semibold text-[#b42318] hover:border-[#b42318] hover:bg-[#fdf1f1]"
                            : "ml-2 border border-[#cfe6d8] bg-white px-4 py-[9px] text-sm font-semibold text-[#18794e] hover:border-[#18794e] hover:bg-[#eaf5ee]"
                        }
                      >
                        {m.is_active ? "🔒 Khóa" : "🔓 Mở khóa"}
                      </AclButton>
                    )}
                  </td>
                </tr>
              );
            })}

            {!loading && !error && rows.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className={`${td} py-10 text-center text-[#64736a]`}
                >
                  {filtered
                    ? "Không có thành viên nào khớp bộ lọc"
                    : "Chưa có thành viên nào"}
                </td>
              </tr>
            )}

            {(loading || hasMore || error) && (
              <tr ref={bottomRef}>
                <td
                  colSpan={7}
                  className={`${td} py-5 text-center text-sm text-[#64736a]`}
                >
                  {error ? (
                    <span className="text-[#b42318]">
                      {error}{" "}
                      <button
                        type="button"
                        onClick={() =>
                          rows.length ? void loadMore() : reload()
                        }
                        className="font-semibold underline"
                      >
                        Thử lại
                      </button>
                    </span>
                  ) : loading ? (
                    "Đang tải…"
                  ) : (
                    `Cuộn xuống để xem thêm (${rows.length}/${total})`
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editing !== undefined && (
        <MemberModal
          key={editing?.id ?? "new"}
          member={editing}
          isSelf={editing?.id === user?.id}
          canGrantAdmin={isAdmin}
          onSaved={onSaved}
          onClose={() => setEditing(undefined)}
        />
      )}

      {roleEditing && (
        <RoleModal
          key={roleEditing.id}
          member={roleEditing}
          canGrantAdmin={isAdmin}
          onSaved={onRolesSaved}
          onClose={() => setRoleEditing(null)}
        />
      )}

      {toggling && (
        <ConfirmModal
          title={toggling.is_active ? "Khóa tài khoản" : "Mở khóa tài khoản"}
          danger={toggling.is_active}
          loading={savingLock}
          confirmLabel={toggling.is_active ? "Khóa tài khoản" : "Mở khóa"}
          message={
            <>
              {toggling.is_active ? (
                <>
                  Khóa <b>{toggling.full_name}</b> ({toggling.email})? Người này
                  sẽ bị đăng xuất và không đăng nhập được nữa, cũng không được
                  giao việc mới. Toàn bộ công việc và lịch sử của họ vẫn được
                  giữ nguyên để tra cứu người chịu trách nhiệm.
                </>
              ) : (
                <>
                  Mở khóa <b>{toggling.full_name}</b> ({toggling.email})? Người
                  này sẽ đăng nhập lại được với mật khẩu cũ.
                </>
              )}
              {lockError && (
                <p className="mt-3 text-sm font-semibold text-[#b42318]">
                  {lockError}
                </p>
              )}
            </>
          }
          onConfirm={confirmToggleLock}
          onClose={() => setToggling(null)}
        />
      )}
    </main>
  );
}
