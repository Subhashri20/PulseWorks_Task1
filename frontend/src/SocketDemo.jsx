
import { useEffect, useState } from 'react'
import socket from './socket'
import Chat from './components/Chat'

export default function SocketDemo() {
  const [connected, setConnected] = useState(socket.connected)

  useEffect(() => {
    const handleConnect = () => setConnected(true)
    const handleDisconnect = () => setConnected(false)

    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)

    return () => {
      socket.off('connect', handleConnect)
      socket.off('disconnect', handleDisconnect)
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

      <Chat />
    </div>
  )
}
