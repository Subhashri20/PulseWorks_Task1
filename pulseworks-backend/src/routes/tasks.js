import { Router } from 'express'
import mongoose from 'mongoose'
import Task from '../models/Task.js'
import asyncHandler from '../middleware/asyncHandler.js'
import { HttpError } from '../middleware/errors.js'
import { requireAuth, requireRoles } from '../middleware/authMiddleware.js'
import { deleteLocalUpload, deleteTaskAttachment, logSuccessfulTaskAttachment, receiveTaskAttachment, uploadTaskAttachment } from '../uploads/taskAttachment.js'
import { createTaskSchema, updateTaskSchema } from '../validation/schemas.js'

const router = Router()
router.use(requireAuth)

const validateId = id => {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, 'Invalid task id')
}

function ensureTaskAccess(user, task) {
  if (user.role !== 'Admin' && task.assignee !== user.email) {
    throw new HttpError(403, 'You can only access tasks assigned to you')
  }
}

async function parseTaskInput(request) {
  try {
    const input = createTaskSchema.parse(request.body)
    if (request.user.role !== 'Admin' && input.assignee !== request.user.email) {
      throw new HttpError(403, 'Members can only create tasks assigned to themselves')
    }
    return input
  } catch (error) {
    if (request.file) {
      try {
        await deleteLocalUpload(request.file.filename)
      } catch (cleanupError) {
        console.error('Failed to remove an invalid task attachment:', cleanupError)
      }
    }
    throw error
  }
}

router.route('/')
  .get(asyncHandler(async (request, response) => {
    const filter = request.user.role === 'Admin' ? {} : { assignee: request.user.email }
    const tasks = await Task.find(filter).sort({ createdAt: -1 }).limit(100)
    response.json({ data: tasks })
  }))
  .post(receiveTaskAttachment, asyncHandler(async (request, response) => {
    const input = await parseTaskInput(request)
    const uploadedAttachment = request.file ? await uploadTaskAttachment(request.file) : null
    let task
    try {
      task = await Task.create({
        ...input,
        ...(uploadedAttachment ? { attachmentUrl: uploadedAttachment.url } : {})
      })
    } catch (error) {
      if (uploadedAttachment) {
        try {
          await deleteTaskAttachment(uploadedAttachment)
        } catch (cleanupError) {
          console.error('Failed to remove an orphaned Cloudinary task attachment:', cleanupError)
        }
      }
      throw error
    }
    if (uploadedAttachment) logSuccessfulTaskAttachment(uploadedAttachment)
    response.status(201).json({ data: task })
  }))

router.route('/:id')
  .get(asyncHandler(async (request, response) => {
    validateId(request.params.id)
    const task = await Task.findById(request.params.id)
    if (!task) throw new HttpError(404, 'Task not found')
    ensureTaskAccess(request.user, task)
    response.json({ data: task })
  }))
  .patch(asyncHandler(async (request, response) => {
    validateId(request.params.id)
    const input = updateTaskSchema.parse(request.body)
    const existingTask = await Task.findById(request.params.id)
    if (!existingTask) throw new HttpError(404, 'Task not found')
    ensureTaskAccess(request.user, existingTask)
    if (request.user.role !== 'Admin' && input.assignee && input.assignee !== request.user.email) {
      throw new HttpError(403, 'Members cannot reassign tasks')
    }
    const task = await Task.findByIdAndUpdate(request.params.id, input, {
      new: true,
      runValidators: true,
      context: 'query'
    })
    if (!task) throw new HttpError(404, 'Task not found')
    response.json({ data: task })
  }))
  .delete(requireRoles('Admin'), asyncHandler(async (request, response) => {
    validateId(request.params.id)
    const task = await Task.findByIdAndDelete(request.params.id)
    if (!task) throw new HttpError(404, 'Task not found')
    response.status(204).end()
  }))

export default router
