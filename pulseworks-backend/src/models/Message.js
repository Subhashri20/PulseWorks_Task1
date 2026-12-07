
import mongoose from 'mongoose'

const messageSchema = new mongoose.Schema({
  sender: {
    type: String,
    required: true,
    trim: true,
    maxlength: 80
  },
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  recipientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  message: {
    type: String,
    required: true,
    trim: true,
    maxlength: 500
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
})

messageSchema.index({ senderId: 1, recipientId: 1, createdAt: -1 })
messageSchema.index({ recipientId: 1, senderId: 1, createdAt: -1 })

export default mongoose.models.Message ||
  mongoose.model('Message', messageSchema)
