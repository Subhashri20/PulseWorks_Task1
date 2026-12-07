
import Message from '../models/Message.js'

export default function chatSocket(io) {
  io.on('connection', async (socket) => {
    console.log('User connected:', socket.id)

    try {
      const messages = await Message.find()
        .sort({ createdAt: -1 })
        .limit(50)
        .lean()

      socket.emit('chat:history', messages.reverse())
    } catch (error) {
      console.error('Chat history error:', error.message)
    }

    socket.on('chat:send', async (data) => {
      try {
        if (
          typeof data?.message !== 'string' ||
          !data.message.trim()
        ) {
          return
        }

        const newMessage = await Message.create({
          sender: 'PulseWorks Member',
          message: data.message.trim().slice(0, 500)
        })

        io.emit('chat:new-message', {
          _id: newMessage._id.toString(),
          sender: newMessage.sender,
          message: newMessage.message,
          createdAt: newMessage.createdAt
        })
      } catch (error) {
        console.error('Message error:', error.message)
        socket.emit('chat:error', 'Message could not be sent')
      }
    })

    socket.on('disconnect', () => {
      console.log('User disconnected:', socket.id)
    })
  })
}
