import 'dotenv/config'
import app from './app.js'
import { connectDB, disconnectDB } from './config/db.js'
import { getJwtSecret } from './middleware/authMiddleware.js'

const port = Number(process.env.PORT || 8000)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid TCP port')
}
getJwtSecret()

try {
  await connectDB()
  const server = app.listen(port, () => {
    console.log(`PulseWorks API listening on port ${port}`)
  })

  const shutdown = async signal => {
    console.log(`${signal} received; closing PulseWorks API`)
    server.close(async error => {
      if (error) {
        console.error(error)
        process.exitCode = 1
      }
      await disconnectDB()
    })
  }

  process.once('SIGINT', () => shutdown('SIGINT'))
  process.once('SIGTERM', () => shutdown('SIGTERM'))
} catch (error) {
  console.error('Failed to start PulseWorks API:', error)
  process.exitCode = 1
}
