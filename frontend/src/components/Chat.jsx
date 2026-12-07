
import { useEffect, useState } from 'react'
import socket from '../socket'
import SendMessage from '../SendMessage'

export default function Chat() {
  const [messages, setMessages] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    const handleHistory = (data) => setMessages(data)
    const handleNewMessage = (data) => {
      setMessages((previous) => [...previous, data])
    }
    const handleError = (message) => setError(message)

    socket.on('chat:history', handleHistory)
    socket.on('chat:new-message', handleNewMessage)
    socket.on('chat:error', handleError)

    return () => {
      socket.off('chat:history', handleHistory)
      socket.off('chat:new-message', handleNewMessage)
      socket.off('chat:error', handleError)
    }
  }, [])

  return (
    <section className="chat-panel">
      <h2>PulseWorks Live Chat</h2>

      <div className="chat-messages">
        {messages.map((item) => (
          <div key={item._id} className="chat-message">
            <strong>{item.sender}</strong>
            <p>{item.message}</p>
            <small>
              {new Date(item.createdAt).toLocaleTimeString()}
            </small>
          </div>
        ))}
      </div>

      {error && <p role="alert">{error}</p>}

      <SendMessage />
    </section>
  )
}
