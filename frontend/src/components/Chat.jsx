
import { useEffect, useRef, useState } from 'react'
import socket from '../socket'
import SendMessage from '../SendMessage'
import { getChatContacts } from '../services/chatApi'

export default function Chat({ user, connected, onSessionExpired }) {
  const [contacts, setContacts] = useState([])
  const [selectedContactId, setSelectedContactId] = useState('')
  const [messages, setMessages] = useState([])
  const [error, setError] = useState('')
  const [contactsLoading, setContactsLoading] = useState(true)
  const [conversationReady, setConversationReady] = useState(false)
  const selectedContactIdRef = useRef(selectedContactId)
  selectedContactIdRef.current = selectedContactId

  useEffect(() => {
    let active = true

    getChatContacts()
      .then((availableContacts) => {
        if (!active) return
        setContacts(availableContacts)
        setSelectedContactId(availableContacts[0]?.id || '')
      })
      .catch((requestError) => {
        if (!active) return
        if (requestError.status === 401) {
          onSessionExpired()
          return
        }
        setError(requestError.message || 'Could not load chat contacts')
      })
      .finally(() => {
        if (active) setContactsLoading(false)
      })

    return () => {
      active = false
    }
  }, [user.id, onSessionExpired])

  useEffect(() => {
    setMessages([])
    setError('')
    setConversationReady(false)
    if (!selectedContactId || !connected) return

    let active = true
    socket.emit('chat:select', { recipientId: selectedContactId }, (response) => {
      if (!active) return
      if (!response?.ok) {
        setError(response?.error || 'Could not load this conversation')
        return
      }

      setConversationReady(true)
      setMessages((previous) => {
        const byId = new Map(
          (response.messages || []).map((message) => [message._id, message])
        )
        previous.forEach((message) => byId.set(message._id, message))
        return [...byId.values()].sort(
          (first, second) =>
            new Date(first.createdAt).getTime() - new Date(second.createdAt).getTime()
        )
      })
    })

    return () => {
      active = false
    }
  }, [selectedContactId, connected])

  useEffect(() => {
    const handleNewMessage = (data) => {
      const selectedId = selectedContactIdRef.current
      const belongsToConversation = data.senderId === user.id
        ? data.recipientId === selectedId
        : data.senderId === selectedId && data.recipientId === user.id

      if (!belongsToConversation) return

      setMessages((previous) => previous.some((item) => item._id === data._id)
        ? previous
        : [...previous, data])
    }

    socket.on('chat:new-message', handleNewMessage)

    return () => {
      socket.off('chat:new-message', handleNewMessage)
    }
  }, [user.id])

  return (
    <section className="chat-panel">
      <label className="chat-contact-field">
        Chat with
        <select
          value={selectedContactId}
          onChange={(event) => setSelectedContactId(event.target.value)}
          disabled={contactsLoading || contacts.length === 0}
        >
          {contactsLoading && <option value="">Loading contacts...</option>}
          {!contactsLoading && contacts.length === 0 && (
            <option value="">No other active users</option>
          )}
          {contacts.map((contact) => (
            <option key={contact.id} value={contact.id}>
              {contact.name}
            </option>
          ))}
        </select>
      </label>

      <div className="chat-messages">
        {messages.map((item) => (
          <div
            key={item._id}
            className={`chat-message ${item.senderId === user.id ? 'chat-message--own' : 'chat-message--other'}`}
          >
            <p>{item.message}</p>
          </div>
        ))}
        {!contactsLoading && selectedContactId && messages.length === 0 && (
          <p className="chat-empty">No messages yet. Send a message to start chatting.</p>
        )}
      </div>

      {error && <p role="alert">{error}</p>}

      <SendMessage
        disabled={!connected || !selectedContactId || !conversationReady}
        onError={setError}
      />
    </section>
  )
}
