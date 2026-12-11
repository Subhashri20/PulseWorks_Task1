import mongoose from 'mongoose'

const documentChunkSchema = new mongoose.Schema({
  documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },
  attachmentId: { type: String, required: true },
  chunkId: { type: String, required: true, unique: true },
  chunkIndex: { type: Number, required: true, min: 0 },
  text: { type: String, required: true },
  embedding: { type: [Number], required: true },
  metadata: {
    filename: { type: String, required: true },
    charStart: { type: Number, required: true },
    charEnd: { type: Number, required: true },
    pageNumber: { type: Number, default: null }
  }
}, { timestamps: true, strict: 'throw' })

documentChunkSchema.index({ userId: 1, documentId: 1, chunkIndex: 1 })

documentChunkSchema.set('toJSON', {
  transform(_document, result) {
    result.id = result._id.toString()
    delete result._id
    delete result.__v
    delete result.embedding
    return result
  }
})

export default mongoose.model('DocumentChunk', documentChunkSchema)
