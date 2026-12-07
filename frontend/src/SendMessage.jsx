
import { useState } from 'react'
import socket from './socket'

export default function SendMessage() {
  const [message, setMessage] = useState('')

  function handleSend(e) {
    e.preventDefault()

    if (!message.trim() || !socket.connected) return

    socket.emit('chat:send', {
      message: message.trim()
    })

    setMessage('')
  }

  return (
    <form onSubmit={handleSend} className="send-message">
      <input
        type="text"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Type your message..."
        maxLength={500}
      />

      <button type="submit" disabled={!socket.connected}>
        Send
      </button>
    </form>
  )
}
