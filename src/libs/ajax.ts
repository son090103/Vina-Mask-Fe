// Gọi API kèm access token. Access token hết hạn (401) thì tự làm mới bằng refresh token rồi gọi lại.
import { API, apiUrl } from '../config/api'

const ACCESS_KEY = 'vinamask.accessToken'
const REFRESH_KEY = 'vinamask.refreshToken'

export const tokenStore = {
  get access() {
    return localStorage.getItem(ACCESS_KEY)
  },
  get refresh() {
    return localStorage.getItem(REFRESH_KEY)
  },
  save(accessToken: string, refreshToken: string) {
    localStorage.setItem(ACCESS_KEY, accessToken)
    localStorage.setItem(REFRESH_KEY, refreshToken)
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
  },
}

// Thông báo hiện ở trang đăng nhập sau khi bị buộc đăng xuất (vd tài khoản bị khóa), đọc 1 lần
const LOGIN_NOTICE_KEY = 'vinamask.loginNotice'
export const loginNotice = {
  set(message: string) {
    sessionStorage.setItem(LOGIN_NOTICE_KEY, message)
  },
  peek() {
    return sessionStorage.getItem(LOGIN_NOTICE_KEY) ?? ''
  },
  clear() {
    sessionStorage.removeItem(LOGIN_NOTICE_KEY)
  },
}

export class ApiError extends Error {
  status: number
  errors: Record<string, string> // lỗi theo từng field do api trả về (400), vd { email: "..." }
  constructor(status: number, message: string, errors: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

// Gọi khi phiên đăng nhập hết hạn hẳn (refresh cũng thất bại), AuthProvider gán hàm này
let onSessionExpired: () => void = () => {}
export const setSessionExpiredHandler = (handler: () => void) => {
  onSessionExpired = handler
}

type ApiResponse<T> = { success: boolean; data?: T; message?: string; errors?: Record<string, string> }

const send = async (path: string, init: RequestInit, token: string | null) => {
  try {
    return await fetch(apiUrl(path), {
      ...init,
      headers: {
        // FormData (gửi tệp): để trình duyệt tự đặt multipart/form-data kèm boundary
        ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    })
  } catch {
    throw new ApiError(0, 'Không kết nối được máy chủ')
  }
}

// Refresh token xoay vòng (dùng 1 lần): mỗi lần làm mới api trả cặp token mới, token cũ bị thu hồi.
// startedWith: refresh token lúc bắt đầu chờ; tab khác đã làm mới trước (token đã đổi) thì dùng luôn token mới
const doRefresh = async (startedWith: string | null) => {
  const refreshToken = tokenStore.refresh
  if (!refreshToken) return false
  if (refreshToken !== startedWith) return true
  const res = await send(API.AUTH.REFRESH, { method: 'POST', body: JSON.stringify({ refreshToken }) }, null)
  if (!res.ok) return false
  const body = (await res.json()) as ApiResponse<{ accessToken: string; refreshToken: string }>
  if (!body.data) return false
  tokenStore.save(body.data.accessToken, body.data.refreshToken)
  return true
}

// Nhiều request cùng hết hạn một lúc thì chỉ làm mới token một lần (trong tab: dùng chung promise;
// giữa các tab: khóa Web Locks, tab sau đợi tab trước làm mới xong rồi dùng token mới)
let refreshing: Promise<boolean> | null = null
export const refreshTokens = () => {
  refreshing ??= (async () => {
    const startedWith = tokenStore.refresh
    if (typeof navigator !== 'undefined' && navigator.locks) {
      return navigator.locks.request('vinamask-token-refresh', () => doRefresh(startedWith))
    }
    return doRefresh(startedWith)
  })()
    .catch(() => false)
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

// Gửi request, access token hết hạn thì làm mới rồi gửi lại 1 lần
async function request(path: string, init: RequestInit = {}) {
  let res = await send(path, init, tokenStore.access)

  // Không tự làm mới cho chính login/refresh (401 ở đó là sai mật khẩu / refresh hết hạn)
  const isAuthCall = path === API.AUTH.LOGIN || path === API.AUTH.REFRESH
  if (res.status === 401 && tokenStore.refresh && !isAuthCall) {
    if (await refreshTokens()) {
      res = await send(path, init, tokenStore.access)
    } else {
      tokenStore.clear()
      onSessionExpired()
    }
  }

  return res
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await request(path, init)
  const body = (await res.json().catch(() => ({}))) as ApiResponse<T>
  if (!res.ok || !body.success) {
    throw new ApiError(res.status, body.message || 'Không kết nối được máy chủ', body.errors)
  }
  return body.data as T
}

// Tải tệp có kèm token (thẻ <a href> không gửi được Authorization) rồi lưu với tên gốc
export async function download(path: string, fileName: string) {
  const res = await request(path)
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as ApiResponse<unknown>
    throw new ApiError(res.status, body.message || 'Không tải được tệp')
  }
  const url = URL.createObjectURL(await res.blob())
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
