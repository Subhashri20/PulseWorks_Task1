import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import tasksRouter from './routes/tasks.js'
import usersRouter from './routes/users.js'
import uploadsRouter from './routes/uploads.js'
import authRouter from './routes/auth.js'
import chatRouter from './routes/chat.js'
import aiRouter, { standaloneAskRouter } from './routes/ai.js'
import documentQARoutes from './routes/documentQARoutes.js'
import { uploadsDirectory } from './uploads/taskAttachment.js'
import { errorHandler, HttpError, notFoundHandler } from './middleware/errors.js'

const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:4173')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)
)

const app = express()

app.disable('x-powered-by')
app.use(helmet())
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true)
    return callback(new HttpError(403, 'Origin is not allowed by CORS'))
  },
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Accept'],
  credentials: true,
  maxAge: 600
}))
app.use((request, _response, next) => {
  const isStateChanging = ['POST', 'PATCH', 'DELETE'].includes(request.method)
  const origin = request.get('origin')
  if (isStateChanging && origin && !allowedOrigins.has(origin)) {
    return next(new HttpError(403, 'Origin is not allowed'))
  }
  next()
})
app.use(cookieParser())
app.use(express.json({ limit: '10kb', strict: true }))

app.get('/api', (_request, response) => {
  response.json({ message: 'API is working' })
})
app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' })
})
app.use('/api/auth', authRouter)
app.use('/api/chat', chatRouter)
app.use('/api/ai', aiRouter)
app.use('/api/documents', documentQARoutes)
app.use('/ai/ask', standaloneAskRouter)
app.use('/api/tasks', tasksRouter)
app.use('/api/users', usersRouter)
app.use('/api/uploads', uploadsRouter)
app.use('/uploads', express.static(uploadsDirectory, { dotfiles: 'deny', index: false }))
app.use(notFoundHandler)
app.use(errorHandler)

export default app
