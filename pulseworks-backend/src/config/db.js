import mongoose from 'mongoose'

export async function connectDB(uri = process.env.MONGO_URI || process.env.MONGODB_URI) {
  if (!uri) throw new Error('MONGO_URI or MONGODB_URI is required')
  await mongoose.connect(uri)
  console.log('MongoDB connected successfully')
}

export async function disconnectDB() {
  await mongoose.disconnect()
}
