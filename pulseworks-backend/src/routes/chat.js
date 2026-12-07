import { Router } from 'express'
import User from '../models/User.js'
import asyncHandler from '../middleware/asyncHandler.js'
import { requireAuth } from '../middleware/authMiddleware.js'

const router = Router()

router.get('/contacts', requireAuth, asyncHandler(async (request, response) => {
  const contacts = await User.find({
    _id: { $ne: request.user._id },
    isActive: true
  })
    .select('_id name')
    .sort({ name: 1 })
    .lean()

  response.json({
    data: contacts.map(contact => ({
      id: contact._id.toString(),
      name: contact.name
    }))
  })
}))

export default router
