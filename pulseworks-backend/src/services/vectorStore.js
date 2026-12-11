import { Pinecone } from '@pinecone-database/pinecone'
import mongoose from 'mongoose'
import DocumentChunk from '../models/DocumentChunk.js'
import { HttpError } from '../middleware/errors.js'

let cachedPineconeIndex = null
let cachedPineconeConfigKey = ''

export function getVectorProvider() {
  const configured = (process.env.VECTOR_DB_PROVIDER || '').trim().toLowerCase()
  if (configured === 'pinecone') return 'pinecone'
  if (configured === 'mongodb') return 'mongodb'
  return process.env.PINECONE_API_KEY && process.env.PINECONE_INDEX ? 'pinecone' : 'mongodb'
}

function getPineconeIndex() {
  const apiKey = process.env.PINECONE_API_KEY
  const indexName = process.env.PINECONE_INDEX
  if (!apiKey || !indexName) {
    throw new HttpError(503, 'Pinecone is not configured. Set PINECONE_API_KEY and PINECONE_INDEX in the backend .env')
  }

  const configKey = `${apiKey}:${indexName}`
  if (!cachedPineconeIndex || cachedPineconeConfigKey !== configKey) {
    const client = new Pinecone({ apiKey })
    cachedPineconeIndex = client.index(indexName)
    cachedPineconeConfigKey = configKey
  }

  const namespace = process.env.PINECONE_NAMESPACE?.trim()
  return namespace ? cachedPineconeIndex.namespace(namespace) : cachedPineconeIndex
}

export function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length !== vecB.length || vecA.length === 0) {
    return 0
  }
  let dot = 0
  let normA = 0
  let normB = 0
  for (let i = 0; i < vecA.length; i += 1) {
    dot += vecA[i] * vecB[i]
    normA += vecA[i] * vecA[i]
    normB += vecB[i] * vecB[i]
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB)
  return denom === 0 ? 0 : dot / denom
}

async function upsertMongoChunks(records) {
  await DocumentChunk.insertMany(records.map(record => ({
    documentId: record.documentId,
    userId: record.userId,
    taskId: record.taskId || null,
    attachmentId: record.attachmentId,
    chunkId: record.chunkId,
    chunkIndex: record.chunkIndex,
    text: record.text,
    embedding: record.embedding,
    metadata: {
      filename: record.filename,
      charStart: record.charStart,
      charEnd: record.charEnd,
      pageNumber: record.pageNumber ?? null
    }
  })))
}

