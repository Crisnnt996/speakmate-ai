import axios from 'axios'

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api',
  timeout: 10_000,
})

export async function checkHealth(signal: AbortSignal): Promise<void> {
  const { data } = await apiClient.get<{ status?: string }>('/health', { signal })
  if (data.status !== 'ok') throw new Error('Phản hồi health không hợp lệ')
}
