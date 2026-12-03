import { Router } from 'express'
import mongoose from 'mongoose'
import User from '../models/User.js'
import asyncHandler from '../middleware/asyncHandler.js'
import { HttpError } from '../middleware/errors.js'
import { requireAuth, requireRoles } from '../middleware/authMiddleware.js'
import { hashPassword } from '../utils/password.js'
import { createUserSchema, updateUserSchema } from '../validation/schemas.js'

const router = Router()
router.use(requireAuth, requireRoles('Admin'))

const validateId = id => {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, 'Invalid user id')
}

router.route('/')
  .get(asyncHandler(async (_request, response) => {
    const users = await User.find().sort({ createdAt: -1 }).limit(100)
    response.json({ data: users })
  }))
  .post(asyncHandler(async (request, response) => {
    const input = createUserSchema.parse(request.body)
    const user = await User.create({
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      role: input.role,
      isActive: input.isActive
    })
    response.status(201).json({ data: user })
  }))

router.route('/:id')
  .get(asyncHandler(async (request, response) => {
    validateId(request.params.id)
    const user = await User.findById(request.params.id)
    if (!user) throw new HttpError(404, 'User not found')
    response.json({ data: user })
  }))
  .patch(asyncHandler(async (request, response) => {
    validateId(request.params.id)
    const input = updateUserSchema.parse(request.body)
    const user = await User.findByIdAndUpdate(request.params.id, input, {
      new: true,
      runValidators: true,
      context: 'query'
    })
    if (!user) throw new HttpError(404, 'User not found')
    response.json({ data: user })
  }))
  .delete(asyncHandler(async (request, response) => {
    validateId(request.params.id)
    const user = await User.findByIdAndDelete(request.params.id)
    if (!user) throw new HttpError(404, 'User not found')
    response.status(204).end()
  }))

export default router
