import { Router } from 'express'
import User from '../models/User.js'
import asyncHandler from '../middleware/asyncHandler.js'
import { HttpError } from '../middleware/errors.js'
import { AUTH_COOKIE_NAME, AUTH_COOKIE_OPTIONS, createAuthToken, requireAuth } from '../middleware/authMiddleware.js'
import { hashPassword, verifyPassword } from '../utils/password.js'
import { loginSchema, registerSchema } from '../validation/schemas.js'

const router = Router()

router.post('/register', asyncHandler(async (request, response) => {
  const input = registerSchema.parse(request.body)
  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash: await hashPassword(input.password),
    role: 'Member'
  })

  response.cookie(AUTH_COOKIE_NAME, createAuthToken(user.id), AUTH_COOKIE_OPTIONS)
  response.status(201).json({ data: user })
}))

router.post('/login', asyncHandler(async (request, response) => {
  const input = loginSchema.parse(request.body)
  const user = await User.findOne({ email: input.email }).select('+passwordHash')
  const passwordMatches = user?.passwordHash
    ? await verifyPassword(input.password, user.passwordHash)
    : false

  if (!user || !passwordMatches || !user.isActive) {
    throw new HttpError(401, 'Invalid email or password')
  }

  response.cookie(AUTH_COOKIE_NAME, createAuthToken(user.id), AUTH_COOKIE_OPTIONS)
  response.json({ data: user })
}))

router.post('/logout', (_request, response) => {
  const { maxAge: _maxAge, ...clearOptions } = AUTH_COOKIE_OPTIONS
  response.clearCookie(AUTH_COOKIE_NAME, clearOptions)
  response.status(204).end()
})

router.get('/me', requireAuth, (request, response) => {
  response.json({ data: request.user })
})

export default router
