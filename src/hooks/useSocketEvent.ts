import { useEffect, useRef } from "react";
import { SOCKET_EVENT } from "@share/notifications";
import { getSocket, onResync } from "../libs/socket";

export type TaskChangedPayload = {
  id: number;
  action: string;
  actor_id: number;
};

// Nghe 1 sự kiện socket; handler luôn là bản mới nhất (không phải đăng ký lại mỗi lần render)
export function useSocketEvent<T>(
  event: string,
  handler: (payload: T) => void,
) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    const socket = getSocket();
    const listener = (payload: T) => ref.current(payload);
    socket.on(event, listener);
    return () => {
      socket.off(event, listener);
    };
  }, [event]);
}

// Ai đó đổi công việc (hoặc vừa nối lại mạng) -> gọi refresh, gộp nhiều sự kiện liền nhau thành 1 lần
export function useLiveTasks(refresh: () => void, delay = 400) {
  const ref = useRef(refresh);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    ref.current = refresh;
  });
  useEffect(() => {
    const socket = getSocket();
    const schedule = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => ref.current(), delay);
    };
    socket.on(SOCKET_EVENT.TASK_CHANGED, schedule);
    const offResync = onResync(schedule);
    return () => {
      clearTimeout(timer.current);
      socket.off(SOCKET_EVENT.TASK_CHANGED, schedule);
      offResync();
    };
  }, [delay]);
}
