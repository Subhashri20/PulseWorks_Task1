import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254, unique: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['Admin', 'Member'], default: 'Member', required: true },
  isActive: { type: Boolean, default: true, required: true }
}, { timestamps: true, strict: 'throw' })

userSchema.set('toJSON', {
  transform(_document, result) {
    result.id = result._id.toString()
    delete result._id
    delete result.__v
    delete result.passwordHash
    return result
  }
})

export default mongoose.model('User', userSchema)
