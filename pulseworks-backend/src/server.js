
import 'dotenv/config'
import http from 'node:http'
import { Server } from 'socket.io'

import app from './app.js'
import { connectDB, disconnectDB } from './config/db.js'
import { getJwtSecret } from './middleware/authMiddleware.js'
import chatSocket from './sockets/chatSocket.js'

const port = Number(process.env.PORT || 8000)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid TCP port')
}

getJwtSecret()

const httpServer = http.createServer(app)

const io = new Server(httpServer, {
  path: '/api/socket.io',
  cors: {
    origin: process.env.CLIENT_URL || 'https://pulse-works-task1-5qh2.vercel.app/',
    methods: ['GET', 'POST'],
    credentials: true
  }
})

chatSocket(io)

try {
  await connectDB()

  httpServer.listen(port, () => {
    console.log(`PulseWorks API listening on port ${port}`)
    console.log('Socket.IO server is ready')
  })

  const shutdown = signal => {
    console.log(`${signal} received; closing PulseWorks API`)

    httpServer.close(async error => {
      if (error) {
        console.error(error)
        process.exitCode = 1
      }

      try {
        await disconnectDB()
      } catch (dbError) {
        console.error('Database shutdown error:', dbError)
        process.exitCode = 1
      }
    })
  }

  process.once('SIGINT', () => shutdown('SIGINT'))
  process.once('SIGTERM', () => shutdown('SIGTERM'))

} catch (error) {
  console.error('Failed to start PulseWorks API:', error)
  process.exitCode = 1
}
