import mongoose from 'mongoose'

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 80 },
  description: { type: String, trim: true, maxlength: 300, default: '' },
  priority: { type: String, enum: ['Low', 'Medium', 'High'], required: true },
  status: { type: String, enum: ['To do', 'In progress', 'Done'], required: true },
  dueDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  assignee: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  attachmentUrl: {
    type: String,
    default: null,
    validate: {
      validator: value => value === null || /^https:\/\/.+/.test(value),
      message: 'Attachment URL must use HTTPS'
    }
  }
}, { timestamps: true, strict: 'throw', toJSON: { virtuals: true }, toObject: { virtuals: true } })

taskSchema.set('toJSON', {
  transform(_document, result) {
    result.id = result._id.toString()
    delete result._id
    delete result.__v
    return result
  }
})

export default mongoose.model('Task', taskSchema)
