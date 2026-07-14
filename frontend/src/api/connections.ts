import { apiClient } from '@/api/client'
import type { Location } from '@/api/locations'

type TripSummary = {
  id: string
  fromLocation: Location
  toLocation: Location
  travelAt: string
}

export type IncomingConnection = {
  id: string
  createdAt: string
  requesterFirstName: string
  trip: TripSummary
}

export type OutgoingConnection = {
  id: string
  status: 'pending' | 'accepted' | 'declined'
  createdAt: string
  tripOwnerFirstName: string
  trip: TripSummary
}

export type Contact = {
  firstName: string
  phone: string
}

export async function createConnection(tripId: string) {
  const { data } = await apiClient.post<{ id: string }>('/connections', { tripId })
  return data
}

export async function getIncomingConnections() {
  const { data } = await apiClient.get<IncomingConnection[]>('/connections/incoming')
  return data
}

export async function getOutgoingConnections() {
  const { data } = await apiClient.get<OutgoingConnection[]>('/connections/outgoing')
  return data
}

export async function updateConnection(id: string, status: 'accepted' | 'declined') {
  const { data } = await apiClient.patch<{ id: string; status: string }>(`/connections/${id}`, { status })
  return data
}

export async function getConnectionContact(id: string) {
  const { data } = await apiClient.get<Contact>(`/connections/${id}/contact`)
  return data
}
