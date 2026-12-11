import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import mammoth from 'mammoth'
import { PDFParse } from 'pdf-parse'
import { HttpError } from '../middleware/errors.js'

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024 // 10 MB

export const SUPPORTED_DOCUMENT_TYPES = new Map([
  ['application/pdf', '.pdf'],
  ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.docx'],
  ['text/plain', '.txt']
])

const EXTENSION_TO_MIME = new Map([
  ['.pdf', 'application/pdf'],
  ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['.txt', 'text/plain']
])

/**
 * Resolves and validates a document's MIME type from its declared mimetype and filename extension.
 */
export function resolveDocumentMimeType(mimetype, originalName = '') {
  const ext = path.extname(originalName).toLowerCase()
  if (SUPPORTED_DOCUMENT_TYPES.has(mimetype)) {
    return mimetype
  }
  if (EXTENSION_TO_MIME.has(ext) && (!mimetype || mimetype === 'application/octet-stream')) {
    return EXTENSION_TO_MIME.get(ext)
  }
  throw new HttpError(415, 'Unsupported file type. Please upload a PDF (.pdf), DOCX (.docx), or TXT (.txt) file.')
}

/**
 * Cleans and normalizes extracted document text for chunking and embedding.
 */
export function cleanDocumentText(rawText) {
  if (typeof rawText !== 'string') return ''
  return rawText
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/**
 * Computes a deterministic SHA-256 hash of the document buffer for deduplication.
 */
export function computeContentHash(buffer) {
  return createHash('sha256').update(buffer).digest('hex')
}

/**
 * Extracts and cleans readable text from a PDF, DOCX, or TXT file buffer (or disk path).
 */
export async function parseDocument({ buffer, filePath, mimetype, originalName }) {
  const resolvedMime = resolveDocumentMimeType(mimetype, originalName)
  const fileBuffer = buffer || (filePath ? await readFile(filePath) : null)

  if (!fileBuffer || fileBuffer.length === 0) {
    throw new HttpError(400, 'The uploaded document is empty.')
  }
  if (fileBuffer.length > MAX_DOCUMENT_SIZE_BYTES) {
    throw new HttpError(413, 'Document must be 10 MB or smaller.')
  }

  let rawText = ''
  let pages = null
  try {
    if (resolvedMime === 'application/pdf') {
      const parser = new PDFParse({ data: fileBuffer })
      try {
        const result = await parser.getText()
        if (Array.isArray(result?.pages) && result.pages.length > 0) {
          pages = result.pages
            .map((page, index) => ({
              pageNumber: Number.isInteger(page?.num) ? page.num : index + 1,
              text: cleanDocumentText(page?.text || '')
            }))
            .filter(page => page.text.length > 0)
          rawText = pages.map(page => page.text).join('\n\n')
        } else {
          rawText = result?.text || ''
        }
      } finally {
        await parser.destroy().catch(() => {})
      }
    } else if (resolvedMime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      const result = await mammoth.extractRawText({ buffer: fileBuffer })
      rawText = result?.value || ''
    } else if (resolvedMime === 'text/plain') {
      rawText = fileBuffer.toString('utf8')
    }
  } catch (error) {
    if (error instanceof HttpError) throw error
    throw new HttpError(422, 'Could not extract readable text from the document. The file may be corrupted or encrypted.')
  }

  const cleanedText = cleanDocumentText(rawText)
  if (!cleanedText) {
    throw new HttpError(422, 'No readable text was found in the uploaded document.')
  }

  return {
    text: cleanedText,
    pages,
    mimeType: resolvedMime,
    sizeBytes: fileBuffer.length,
    contentHash: computeContentHash(fileBuffer)
  }
}
