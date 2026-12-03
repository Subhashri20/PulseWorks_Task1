import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { unlink } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import multer from 'multer'
import { deleteImage, uploadImage } from '../config/cloudinary.js'
import { HttpError } from '../middleware/errors.js'

export const uploadsDirectory = fileURLToPath(new URL('../../uploads/', import.meta.url))
mkdirSync(uploadsDirectory, { recursive: true })

const imageExtensions = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/gif', '.gif'],
  ['image/webp', '.webp']
])

const storage = multer.diskStorage({
  destination(_request, _file, callback) {
    callback(null, uploadsDirectory)
  },
  filename(_request, file, callback) {
    callback(null, `${randomUUID()}${imageExtensions.get(file.mimetype) || ''}`)
  }
})

const receiveUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(_request, file, callback) {
    if (!imageExtensions.has(file.mimetype)) {
      return callback(new HttpError(415, 'Choose a JPEG, PNG, GIF, or WebP image'))
    }
    callback(null, true)
  }
})

export const receiveTaskAttachment = receiveUpload.single('attachment')
export const receiveImageUpload = receiveUpload.single('image')

export async function deleteLocalUpload(filename) {
  const safeFilename = path.basename(filename)
  if (safeFilename !== filename) throw new Error('Invalid local upload filename')
  try {
    await unlink(path.join(uploadsDirectory, safeFilename))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

export async function uploadTaskAttachment(file) {
  try {
    const uploaded = await uploadImage(file.path)
    return {
      url: uploaded.secure_url,
      publicId: uploaded.public_id,
      filename: path.basename(file.path)
    }
  } catch (error) {
    try {
      await deleteLocalUpload(path.basename(file.path))
    } catch (cleanupError) {
      console.error('Failed to remove a local image after Cloudinary upload failed:', cleanupError)
    }
    throw error
  }
}

export async function deleteTaskAttachment(attachment) {
  if (attachment.publicId) await deleteImage(attachment.publicId)

  if (attachment.filename) {
    await deleteLocalUpload(attachment.filename)
  }
}

export function logSuccessfulTaskAttachment(attachment) {
  console.log('Cloudinary image uploaded successfully:', attachment.url)
}
