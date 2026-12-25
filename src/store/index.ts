import { configureStore } from '@reduxjs/toolkit'
import { authApi } from '../api/auth'
import { setSessionExpiredHandler, tokenStore } from '../libs/ajax'
import authReducer, { sessionCleared, sessionLoaded } from './authSlice'

export const store = configureStore({ reducer: { auth: authReducer } })
export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch

setSessionExpiredHandler(() => store.dispatch(sessionCleared()))

if (tokenStore.access) {
  authApi.me().then((user) => store.dispatch(sessionLoaded(user))).catch(() => {
    tokenStore.clear()
    store.dispatch(sessionCleared())
  })
}
