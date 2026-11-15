import type { ReactNode } from 'react'
import { createContext, useContext, useEffect, useState } from 'react'

import { getMe, login as loginRequest, logout as logoutRequest, type User } from '@/api/auth'
import { ApiError } from '@/api/client'

type AuthContextValue = {
  user: User | null
  isLoading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  updateUser: (user: User) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    getMe()
      .then(setUser)
      .catch((err) => {
        if (!(err instanceof ApiError) || err.status !== 401) {
          console.error(err)
        }
      })
      .finally(() => setIsLoading(false))
  }, [])

  async function login(email: string, password: string) {
    const loggedInUser = await loginRequest({ email, password })
    setUser(loggedInUser)
  }

  async function logout() {
    try {
      await logoutRequest()
    } catch {
      // Best-effort — clear local state regardless
    }
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, updateUser: setUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
