export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function notFoundHandler(_request, _response, next) {
  next(new HttpError(404, 'Route not found'))
}

export function errorHandler(error, _request, response, next) {
  if (response.headersSent) return next(error)

  if (error instanceof HttpError) {
    if (error.status >= 500) console.error(error)
    return response.status(error.status).json({ error: { message: error.message } })
  }
  if (error.name === 'ZodError') {
    const details = error.issues.map(({ path, message }) => ({ field: path.join('.'), message }))
    return response.status(400).json({ error: { message: 'Invalid request data', details } })
  }
  if (error.name === 'ValidationError') {
    const details = Object.values(error.errors).map(({ path, message }) => ({ field: path, message }))
    return response.status(400).json({ error: { message: 'Validation failed', details } })
  }
  if (error.name === 'MulterError') {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
    const message = error.code === 'LIMIT_FILE_SIZE'
      ? 'Attachment must be 5 MB or smaller'
      : 'Invalid attachment upload'
    return response.status(status).json({ error: { message } })
  }
  if (error.name === 'CastError' || error.name === 'SyntaxError' && error.status === 400) {
    return response.status(400).json({ error: { message: 'Invalid request data' } })
  }
  if (error.code === 11000) {
    return response.status(409).json({ error: { message: 'A record with that email already exists' } })
  }

  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500 ? error.status : 500
  const message = status === 500 ? 'Internal server error' : error.message
  if (status === 500) console.error(error)
  return response.status(status).json({ error: { message } })
}
