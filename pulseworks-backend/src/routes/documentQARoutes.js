import path from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import {
  askQuestion,
  deleteDocument,
  getDocument,
  listDocuments,
  uploadDocument
} from '../controllers/documentQAController.js'
import { limitAIByUser } from '../middleware/aiRateLimit.js'
import asyncHandler from '../middleware/asyncHandler.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { HttpError } from '../middleware/errors.js'
import { MAX_DOCUMENT_SIZE_BYTES, SUPPORTED_DOCUMENT_TYPES } from '../services/documentParser.js'

const SUPPORTED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt'])

const uploadDocumentMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOCUMENT_SIZE_BYTES },
  fileFilter(_request, file, callback) {
    const ext = path.extname(file.originalname || '').toLowerCase()
    const isMimeValid = SUPPORTED_DOCUMENT_TYPES.has(file.mimetype)
    const isExtValid = SUPPORTED_EXTENSIONS.has(ext) && (!file.mimetype || file.mimetype === 'application/octet-stream')
    if (!isMimeValid && !isExtValid) {
      return callback(new HttpError(415, 'Unsupported file type. Please upload a PDF (.pdf), DOCX (.docx), or TXT (.txt) file.'))
    }
    callback(null, true)
  }
}).single('document')

const router = Router()
router.use(requireAuth)

router.route('/')
  .get(asyncHandler(listDocuments))

router.post('/upload', uploadDocumentMiddleware, asyncHandler(uploadDocument))

router.route('/:id')
  .get(asyncHandler(getDocument))
  .delete(asyncHandler(deleteDocument))

router.post('/:id/ask', limitAIByUser, asyncHandler(askQuestion))

export default router
