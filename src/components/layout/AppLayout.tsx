import { useEffect } from 'react'
import { Outlet } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { connectSocket, disconnectSocket } from '../../libs/socket'
import Header from './Header'

// Khung chung: header + nội dung từng trang. Đã đăng nhập thì mở kết nối realtime (thông báo, làm mới công việc)
export default function AppLayout() {
  const { user } = useAuth()
  const userId = user?.id

  useEffect(() => {
    if (!userId) return
    connectSocket()
    return () => disconnectSocket()
  }, [userId])

  return (
    <div className="min-h-svh">
      <Header />
      <Outlet />
    </div>
  )
}
