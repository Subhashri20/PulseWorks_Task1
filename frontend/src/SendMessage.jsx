
import { useState } from 'react'
import socket from './socket'

export default function SendMessage({ disabled = false, onError }) {
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  function handleSend(e) {
    e.preventDefault()

    const trimmedMessage = message.trim()
    if (!trimmedMessage || disabled || sending || !socket.connected) return

    socket.emit('chat:send', {
      message: trimmedMessage
    }, (response) => {
      setSending(false)
      if (!response?.ok) {
        onError?.(response?.error || 'Message could not be sent')
        return
      }
      setMessage('')
    })

    setSending(true)
  }

  return (
    <form onSubmit={handleSend} className="send-message">
      <input
        type="text"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Type your message..."
        maxLength={500}
        disabled={disabled || sending}
      />

      <button type="submit" disabled={disabled || sending || !socket.connected}>
        Send
      </button>
    </form>
  )
}
