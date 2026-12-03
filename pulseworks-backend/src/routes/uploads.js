import { Router } from 'express'
import asyncHandler from '../middleware/asyncHandler.js'
import { HttpError } from '../middleware/errors.js'
import { requireAuth, requireRoles } from '../middleware/authMiddleware.js'
import Upload from '../models/Upload.js'
import { deleteTaskAttachment, logSuccessfulTaskAttachment, receiveImageUpload, uploadTaskAttachment } from '../uploads/taskAttachment.js'

const router = Router()
router.use(requireAuth, requireRoles('Admin'))

router.post('/', receiveImageUpload, asyncHandler(async (request, response) => {
  if (!request.file) throw new HttpError(400, 'Choose an image file in the image field')
  const uploaded = await uploadTaskAttachment(request.file)
  let record
  try {
    record = await Upload.create({
      attachmentUrl: uploaded.url,
      publicId: uploaded.publicId,
      filename: uploaded.filename
    })
  } catch (error) {
    try {
      await deleteTaskAttachment(uploaded)
    } catch (cleanupError) {
      console.error('Failed to clean up an upload after MongoDB save failed:', cleanupError)
    }
    throw error
  }

  logSuccessfulTaskAttachment({ filename: record.filename, url: record.attachmentUrl })

  response.status(201).json({
    data: {
      message: 'Image uploaded successfully',
      id: record.id,
      cloudinaryUrl: record.attachmentUrl,
      localUrl: `/uploads/${encodeURIComponent(record.filename)}`,
      filename: record.filename
    }
  })
}))

export default router
