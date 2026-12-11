import mongoose from 'mongoose'

const documentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null, index: true },
  attachmentId: { type: String, required: true },
  filename: { type: String, required: true, trim: true, maxlength: 255 },
  originalName: { type: String, required: true, trim: true, maxlength: 255 },
  mimeType: {
    type: String,
    required: true,
    enum: [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain'
    ]
  },
  sizeBytes: { type: Number, required: true, min: 1 },
  contentHash: { type: String, required: true, index: true },
  chunkCount: { type: Number, required: true, min: 1 },
  vectorProvider: { type: String, required: true, enum: ['mongodb', 'pinecone'] },
  status: { type: String, default: 'indexed', enum: ['indexed'] }
}, { timestamps: true, strict: 'throw' })

documentSchema.index({ userId: 1, contentHash: 1 })

documentSchema.set('toJSON', {
  transform(_document, result) {
    result.id = result._id.toString()
    delete result._id
    delete result.__v
    return result
  }
})

export default mongoose.model('Document', documentSchema)
