import { Navigate, Outlet, useLocation } from "react-router";
import { isAllowed } from "@share/rules";
import type { AclAction, AclRole } from "@share/types";
import { useAuth } from "../../auth/useAuth";
import ForbiddenPage from "../../pages/ForbiddenPage";
import FullScreenLoader from "./FullScreenLoader";

type Props = {
  // Có action thì các quyền của user phải có thao tác đó mới vào được
  action?: AclAction;
  // Có roles thì user phải có 1 quyền nằm trong danh sách (vd access_rules.DATA_PAGES.ADD)
  roles?: readonly AclRole[];
};

// Chặn route cần đăng nhập (và quyền ACL nếu có action)
// <Route element={<ProtectedRoute />}> ... </Route>
// <Route element={<ProtectedRoute action={ACL_ACTION.READ} />}> ... </Route>
export default function ProtectedRoute({ action, roles }: Props) {
  const { user, loading, can } = useAuth();
  const location = useLocation();

  if (loading) return <FullScreenLoader />;

  if (!user) {
    // Nhớ trang đang định vào để đăng nhập xong quay lại
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (action && !can(action)) return <ForbiddenPage />;
  if (roles && !isAllowed(user.acl_roles, roles)) return <ForbiddenPage />;

  return <Outlet />;
}
