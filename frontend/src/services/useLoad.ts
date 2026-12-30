import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage } from './apiClient'

/** Tải dữ liệu khi mở trang. `load` phải ổn định giữa các lần render (hàm của `api` hoặc useCallback). */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    load().then(
      (value) => {
        if (current) setData(value)
      },
      (reason) => {
        if (current) setError(getErrorMessage(reason))
      },
    )
    return () => {
      current = false
    }
  }, [load, attempt])

  const reload = useCallback(() => {
    setError('')
    setAttempt((n) => n + 1)
  }, [])
  return { data, setData, error, reload }
}
