import { HttpError } from './errors.js'

const userWindows = new Map()
const ipWindows = new Map()

function createLimiter(windows, getKey, limit, windowMs) {
  if (!Number.isInteger(limit) || limit < 1 || !Number.isInteger(windowMs) || windowMs < 1) {
    throw new Error('Rate-limit values must be positive integers')
  }

  let requestCount = 0

  return function rateLimit(request, response, next) {
    const key = getKey(request)
    if (!key) return next(new HttpError(401, 'Authentication required'))

    const now = Date.now()
    let bucket = windows.get(key)
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs }
      windows.set(key, bucket)
    }

    if (bucket.count >= limit) {
      response.set('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))))
      return response.status(429).json({
        error: { message: 'Too many AI requests. Please try again shortly.' }
      })
    }

    bucket.count += 1
    requestCount += 1
    if (requestCount % 128 === 0) {
      for (const [windowKey, entry] of windows) {
        if (entry.resetAt <= now) windows.delete(windowKey)
      }
    }

    next()
  }
}

export const limitAIByUser = createLimiter(
  userWindows,
  request => request.user?._id?.toString(),
  10,
  60_000
)

export const limitAIByIp = createLimiter(
  ipWindows,
  request => request.ip || request.socket?.remoteAddress,
  10,
  60_000
)
