import 'dotenv/config'
import mongoose from 'mongoose'
import app from './app.js'

const port = Number(process.env.PORT || 8000)
const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid TCP port')
}
if (!mongoUri) {
  throw new Error('MONGO_URI or MONGODB_URI is required')
}

try {
  await mongoose.connect(mongoUri)
  console.log('MongoDB connected successfully')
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
      await mongoose.disconnect()
    })
  }

  process.once('SIGINT', () => shutdown('SIGINT'))
  process.once('SIGTERM', () => shutdown('SIGTERM'))
} catch (error) {
  console.error('Failed to start PulseWorks API:', error)
  process.exitCode = 1
}
