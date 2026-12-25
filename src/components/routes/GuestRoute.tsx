import { Navigate, Outlet, useLocation, type Location } from "react-router";
import { useAuth } from "../../auth/useAuth";
import FullScreenLoader from "./FullScreenLoader";

export default function GuestRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullScreenLoader />;

  if (user) {
    const from = (location.state as { from?: Location } | null)?.from;
    const to = from ? `${from.pathname}${from.search}${from.hash}` : "/";
    return <Navigate to={to === "/login" ? "/" : to} replace />;
  }

  return <Outlet />;
}
