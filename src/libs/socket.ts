// Kết nối realtime (socket.io) tới api: nhận thông báo + tín hiệu làm mới công việc.
// 1 kết nối dùng chung cả app; AppLayout mở khi đã đăng nhập, đóng khi đăng xuất.
import { io, type Socket } from "socket.io-client";
import { SOCKET_ERROR, SOCKET_EVENT } from "@share/notifications";
import { API_BASE_URL } from "../config/api";
import { refreshTokens, tokenStore } from "./ajax";

let socket: Socket | null = null;
let connectedOnce = false;
const resyncListeners = new Set<() => void>();

// Tạo sẵn (chưa kết nối) để các trang đăng ký sự kiện được bất cứ lúc nào
export function getSocket(): Socket {
  if (socket) return socket;
  const options = {
    autoConnect: false,
    // Mỗi lần (nối lại) lấy access token mới nhất
    auth: (cb: (data: object) => void) => cb({ token: tokenStore.access }),
  };
  socket = API_BASE_URL ? io(API_BASE_URL, options) : io(options);

  // Token hết hạn: làm mới bằng refresh token rồi nối lại (server từ chối thì socket.io không tự nối lại)
  socket.on(
    "connect_error",
    async (err: Error & { data?: { code?: string } }) => {
      if (err.data?.code !== SOCKET_ERROR.TOKEN_INVALID) return;
      if (await refreshTokens()) socket?.connect();
    },
  );
  // Server ngắt vì access token đã hết hạn: làm mới token rồi nối lại
  socket.on(SOCKET_EVENT.SESSION_EXPIRED, async () => {
    if (await refreshTokens()) socket?.connect();
  });
  // Nối lại sau khi rớt mạng / api khởi động lại: có thể đã lỡ sự kiện -> báo các trang tải lại
  socket.on("connect", () => {
    if (connectedOnce) resyncListeners.forEach((fn) => fn());
    connectedOnce = true;
  });
  return socket;
}

export function connectSocket() {
  const s = getSocket();
  if (!s.connected) s.connect();
}

export function disconnectSocket() {
  connectedOnce = false;
  socket?.disconnect();
}

// Đăng ký nhận báo "vừa nối lại" (trả về hàm hủy)
export function onResync(fn: () => void) {
  resyncListeners.add(fn);
  return () => {
    resyncListeners.delete(fn);
  };
}
