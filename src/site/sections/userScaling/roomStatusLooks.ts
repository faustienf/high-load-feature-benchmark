import type { RoomStatus } from './loadByUsers.ts'

export const roomStatusLooks: Readonly<Record<RoomStatus, string>> = {
  room: '',
  tight: 'font-bold text-warn',
  full: 'font-bold text-bad',
  behind: 'font-bold text-bad',
  timedOut: 'font-bold text-bad',
}
