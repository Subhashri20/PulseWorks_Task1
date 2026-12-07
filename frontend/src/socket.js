
import { io } from 'socket.io-client'

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || 'http://localhost:8000'

const socket = io(SOCKET_URL, {
  autoConnect: false,
  path: '/api/socket.io',
  withCredentials: true
})

export default socket
