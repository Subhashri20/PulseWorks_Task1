
import { parseCookie } from 'cookie'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import Message from '../models/Message.js'
import User from '../models/User.js'
import { AUTH_COOKIE_NAME, getJwtSecret } from '../middleware/authMiddleware.js'

const conversationRoom = (firstUserId, secondUserId) =>
  `dm:${[firstUserId, secondUserId].sort().join(':')}`

const serializeMessage = message => ({
  _id: message._id.toString(),
  senderId: message.senderId.toString(),
  recipientId: message.recipientId.toString(),
  sender: message.sender,
  message: message.message,
  createdAt: message.createdAt
})

export default function chatSocket(io) {
  io.use(async (socket, next) => {
    let cookies
    try {
      cookies = parseCookie(socket.request.headers.cookie || '')
    } catch {
      return next(new Error('Invalid authentication cookie'))
    }

    const token = cookies[AUTH_COOKIE_NAME]
    if (!token) return next(new Error('Authentication required'))

    let payload
    try {
      payload = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] })
    } catch {
      return next(new Error('Invalid or expired authentication token'))
    }

    if (!payload || typeof payload === 'string' || typeof payload.sub !== 'string') {
      return next(new Error('Invalid authentication token'))
    }

    let user
    try {
      user = await User.findById(payload.sub).select('_id name isActive')
    } catch (error) {
      console.error('Chat authentication error:', error.message)
      return next(new Error('Could not authenticate chat connection'))
    }

    if (!user || !user.isActive) return next(new Error('Account is unavailable'))

    socket.data.user = {
      id: user._id.toString(),
      name: user.name
    }
    next()
  })

  io.on('connection', async (socket) => {
    console.log('User connected:', socket.id)

    socket.on('chat:select', async (data, acknowledge) => {
      let selectedRoom
      try {
        const recipientId = data?.recipientId
        if (
          typeof recipientId !== 'string' ||
          !mongoose.isValidObjectId(recipientId)
        ) {
          if (typeof acknowledge === 'function') {
            acknowledge({ ok: false, error: 'Choose a valid chat contact' })
          }
          return
        }

        const normalizedRecipientId = new mongoose.Types.ObjectId(recipientId).toString()
        if (normalizedRecipientId === socket.data.user.id) {
          if (typeof acknowledge === 'function') {
            acknowledge({ ok: false, error: 'Choose a valid chat contact' })
          }
          return
        }

        const recipient = await User.findOne({
          _id: normalizedRecipientId,
          isActive: true
        }).select('_id name').lean()

        if (!recipient) {
          if (typeof acknowledge === 'function') {
            acknowledge({ ok: false, error: 'That chat contact is unavailable' })
          }
          return
        }

        const room = conversationRoom(socket.data.user.id, recipient._id.toString())
        selectedRoom = room
        if (socket.data.chatRoom) await socket.leave(socket.data.chatRoom)
        await socket.join(room)
        socket.data.chatRoom = room
        socket.data.chatRecipientId = recipient._id.toString()

        const history = await Message.find({
          $or: [
            { senderId: socket.data.user.id, recipientId: recipient._id },
            { senderId: recipient._id, recipientId: socket.data.user.id }
          ]
        })
          .sort({ createdAt: -1 })
          .limit(100)
          .lean()

        if (typeof acknowledge === 'function') {
          acknowledge({
            ok: true,
            messages: history.reverse().map(serializeMessage)
          })
        }
      } catch (error) {
        console.error('Chat conversation error:', error.message)
        if (selectedRoom && socket.data.chatRoom === selectedRoom) {
          await socket.leave(selectedRoom)
          delete socket.data.chatRoom
          delete socket.data.chatRecipientId
        }
        if (typeof acknowledge === 'function') {
          acknowledge({ ok: false, error: 'Could not load this conversation' })
        }
      }
    })

    socket.on('chat:send', async (data, acknowledge) => {
      const message = typeof data?.message === 'string' ? data.message.trim() : ''
      const room = socket.data.chatRoom
      const recipientId = socket.data.chatRecipientId

      if (!room || !recipientId) {
        if (typeof acknowledge === 'function') {
          acknowledge({ ok: false, error: 'Choose a person before sending a message' })
        }
        return
      }

      if (!message) {
        if (typeof acknowledge === 'function') {
          acknowledge({ ok: false, error: 'Enter a message before sending' })
        }
        return
      }

      try {
        const recipientIsActive = await User.exists({
          _id: recipientId,
          isActive: true
        })
        if (!recipientIsActive) {
          if (typeof acknowledge === 'function') {
            acknowledge({ ok: false, error: 'That chat contact is unavailable' })
          }
          return
        }

        const newMessage = await Message.create({
          sender: socket.data.user.name,
          senderId: socket.data.user.id,
          recipientId,
          message: message.slice(0, 500)
        })

        console.log('Chat message sent:', JSON.stringify(newMessage.message))
        io.to(room).emit('chat:new-message', serializeMessage(newMessage))
        if (typeof acknowledge === 'function') acknowledge({ ok: true })
      } catch (error) {
        console.error('Message error:', error.message)
        if (typeof acknowledge === 'function') {
          acknowledge({ ok: false, error: 'Message could not be sent' })
        }
      }
    })

    socket.on('disconnect', () => {
      console.log('User disconnected:', socket.id)
    })
  })
}
