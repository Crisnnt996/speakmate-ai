import axios from 'axios'

export const apiClient = axios.create({ baseURL: '/api/v1', timeout: 15_000 })

interface ApiError {
  error?: { code?: string; message?: string }
}

/** Lấy thông báo dễ hiểu từ lỗi backend hoặc lỗi thông thường. */
export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiError>(error)) {
    if (error.code === 'ECONNABORTED') return 'Máy chủ phản hồi quá lâu. Hãy thử lại.'
    return error.response?.data?.error?.message ?? 'Không kết nối được máy chủ. Hãy thử lại.'
  }
  return error instanceof Error ? error.message : 'Đã có lỗi. Hãy thử lại.'
}

export function getErrorCode(error: unknown): string | undefined {
  return axios.isAxiosError<ApiError>(error) ? error.response?.data?.error?.code : undefined
}
