import { apiClient } from '@/api/client'

export type Trip = {
  id: string
  fromLocation: string
  toLocation: string
  fromLat?: number | null
  fromLng?: number | null
  toLat?: number | null
  toLng?: number | null
  travelAt: string
  status: 'active' | 'done' | 'expired'
  createdAt: string
}

export type SearchResult = {
  id: string
  fromLocation: string
  toLocation: string
  fromLat?: number | null
  fromLng?: number | null
  toLat?: number | null
  toLng?: number | null
  fromDistanceKm?: number | null
  toDistanceKm?: number | null
  travelAt: string
  firstName: string
  alreadyRequested: boolean
}

export type CreateTripPayload = {
  fromLocation: string
  toLocation: string
  fromLat?: number
  fromLng?: number
  toLat?: number
  toLng?: number
  travelAt: string
}

export type SearchTripsParams = {
  fromLocation: string
  toLocation: string
  fromLat?: number
  fromLng?: number
  toLat?: number
  toLng?: number
  radiusKm?: number
  travelAt: string
}

export async function createTrip(input: CreateTripPayload) {
  const { data } = await apiClient.post<Trip>('/trips', input)
  return data
}

export async function searchTrips(params: SearchTripsParams) {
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
