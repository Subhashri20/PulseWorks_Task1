import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import asyncHandler from './asyncHandler.js'
import { HttpError } from './errors.js'

export const AUTH_COOKIE_NAME = 'pulseworks_token'
export const AUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/api',
  maxAge: 24 * 60 * 60 * 1000
}

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must be set to a value of at least 32 bytes')
  }
  return secret
}

export function createAuthToken(userId) {
  return jwt.sign({ sub: userId.toString() }, getJwtSecret(), {
    algorithm: 'HS256',
    expiresIn: '1d'
  })
}

export const requireAuth = asyncHandler(async (request, _response, next) => {
  const token = request.cookies?.[AUTH_COOKIE_NAME]
  if (!token) throw new HttpError(401, 'Authentication required')

  let payload
  try {
    payload = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] })
  } catch {
    throw new HttpError(401, 'Invalid or expired authentication token')
  }

  if (!payload || typeof payload === 'string' || typeof payload.sub !== 'string') {
    throw new HttpError(401, 'Invalid authentication token')
  }

  const user = await User.findById(payload.sub).select('_id name email role isActive')
  if (!user || !user.isActive) throw new HttpError(401, 'Account is unavailable')

  request.user = user
  next()
})

export function requireRoles(...roles) {
  return function authorizeRole(request, _response, next) {
    if (!request.user) return next(new HttpError(401, 'Authentication required'))
    if (!roles.includes(request.user.role)) return next(new HttpError(403, 'You do not have permission to perform this action'))
    next()
  }
}