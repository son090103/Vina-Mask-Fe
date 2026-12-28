import { useEffect, useState, type FormEvent } from "react";
import { ApiError, loginNotice } from "../libs/ajax";
import { useAuth } from "../auth/useAuth";

const inputClass = (invalid: boolean) =>
  `h-12 w-full border bg-white pr-4 pl-12 text-base text-[#082f2c] outline-none transition placeholder:text-[#92a39f] focus:ring-4 disabled:bg-app disabled:text-muted 2xl:h-14 2xl:text-base ${
    invalid
      ? "border-danger focus:border-danger focus:ring-danger/15"
      : "border-line focus:border-brand-2 focus:ring-brand-2/15"
  }`;

const Logo = ({ className, accent }: { className: string; accent: string }) => (
  <svg aria-hidden="true" viewBox="0 0 52 42" className={className}>
    <path fill="currentColor" d="M0 0h12l13 27 6-12 6 12-8 15h-9z" />
    <path fill={accent} d="M29 0h12L29 24l-6-12z" />
  </svg>
);

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  // Lý do vừa bị đăng xuất (vd tài khoản bị khóa)
  const [notice] = useState(() => loginNotice.peek());
  useEffect(() => loginNotice.clear(), []);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const empty: Record<string, string> = {};
    if (!email.trim()) empty.email = "Vui lòng nhập email";
    if (!password) empty.password = "Vui lòng nhập mật khẩu";
    setFieldErrors(empty);
    setError("");
    if (Object.keys(empty).length) return;

    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.errors).length)
        setFieldErrors(err.errors);
      else setError(err instanceof Error ? err.message : "Đăng nhập thất bại");
      setSubmitting(false);
    }
  };

  return (
    <main className="h-svh overflow-hidden bg-white p-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:p-4">
      <section
        className="relative hidden h-full flex-col overflow-hidden bg-[#064c40] px-[8%] py-[6vh] text-white lg:flex"
        style={{
          backgroundImage: "url('/login-landscape.svg')",
          backgroundSize: "cover",
          backgroundPosition: "center bottom",
        }}
      >
        <div className="flex items-center gap-3" aria-label="VinaMask">
          <Logo className="h-9 w-12 text-white" accent="#a4efc1" />
          <span className="text-2xl font-semibold tracking-tight">
            VinaMask
          </span>
        </div>

        <div className="mt-[8vh]">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight xl:text-5xl">
            Theo dõi tiến độ
            <br />
            <span className="text-[#aaf0c3]">của cả nhóm.</span>
          </h2>
          <p className="mt-[2.5vh] text-base leading-relaxed text-white/90 xl:text-lg">
            Giao việc, gia hạn, đánh giá và phê duyệt tại một nơi.
          </p>

          <div className="mt-[5vh] max-w-[400px] border border-white/30 bg-white/15 p-6 shadow-lg shadow-black/5 backdrop-blur-md">
            <div className="flex items-center justify-between gap-4 font-semibold">
              <span className="text-base">Tiến độ công việc</span>
              <span className="text-2xl">75%</span>
            </div>
            <div className="mt-4 h-2 bg-white/25">
              <div className="h-full w-3/4 bg-[#9df1c0]" />
            </div>
            <div className="mt-4 flex items-center gap-2 text-sm">
              <span className="grid size-5 place-items-center bg-[#9df1c0] text-xs font-semibold text-[#075747]">
                ✓
              </span>
              18/24 công việc đã hoàn thành
            </div>
          </div>
        </div>

        <p className="mt-auto text-sm text-white/85">© VinaMask</p>
      </section>

      <section className="flex h-full items-center justify-center overflow-y-auto px-4 lg:px-10">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="w-full max-w-[440px] py-6"
        >
          <div className="mb-8 flex items-center gap-2 text-[#006c56] lg:hidden">
            <Logo className="h-7 w-9" accent="#83dca8" />
            <span className="text-2xl font-semibold tracking-tight">VinaMask</span>
          </div>

          <h1 className="text-3xl leading-tight font-semibold tracking-tight text-[#062e2a] 2xl:text-4xl">
            Đăng nhập
          </h1>
          <p className="mt-2 mb-8 text-base text-[#697f7b] 2xl:text-lg">
            Chào mừng trở lại! Nhập thông tin để tiếp tục.
          </p>

          <div className="mb-5">
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-semibold text-[#062e2a]"
            >
              Email
            </label>
            <div className="relative">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-[#7c918c]"
              >
                <rect x="2.5" y="4.5" width="19" height="15" rx="2" />
                <path d="m3.5 6 8.5 6.5L20.5 6" />
              </svg>
              <input
                id="email"
                type="email"
                autoComplete="username"
                autoFocus
                placeholder="ban@congty.vn"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "email-error" : undefined}
                className={inputClass(Boolean(fieldErrors.email))}
              />
            </div>
            {fieldErrors.email && (
              <p id="email-error" className="mt-1.5 text-sm text-danger">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className="mb-7">
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-semibold text-[#062e2a]"
            >
              Mật khẩu
            </label>
            <div className="relative">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-[#7c918c]"
              >
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3" />
              </svg>
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Nhập mật khẩu"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={
                  fieldErrors.password ? "password-error" : undefined
                }
                className={`${inputClass(Boolean(fieldErrors.password))} pr-14`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-1 grid w-11 place-items-center text-[#7c918c] hover:text-[#006c56] focus-visible:outline-2 focus-visible:outline-[#006c56]"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="size-5"
                >
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                  {showPassword && <path d="M4 20 20 4" />}
                </svg>
              </button>
            </div>
            {fieldErrors.password && (
              <p
                id="password-error"
                className="mt-1.5 text-sm text-danger"
              >
                {fieldErrors.password}
              </p>
            )}
          </div>

          {notice && !error && (
            <p
              role="status"
              className="mb-5 border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn"
            >
              {notice}
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="mb-5 border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex h-12 w-full items-center justify-center gap-3 bg-[#007358] text-base font-semibold text-white shadow-lg shadow-[#007358]/15 transition hover:bg-[#005e49] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007358] disabled:cursor-not-allowed disabled:opacity-70 2xl:h-14 2xl:text-lg"
          >
            {submitting && (
              <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            )}
            {submitting ? "Đang đăng nhập…" : "Đăng nhập"}
            {!submitting && (
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="size-5"
              >
                <path d="M4 12h15m-7-7 7 7-7 7" />
              </svg>
            )}
          </button>
        </form>
      </section>
    </main>
  );
}
