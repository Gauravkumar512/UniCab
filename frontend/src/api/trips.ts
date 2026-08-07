import { apiClient } from '@/api/client'
import type { Location } from '@/api/locations'

export type Trip = {
  id: string
  fromLocation: Location
  toLocation: Location
  travelAt: string
  status: 'active' | 'done' | 'expired'
  createdAt: string
}

export type SearchResult = {
  id: string
  travelAt: string
  firstName: string
  alreadyRequested: boolean
}

export async function createTrip(input: { fromLocation: string; toLocation: string; travelAt: string }) {
  const { data } = await apiClient.post<Trip>('/trips', input)
  return data
}

export async function searchTrips(params: { fromLocation: string; toLocation: string; travelAt: string }) {
  const { data } = await apiClient.get<SearchResult[]>('/trips/search', { params })
  return data
}

export async function getMyTrips() {
  const { data } = await apiClient.get<Trip[]>('/trips/mine')
  return data
}

export async function markTripDone(id: string) {
  const { data } = await apiClient.patch<{ id: string; status: 'done' }>(`/trips/${id}/done`)
  return data
}
