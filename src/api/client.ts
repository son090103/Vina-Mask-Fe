// Gọi API kèm access token. Access token hết hạn (401) thì tự làm mới bằng refresh token rồi gọi lại.

const ACCESS_KEY = "vinamask.accessToken";
const REFRESH_KEY = "vinamask.refreshToken";

export const tokenStore = {
  get access() {
    return localStorage.getItem(ACCESS_KEY);
  },
  get refresh() {
    return localStorage.getItem(REFRESH_KEY);
  },
  save(accessToken: string, refreshToken: string) {
    localStorage.setItem(ACCESS_KEY, accessToken);
    localStorage.setItem(REFRESH_KEY, refreshToken);
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

export class ApiError extends Error {
  status: number;
  errors: Record<string, string>; // lỗi theo từng field do api trả về (400), vd { email: "..." }
  constructor(
    status: number,
    message: string,
    errors: Record<string, string> = {},
  ) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

// Gọi khi phiên đăng nhập hết hạn hẳn (refresh cũng thất bại), AuthProvider gán hàm này
let onSessionExpired: () => void = () => {};
export const setSessionExpiredHandler = (handler: () => void) => {
  onSessionExpired = handler;
};

type ApiResponse<T> = {
  success: boolean;
  data?: T;
  message?: string;
  errors?: Record<string, string>;
};

const send = (path: string, init: RequestInit, token: string | null) =>
  fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

// Nhiều request cùng hết hạn một lúc thì chỉ làm mới token một lần
let refreshing: Promise<boolean> | null = null;
const refreshTokens = () => {
  refreshing ??= (async () => {
    const refreshToken = tokenStore.refresh;
    if (!refreshToken) return false;
    const res = await send(
      "/api/auth/refresh",
      { method: "POST", body: JSON.stringify({ refreshToken }) },
      null,
    );
    if (!res.ok) return false;
    const body = (await res.json()) as ApiResponse<{
      accessToken: string;
      refreshToken: string;
    }>;
    if (!body.data) return false;
    tokenStore.save(body.data.accessToken, body.data.refreshToken);
    return true;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
};

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res = await send(path, init, tokenStore.access);

  const isAuthCall = path === "/api/auth/login" || path === "/api/auth/refresh";
  if (res.status === 401 && tokenStore.refresh && !isAuthCall) {
    if (await refreshTokens()) {
      res = await send(path, init, tokenStore.access);
    } else {
      tokenStore.clear();
      onSessionExpired();
    }
  }

  const body = (await res.json().catch(() => ({}))) as ApiResponse<T>;
  if (!res.ok || !body.success) {
    throw new ApiError(
      res.status,
      body.message || "Không kết nối được máy chủ",
      body.errors,
    );
  }
  return body.data as T;
}
