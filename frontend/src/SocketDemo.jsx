
import { useEffect, useState } from 'react'
import socket from './socket'
import Chat from './components/Chat'

export default function SocketDemo({ user, onSessionExpired }) {
  const [connected, setConnected] = useState(false)
  const [connectionError, setConnectionError] = useState('')

  useEffect(() => {
    const handleConnect = () => {
      setConnected(true)
      setConnectionError('')
    }
    const handleDisconnect = () => setConnected(false)
    const handleConnectError = (error) => {
      setConnected(false)
      setConnectionError(error.message)
    }

    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)
    socket.on('connect_error', handleConnectError)
    socket.connect()

    return () => {
      socket.off('connect', handleConnect)
      socket.off('disconnect', handleDisconnect)
      socket.off('connect_error', handleConnectError)
      socket.disconnect()
    }
  }, [])

  return (
    <div className="socket-demo">
      <h2>Real-Time Connection</h2>

      <p>
        Status:
        <strong>{connected ? ' Connected' : ' Disconnected'}</strong>
      </p>

      <p>Socket ID: {socket.id || 'Waiting for connection...'}</p>
      {connectionError && <p role="alert">{connectionError}</p>}

      <Chat user={user} connected={connected} onSessionExpired={onSessionExpired} />
    </div>
  )
}
