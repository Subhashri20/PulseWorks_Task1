import { v2 as cloudinary } from 'cloudinary'
import { HttpError } from '../middleware/errors.js'

function configureCloudinary() {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    throw new HttpError(503, 'Cloudinary is not configured')
  }

  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true
  })

  return cloudinary
}

export async function uploadImage(filePath) {
  const configuredCloudinary = configureCloudinary()
  return configuredCloudinary.uploader.upload(filePath, {
    folder: 'uploads',
    resource_type: 'image',
    unique_filename: true
  })
}

export async function deleteImage(publicId) {
  const configuredCloudinary = configureCloudinary()
  return configuredCloudinary.uploader.destroy(publicId, { resource_type: 'image' })
}
