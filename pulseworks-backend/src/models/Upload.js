import mongoose from 'mongoose'

const uploadSchema = new mongoose.Schema({
  attachmentUrl: {
    type: String,
    required: true,
    match: /^https:\/\/.+/
  },
  publicId: { type: String, required: true },
  filename: { type: String, required: true }
}, { timestamps: true, strict: 'throw' })

uploadSchema.set('toJSON', {
  transform(_document, result) {
    result.id = result._id.toString()
    delete result._id
    delete result.__v
    return result
  }
})

export default mongoose.model('Upload', uploadSchema)