async function queryMongoChunks({ userId, documentId, queryEmbedding, topK }) {
  const userObjectId = new mongoose.Types.ObjectId(userId)
  const docObjectId = new mongoose.Types.ObjectId(documentId)
  const vectorIndexName = process.env.MONGODB_VECTOR_INDEX?.trim() || 'document_chunks_vector_index'

  try {
    const atlasResults = await DocumentChunk.aggregate([
      {
        $vectorSearch: {
          index: vectorIndexName,
          path: 'embedding',
          queryVector: queryEmbedding,
          numCandidates: Math.max(topK * 10, 50),
          limit: topK,
          filter: {
            userId: userObjectId,
            documentId: docObjectId
          }
        }
      },
      {
        $project: {
          chunkId: 1,
          chunkIndex: 1,
          text: 1,
          metadata: 1,
          score: { $meta: 'vectorSearchScore' }
        }
      }
    ])

    if (Array.isArray(atlasResults) && atlasResults.length > 0) {
      return atlasResults.map(item => ({
        chunkId: item.chunkId,
        chunkIndex: item.chunkIndex,
        text: item.text,
        filename: item.metadata?.filename || '',
        pageNumber: item.metadata?.pageNumber ?? null,
        score: typeof item.score === 'number' ? item.score : 0
      }))
    }
  } catch {
    // Local MongoDB instances without Atlas Search do not support $vectorSearch; fall back to cosine similarity.
  }

  const chunks = await DocumentChunk.find({ userId: userObjectId, documentId: docObjectId })
    .select('chunkId chunkIndex text embedding metadata')
    .lean()

  return chunks
    .map(chunk => ({
      chunkId: chunk.chunkId,
      chunkIndex: chunk.chunkIndex,
      text: chunk.text,
      filename: chunk.metadata?.filename || '',
      pageNumber: chunk.metadata?.pageNumber ?? null,
      score: cosineSimilarity(queryEmbedding, chunk.embedding)
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
}

async function deleteMongoChunks({ userId, documentId }) {
  await DocumentChunk.deleteMany({
    userId: new mongoose.Types.ObjectId(userId),
    documentId: new mongoose.Types.ObjectId(documentId)
  })
}

async function upsertPineconeChunks(records) {
  const index = getPineconeIndex()
  const vectors = records.map(record => ({
    id: record.chunkId,
    values: record.embedding,
    metadata: {
      documentId: String(record.documentId),
      userId: String(record.userId),
      attachmentId: String(record.attachmentId),
      taskId: record.taskId ? String(record.taskId) : '',
      chunkId: record.chunkId,
      chunkIndex: record.chunkIndex,
      filename: record.filename,
      pageNumber: record.pageNumber ?? 0,
      text: record.text
    }
  }))

  try {
    for (let i = 0; i < vectors.length; i += 100) {
      await index.upsert(vectors.slice(i, i + 100))
    }
  } catch (error) {
    console.error('Pinecone upsert failed:', error)
    throw new HttpError(502, 'Vector database storage failed')
  }
}

async function queryPineconeChunks({ userId, documentId, queryEmbedding, topK }) {
  const index = getPineconeIndex()
  try {
    const result = await index.query({
      vector: queryEmbedding,
      topK,
      includeMetadata: true,
      filter: {
        userId: { $eq: String(userId) },
        documentId: { $eq: String(documentId) }
      }
    })
    return (result?.matches || []).map(match => ({
      chunkId: match.id,
      chunkIndex: Number(match.metadata?.chunkIndex ?? 0),
      text: String(match.metadata?.text || ''),
      filename: String(match.metadata?.filename || ''),
      pageNumber: match.metadata?.pageNumber ? Number(match.metadata.pageNumber) : null,
      score: typeof match.score === 'number' ? match.score : 0
    }))
  } catch (error) {
    console.error('Pinecone query failed:', error)
    throw new HttpError(502, 'Vector database search failed')
  }
}

async function deletePineconeChunks({ userId, documentId }) {
  const index = getPineconeIndex()
  try {
    await index.deleteMany({
      userId: { $eq: String(userId) },
      documentId: { $eq: String(documentId) }
    })
  } catch (error) {
    console.error('Pinecone delete failed:', error)
    throw new HttpError(502, 'Vector database cleanup failed')
  }
}

/**
 * Stores document chunk embeddings in the configured vector database.
 */
export async function upsertDocumentChunks(records, provider = getVectorProvider()) {
  if (!records.length) return
  if (provider === 'pinecone') {
    return upsertPineconeChunks(records)
  }
  return upsertMongoChunks(records)
}

/**
 * Searches for the most semantically similar chunks for a user's document.
 */
export async function querySimilarChunks({ userId, documentId, queryEmbedding, topK = 5, provider = getVectorProvider() }) {
  if (provider === 'pinecone') {
    return queryPineconeChunks({ userId, documentId, queryEmbedding, topK })
  }
  return queryMongoChunks({ userId, documentId, queryEmbedding, topK })
}

/**
 * Deletes all vectors belonging to a user's document from the vector database.
 */
export async function deleteDocumentVectors({ userId, documentId, provider = getVectorProvider() }) {
  if (provider === 'pinecone') {
    return deletePineconeChunks({ userId, documentId })
  }
  return deleteMongoChunks({ userId, documentId })
}
