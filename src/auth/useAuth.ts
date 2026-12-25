import { useCallback } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { canDo } from '@share/constants'
import type { AclAction } from '@share/types'
import { authApi } from '../api/auth'
import { tokenStore } from '../libs/ajax'
import type { AppDispatch, RootState } from '../store'
import { sessionCleared, sessionLoaded } from '../store/authSlice'

export function useAuth() {
  const dispatch = useDispatch<AppDispatch>()
  const { user, loading } = useSelector((state: RootState) => state.auth)

  const login = useCallback(async (email: string, password: string) => {
    await authApi.login(email, password)
    try {
      dispatch(sessionLoaded(await authApi.me()))
    } catch (error) {
      tokenStore.clear()
      throw error
    }
  }, [dispatch])

  const logout = useCallback(() => {
    dispatch(sessionCleared())
    authApi.logout().catch(() => {})
  }, [dispatch])

  const can = useCallback(
    (...actions: AclAction[]) => canDo(user?.acl_roles, ...actions),
    [user],
  )

  return { user, loading, login, logout, can }
}
