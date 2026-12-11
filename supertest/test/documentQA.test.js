import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { jest } from '@jest/globals'
import request from 'supertest'

const backendPkgUrl = pathToFileURL(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../pulseworks-backend/package.json')
).href
const pdfParseEntry = import.meta.resolve('pdf-parse', backendPkgUrl)
const mammothEntry = import.meta.resolve('mammoth', backendPkgUrl)

process.env.JWT_SECRET = 'jest-test-secret-that-is-at-least-32-bytes'
process.env.OPENROUTER_API_KEY = 'test-openrouter-key'
process.env.VECTOR_DB_PROVIDER = 'mongodb'

const ADMIN_ID = '507f1f77bcf86cd799439011'
const MEMBER_ID = '507f1f77bcf86cd799439012'
const OTHER_MEMBER_ID = '507f1f77bcf86cd799439015'
const DOC_ID = '507f1f77bcf86cd799439021'

const User = {
  findById: jest.fn()
}
const Task = {
  findById: jest.fn()
}
const Document = {
  findOne: jest.fn(),
  find: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
  findByIdAndDelete: jest.fn()
}
const DocumentChunk = {
  insertMany: jest.fn(),
  aggregate: jest.fn(),
  find: jest.fn(),
  deleteMany: jest.fn()
}

const mockRequestAIJson = jest.fn()

jest.unstable_mockModule('../../pulseworks-backend/src/models/User.js', () => ({ default: User }))
jest.unstable_mockModule('../../pulseworks-backend/src/models/Task.js', () => ({ default: Task }))
jest.unstable_mockModule('../../pulseworks-backend/src/models/Document.js', () => ({ default: Document }))
jest.unstable_mockModule('../../pulseworks-backend/src/models/DocumentChunk.js', () => ({ default: DocumentChunk }))
jest.unstable_mockModule('../../pulseworks-backend/src/services/aiProvider.js', () => ({
  requestAIJson: mockRequestAIJson
}))

// Keep real documentParser and textChunker for TXT and validation tests, and mock pdf-parse / mammoth for deterministic unit coverage
const mockPdfGetText = jest.fn()
const mockPdfDestroy = jest.fn(async () => {})
jest.unstable_mockModule(pdfParseEntry, () => ({
  PDFParse: jest.fn(() => ({
    getText: mockPdfGetText,
    destroy: mockPdfDestroy
  }))
}))
const mockMammothExtract = jest.fn()
jest.unstable_mockModule(mammothEntry, () => ({
  default: { extractRawText: mockMammothExtract }
}))

const { default: app } = await import('../../pulseworks-backend/src/app.js')
const { AUTH_COOKIE_NAME, createAuthToken } = await import('../../pulseworks-backend/src/middleware/authMiddleware.js')
const { chunkText } = await import('../../pulseworks-backend/src/services/textChunker.js')
const { generateEmbedding, EMBEDDING_DIMENSIONS } = await import('../../pulseworks-backend/src/services/embeddingService.js')
const { NOT_FOUND_ANSWER } = await import('../../pulseworks-backend/src/services/ragService.js')

function query(value) {
  const result = {
    select: jest.fn(() => result),
    sort: jest.fn(() => result),
    limit: jest.fn(() => result),
    lean: jest.fn(() => result),
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject)
    },
    catch(reject) {
      return Promise.resolve(value).catch(reject)
    }
  }
  return result
}

const member = {
  _id: MEMBER_ID,
  id: MEMBER_ID,
  name: 'Test Member',
  email: 'member@example.com',
  role: 'Member',
  isActive: true
}
const otherMember = {
  _id: OTHER_MEMBER_ID,
  id: OTHER_MEMBER_ID,
  name: 'Other Member',
  email: 'other@example.com',
  role: 'Member',
  isActive: true
}
const users = new Map([
  [MEMBER_ID, member],
  [OTHER_MEMBER_ID, otherMember]
])

function authCookie(userId) {
  return `${AUTH_COOKIE_NAME}=${createAuthToken(userId)}`
}

const storedDoc = {
  id: DOC_ID,
  _id: DOC_ID,
  userId: MEMBER_ID,
  taskId: null,
  attachmentId: 'att-1',
  filename: 'att-1',
  originalName: 'policy.txt',
  mimeType: 'text/plain',
  sizeBytes: 120,
  contentHash: 'abc123',
  chunkCount: 1,
  vectorProvider: 'mongodb',
  status: 'indexed'
}

