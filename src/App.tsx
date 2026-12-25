import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { useAuth } from "./auth/useAuth";
import { ACL_ACTION } from "@share/constants";
import { access_rules } from "@share/rules";
import AppLayout from "./components/layout/AppLayout";
import GuestRoute from "./components/routes/GuestRoute";
import ProtectedRoute from "./components/routes/ProtectedRoute";
import LoginPage from "./pages/LoginPage";
import MembersPage from "./pages/members/MembersPage";
import ApprovalsPage from "./pages/approvals/ApprovalsPage";
import EvaluationPage from "./pages/evaluation/EvaluationPage";
import TasksPage from "./pages/tasks/TasksPage";
import MyTasksPage from "./pages/tasks/MyTasksPage";

// Trang chủ: có quyền xem -> Công việc công ty; không có quyền nào -> Công việc của tôi
function HomePage() {
  const { can } = useAuth();
  return can(ACL_ACTION.READ) ? (
    <TasksPage />
  ) : (
    <Navigate to="/my-tasks" replace />
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Chỉ cho người chưa đăng nhập */}
        <Route element={<GuestRoute />}>
          <Route path="login" element={<LoginPage />} />
        </Route>

        {/* Phải đăng nhập */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<HomePage />} />
            <Route path="my-tasks" element={<MyTasksPage />} />
            {/* Đánh giá: phải có quyền xem (READ), giống api */}
            <Route element={<ProtectedRoute action={ACL_ACTION.READ} />}>
              <Route path="evaluation" element={<EvaluationPage />} />
            </Route>

            {/* Phê duyệt: cùng quyền với giao việc */}
            <Route
              element={<ProtectedRoute roles={access_rules.DATA_PAGES.ADD} />}
            >
              <Route path="approvals" element={<ApprovalsPage />} />
            </Route>

            {/* Phải có quyền READ (acl_role) */}
            <Route element={<ProtectedRoute action={ACL_ACTION.READ} />}>
              <Route path="members" element={<MembersPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
