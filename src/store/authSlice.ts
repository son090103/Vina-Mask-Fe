import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { Me } from '../api/auth'
import { tokenStore } from '../libs/ajax'

type AuthState = { user: Me | null; loading: boolean }
const initialState: AuthState = { user: null, loading: Boolean(tokenStore.access) }

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    sessionLoaded(state, action: PayloadAction<Me>) {
      state.user = action.payload
      state.loading = false
    },
    sessionCleared(state) {
      state.user = null
      state.loading = false
    },
  },
})

export const { sessionLoaded, sessionCleared } = authSlice.actions
export default authSlice.reducer
