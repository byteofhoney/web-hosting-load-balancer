import { io } from 'socket.io-client'
import { createMockSocket } from '../mock/mockSocket'

export const USE_MOCK =
  import.meta.env.DEV && import.meta.env.VITE_USE_MOCK === 'true'

export const socket = USE_MOCK ? createMockSocket() : io({ autoConnect: false })