beforeEach(async () => {
  jest.clearAllMocks()
  User.findById.mockImplementation(id => query(users.get(id) || null))
  Document.findOne.mockReturnValue(query(null))
  Document.find.mockReturnValue(query([storedDoc]))
  Document.findById.mockReturnValue(query(storedDoc))
  Document.create.mockImplementation(async input => ({ ...input, id: input._id.toString() }))
  Document.findByIdAndDelete.mockReturnValue(query(storedDoc))

  const realChunkVector = await generateEmbedding('PulseWorks employees receive 20 days of annual paid time off.')
  DocumentChunk.insertMany.mockResolvedValue([])
  DocumentChunk.aggregate.mockRejectedValue(new Error('Atlas $vectorSearch not available locally'))
  DocumentChunk.find.mockReturnValue(query([
    {
      chunkId: `${DOC_ID}_chunk_0`,
      chunkIndex: 0,
      text: 'PulseWorks employees receive 20 days of annual paid time off.',
      embedding: realChunkVector,
      metadata: { filename: 'policy.txt' }
    }
  ]))
  DocumentChunk.deleteMany.mockResolvedValue({ deletedCount: 1 })

  mockRequestAIJson.mockResolvedValue({
    answer: 'PulseWorks employees receive 20 days of annual paid time off.',
    citedSourceIds: [1]
  })
  mockPdfGetText.mockResolvedValue({
    text: 'Quarterly revenue grew by 24% in Q3 2026.',
    pages: [{ num: 2, text: 'Quarterly revenue grew by 24% in Q3 2026.' }]
  })
  mockMammothExtract.mockResolvedValue({ value: 'Security policy requires MFA for all admins.' })
})

describe('Text Chunker', () => {
  test('splits long text into overlapping chunks', () => {
    const longText = 'Sentence one. '.repeat(120)
    const chunks = chunkText(longText, { chunkSize: 300, chunkOverlap: 50 })
    expect(chunks.length).toBeGreaterThan(2)
    expect(chunks[0].chunkIndex).toBe(0)
    expect(chunks[1].chunkIndex).toBe(1)
  })
})

