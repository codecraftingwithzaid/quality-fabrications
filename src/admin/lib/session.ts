import * as React from 'react'
import type { TeamMember } from '@/data/types'
import { useBusiness } from '@/store/business-store'
import { useUi } from '@/store/ui-store'

const fallback: TeamMember = { id: 'u-rohit', name: 'Rohit Malviya', email: 'rohit@qualityfabrications.in', phone: '', role: 'owner', title: 'Managing Partner', status: 'active', joinedAt: '2019-04-01' }

export function useCurrentUser(): TeamMember {
  const userId = useUi((s) => s.session?.userId)
  const team = useBusiness((s) => s.team)
  return React.useMemo(() => team.find((m) => m.id === userId) ?? team[0] ?? fallback, [team, userId])
}

export function useTeamLookup() {
  const team = useBusiness((s) => s.team)
  return React.useMemo(() => new Map(team.map((m) => [m.id, m])), [team])
}

export function useClientLookup() {
  const clients = useBusiness((s) => s.clients)
  return React.useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients])
}

export function greeting(date = new Date()) {
  const h = Number(new Intl.DateTimeFormat('en-IN', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }).format(date))
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}
