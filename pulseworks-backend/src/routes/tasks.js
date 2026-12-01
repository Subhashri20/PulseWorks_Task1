import { Router } from 'express'
import mongoose from 'mongoose'
import Task from '../models/Task.js'
import asyncHandler from '../middleware/asyncHandler.js'
import { HttpError } from '../middleware/errors.js'
import { createTaskSchema, updateTaskSchema } from '../validation/schemas.js'

const router = Router()
const validateId = id => {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, 'Invalid task id')
}

router.route('/')
  .get(asyncHandler(async (_request, response) => {
    const tasks = await Task.find().sort({ createdAt: -1 }).limit(100)
    response.json({ data: tasks })
  }))
  .post(asyncHandler(async (request, response) => {
    const input = createTaskSchema.parse(request.body)
    const task = await Task.create(input)
    response.status(201).json({ data: task })
  }))

router.route('/:id')
  .get(asyncHandler(async (request, response) => {
    validateId(request.params.id)
    const task = await Task.findById(request.params.id)
    if (!task) throw new HttpError(404, 'Task not found')
    response.json({ data: task })
  }))
  .patch(asyncHandler(async (request, response) => {
    validateId(request.params.id)
    const input = updateTaskSchema.parse(request.body)
    const task = await Task.findByIdAndUpdate(request.params.id, input, {
      new: true,
      runValidators: true,
      context: 'query'
    })
    if (!task) throw new HttpError(404, 'Task not found')
    response.json({ data: task })
  }))
  .delete(asyncHandler(async (request, response) => {
    validateId(request.params.id)
    const task = await Task.findByIdAndDelete(request.params.id)
    if (!task) throw new HttpError(404, 'Task not found')
    response.status(204).end()
  }))

export default router
