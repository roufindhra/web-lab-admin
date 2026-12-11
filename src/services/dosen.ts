import { api } from './api'
import { appendSortParams, type SortSpec } from '../utils/tableSort'
import type { MahasiswaListMeta } from './mahasiswa'

export interface Dosen {
  id: number
  nama: string
  nip: string
  surel: string | null
  kepakaran: string[]
  pengampu: string[]
  pengampu_slug: string[]
  is_active: boolean
  role: 'dosen'
}

export interface DosenListParams {
  search?: string
  status?: 'active' | 'inactive' | 'all'
  page?: number
  perPage?: number
  sortBy?: string
  sortDirection?: 'asc' | 'desc'
  sorts?: SortSpec[]
}

export interface DosenListResponse {
  data: Dosen[]
  meta: MahasiswaListMeta
}

export interface DosenPayload {
  nama: string
  nip: string
  surel: string | null
  kepakaran: string[]
  pengampu: string[]
  is_active: boolean
}

export const dosenService = {
  async getAll(params: DosenListParams = {}): Promise<DosenListResponse> {
    const query = new URLSearchParams()
    if (params.search) query.set('search', params.search)
    if (params.status) query.set('status', params.status)
    if (params.page !== undefined) query.set('page', String(params.page))
    if (params.perPage !== undefined) query.set('per_page', String(params.perPage))
    if (params.sorts?.length) {
      appendSortParams(query, params.sorts)
    } else {
      if (params.sortBy) query.set('sort_by', params.sortBy)
      if (params.sortDirection) query.set('sort_direction', params.sortDirection)
    }

    const qs = query.toString()
    return api<DosenListResponse>(`/api/admin/dosen${qs ? `?${qs}` : ''}`)
  },

  async create(payload: DosenPayload): Promise<Dosen> {
    return api<Dosen>('/api/admin/dosen', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async update(id: number, payload: DosenPayload): Promise<Dosen> {
    return api<Dosen>(`/api/admin/dosen/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  async remove(id: number): Promise<void> {
    await api<void>(`/api/admin/dosen/${id}`, { method: 'DELETE' })
  },

  async resetPassword(id: number): Promise<{ message: string }> {
    return api<{ message: string }>(`/api/admin/dosen/${id}/reset-password`, {
      method: 'POST',
    })
  },
}