describe('Document Q&A API', () => {
  test('uploads and indexes a valid TXT document', async () => {
    const response = await request(app)
      .post('/api/documents/upload')
      .set('Cookie', authCookie(MEMBER_ID))
      .attach('document', Buffer.from('PulseWorks employees receive 20 days of annual paid time off.'), {
        filename: 'policy.txt',
        contentType: 'text/plain'
      })

    expect(response.statusCode).toBe(201)
    expect(response.body.data.document.originalName).toBe('policy.txt')
    expect(DocumentChunk.insertMany).toHaveBeenCalledTimes(1)
    const insertedChunks = DocumentChunk.insertMany.mock.calls[0][0]
    expect(insertedChunks[0].embedding).toHaveLength(EMBEDDING_DIMENSIONS)
    expect(Document.create).toHaveBeenCalledTimes(1)
  })

  test('uploads and indexes a valid PDF document', async () => {
    const response = await request(app)
      .post('/api/documents/upload')
      .set('Cookie', authCookie(MEMBER_ID))
      .attach('document', Buffer.from('%PDF-1.4 fake pdf bytes'), {
        filename: 'report.pdf',
        contentType: 'application/pdf'
      })

    expect(response.statusCode).toBe(201)
    expect(mockPdfGetText).toHaveBeenCalledTimes(1)
    expect(response.body.data.document.mimeType).toBe('application/pdf')
  })

  test('uploads and indexes a valid DOCX document', async () => {
    const response = await request(app)
      .post('/api/documents/upload')
      .set('Cookie', authCookie(MEMBER_ID))
      .attach('document', Buffer.from('PK fake docx bytes'), {
        filename: 'security.docx',
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      })

    expect(response.statusCode).toBe(201)
    expect(mockMammothExtract).toHaveBeenCalledTimes(1)
  })

  test('rejects unsupported file types', async () => {
    const response = await request(app)
      .post('/api/documents/upload')
      .set('Cookie', authCookie(MEMBER_ID))
      .attach('document', Buffer.from('console.log(1)'), {
        filename: 'script.js',
        contentType: 'application/javascript'
      })

    expect(response.statusCode).toBe(415)
  })

  test('rejects empty and corrupted documents gracefully', async () => {
    const emptyRes = await request(app)
      .post('/api/documents/upload')
      .set('Cookie', authCookie(MEMBER_ID))
      .attach('document', Buffer.alloc(0), {
        filename: 'empty.txt',
        contentType: 'text/plain'
      })

    mockPdfGetText.mockRejectedValueOnce(new Error('Invalid PDF structure'))
    const corruptRes = await request(app)
      .post('/api/documents/upload')
      .set('Cookie', authCookie(MEMBER_ID))
      .attach('document', Buffer.from('not-a-pdf'), {
        filename: 'corrupt.pdf',
        contentType: 'application/pdf'
      })

    expect(emptyRes.statusCode).toBe(400)
    expect(corruptRes.statusCode).toBe(422)
  })

  test('asks a question and returns grounded answer with sources', async () => {
    const response = await request(app)
      .post(`/api/documents/${DOC_ID}/ask`)
      .set('Cookie', authCookie(MEMBER_ID))
      .send({ question: 'How many PTO days do employees receive?' })

    expect(response.statusCode).toBe(200)
    expect(response.body.data.answer).toContain('20 days')
    expect(response.body.data.sources).toHaveLength(1)
    expect(response.body.data.sources[0].filename).toBe('policy.txt')
  })

  test('returns standard fallback when answer is unavailable in document', async () => {
    mockRequestAIJson.mockResolvedValueOnce({
      answer: NOT_FOUND_ANSWER,
      citedSourceIds: []
    })

    const response = await request(app)
      .post(`/api/documents/${DOC_ID}/ask`)
      .set('Cookie', authCookie(MEMBER_ID))
      .send({ question: 'What is the CEO favorite color?' })

    expect(response.statusCode).toBe(200)
    expect(response.body.data.answer).toBe(NOT_FOUND_ANSWER)
    expect(response.body.data.sources).toEqual([])
  })

  test('prevents cross-user access to another user document', async () => {
    const getRes = await request(app)
      .get(`/api/documents/${DOC_ID}`)
      .set('Cookie', authCookie(OTHER_MEMBER_ID))
    const askRes = await request(app)
      .post(`/api/documents/${DOC_ID}/ask`)
      .set('Cookie', authCookie(OTHER_MEMBER_ID))
      .send({ question: 'Summarize this' })
    const delRes = await request(app)
      .delete(`/api/documents/${DOC_ID}`)
      .set('Cookie', authCookie(OTHER_MEMBER_ID))

    expect(getRes.statusCode).toBe(403)
    expect(askRes.statusCode).toBe(403)
    expect(delRes.statusCode).toBe(403)
  })

  test('deletes document and its vectors', async () => {
    const response = await request(app)
      .delete(`/api/documents/${DOC_ID}`)
      .set('Cookie', authCookie(MEMBER_ID))

    expect(response.statusCode).toBe(204)
    expect(DocumentChunk.deleteMany).toHaveBeenCalledTimes(1)
    expect(Document.findByIdAndDelete).toHaveBeenCalledWith(DOC_ID)
  })

  test('handles vector database failures gracefully', async () => {
    DocumentChunk.insertMany.mockRejectedValueOnce(new Error('DB write error'))

    const response = await request(app)
      .post('/api/documents/upload')
      .set('Cookie', authCookie(MEMBER_ID))
      .attach('document', Buffer.from('Some valid content here.'), {
        filename: 'valid.txt',
        contentType: 'text/plain'
      })

    expect(response.statusCode).toBe(500)
  })

  test('falls back to local cosine similarity when Atlas $vectorSearch returns empty array and answers GreenCart question', async () => {
    const greenCartText = '1. Project Overview\nThe GreenCart Delivery Tracker is a web application designed to help small grocery stores monitor local deliveries.'
    const greenCartVec = await generateEmbedding(greenCartText)
    DocumentChunk.aggregate.mockResolvedValueOnce([])
    DocumentChunk.find.mockReturnValueOnce(query([
      {
        chunkId: `${DOC_ID}_chunk_0`,
        chunkIndex: 0,
        text: greenCartText,
        embedding: greenCartVec,
        metadata: { filename: 'PulseWorks_PDF_Chat_Test_Document.pdf', pageNumber: 1 }
      }
    ]))
    mockRequestAIJson.mockResolvedValueOnce({
      answer: 'The GreenCart Delivery Tracker is a web application designed to help small grocery stores monitor local deliveries.',
      citedSourceIds: [1]
    })

    const response = await request(app)
      .post(`/api/documents/${DOC_ID}/ask`)
      .set('Cookie', authCookie(MEMBER_ID))
      .send({ question: 'What is the main purpose of the GreenCart Delivery Tracker?' })

    expect(response.statusCode).toBe(200)
    expect(response.body.data.answer).toBe('The GreenCart Delivery Tracker is a web application designed to help small grocery stores monitor local deliveries.')
    expect(response.body.data.sources).toHaveLength(1)
    expect(response.body.data.sources[0].pageNumber).toBe(1)
    const aiCallPayload = JSON.parse(mockRequestAIJson.mock.calls[0][0].userContent)
    expect(aiCallPayload.excerpts[0].excerpt).toContain('GreenCart Delivery Tracker')
  })
})
