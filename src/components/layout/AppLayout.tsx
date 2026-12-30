import { useEffect } from 'react'
import { useDispatch } from 'react-redux'
import { Outlet } from 'react-router'
import { SOCKET_EVENT } from '@share/notifications'
import { useAuth } from '../../auth/useAuth'
import { useSocketEvent } from '../../hooks/useSocketEvent'
import { loginNotice, tokenStore } from '../../libs/ajax'
import { connectSocket, disconnectSocket } from '../../libs/socket'
import type { AppDispatch } from '../../store'
import { sessionCleared } from '../../store/authSlice'
import Header from './Header'

// Khung chung: header + nội dung từng trang. Đã đăng nhập thì mở kết nối realtime (thông báo, làm mới công việc)
export default function AppLayout() {
  const { user } = useAuth()
  const dispatch = useDispatch<AppDispatch>()
  const userId = user?.id

  // Quản trị vừa khóa tài khoản này: đăng xuất ngay ở mọi tab, trang đăng nhập hiện lý do
  useSocketEvent<{ message?: string }>(SOCKET_EVENT.ACCOUNT_LOCKED, (payload) => {
    loginNotice.set(payload?.message || 'Tài khoản của bạn đã bị khóa')
    tokenStore.clear()
    dispatch(sessionCleared())
  })

  useEffect(() => {
    if (!userId) return
    connectSocket()
    return () => disconnectSocket()
  }, [userId])

  return (
    <div className="pb-bottom-nav min-h-svh">
      <Header />
      <Outlet />
    </div>
  )
}
