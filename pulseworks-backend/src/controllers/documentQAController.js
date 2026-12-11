import mongoose from 'mongoose'
import { z } from 'zod'
import Document from '../models/Document.js'
import Task from '../models/Task.js'
import { HttpError } from '../middleware/errors.js'
import { askDocumentQuestion, deleteDocumentAndVectors, indexDocument } from '../services/ragService.js'

const askSchema = z.object({
  question: z.string()
    .transform(value => value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim())
    .pipe(z.string().min(1, 'Question is required').max(1500, 'Question must be 1500 characters or fewer'))
}).strict()

function validateObjectId(id, label = 'document id') {
  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, `Invalid ${label}`)
  }
}

export async function uploadDocument(request, response) {
  if (!request.file) {
    throw new HttpError(400, 'Choose a PDF, DOCX, or TXT file in the document field')
  }

  let taskId = null
  if (request.body?.taskId) {
    validateObjectId(request.body.taskId, 'task id')
    const task = await Task.findById(request.body.taskId).select('assignee')
    if (!task) throw new HttpError(404, 'Task not found')
    if (request.user.role !== 'Admin' && task.assignee !== request.user.email) {
      throw new HttpError(403, 'You can only attach documents to tasks assigned to you')
    }
    taskId = task._id
  }

  const { document, reused } = await indexDocument({
    userId: request.user._id,
    taskId,
    file: request.file
  })

  response.status(reused ? 200 : 201).json({
    data: {
      document,
      reused
    }
  })
}

export async function listDocuments(request, response) {
  const filter = { userId: request.user._id }
  if (request.query?.taskId) {
    validateObjectId(request.query.taskId, 'task id')
    filter.taskId = request.query.taskId
  }

  const documents = await Document.find(filter).sort({ createdAt: -1 }).limit(100)
  response.json({ data: documents })
}

export async function getDocument(request, response) {
  validateObjectId(request.params.id)
  const document = await Document.findById(request.params.id)
  if (!document) throw new HttpError(404, 'Document not found')
  if (document.userId.toString() !== request.user._id.toString()) {
    throw new HttpError(403, 'You do not have permission to access this document')
  }

  response.json({ data: document })
}

export async function askQuestion(request, response) {
  validateObjectId(request.params.id)
  const { question } = askSchema.parse(request.body)

  const result = await askDocumentQuestion({
    userId: request.user._id,
    documentId: request.params.id,
    question
  })

  response.set('Cache-Control', 'no-store')
  response.json({ data: result })
}

export async function deleteDocument(request, response) {
  validateObjectId(request.params.id)
  await deleteDocumentAndVectors({
    userId: request.user._id,
    documentId: request.params.id
  })
  response.status(204).end()
}
