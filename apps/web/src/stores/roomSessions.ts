import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { RoomEnterResponse } from '@barengbooth/shared'

/**
 * Sesi room disimpan di sessionStorage: satu tab = satu identitas peserta.
 * Menutup tab otomatis menghapus token, sesuai model tamu tanpa akun.
 */
interface RoomSessionsState {
  sessions: Record<string, RoomEnterResponse>
  save: (entry: RoomEnterResponse) => void
  remove: (code: string) => void
  clear: () => void
}

export const useRoomSessions = create<RoomSessionsState>()(
  persist(
    (set) => ({
      sessions: {},
      save: (entry) =>
        set((state) => ({
          sessions: { ...state.sessions, [entry.room.code]: entry },
        })),
      remove: (code) =>
        set((state) => {
          const next = { ...state.sessions }
          delete next[code]
          return { sessions: next }
        }),
      clear: () => set({ sessions: {} }),
    }),
    {
      name: 'barengbooth.rooms',
      storage: createJSONStorage(() => sessionStorage),
      version: 1,
    },
  ),
)

export function useRoomSession(code: string | undefined): RoomEnterResponse | undefined {
  return useRoomSessions((state) => (code ? state.sessions[code] : undefined))
}
