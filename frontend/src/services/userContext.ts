import { createContext, useContext } from 'react'
import type { User } from './api'

export interface UserState {
  user: User
  setUser: (user: User | null) => void
}

export const UserContext = createContext<UserState | null>(null)

export function useUser(): UserState {
  const state = useContext(UserContext)
  if (!state) throw new Error('useUser phải nằm trong phần đã đăng nhập')
  return state
}
