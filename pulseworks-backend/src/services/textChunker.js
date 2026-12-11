const DEFAULT_CHUNK_SIZE = 1000
const DEFAULT_CHUNK_OVERLAP = 200

/**
 * Splits cleaned document text (or page-annotated PDF pages) into overlapping chunks,
 * preferring paragraph and sentence boundaries.
 */
export function chunkText(text, options = {}) {
  const chunkSize = options.chunkSize ?? DEFAULT_CHUNK_SIZE
  const chunkOverlap = options.chunkOverlap ?? DEFAULT_CHUNK_OVERLAP

  if (Array.isArray(options.pages) && options.pages.length > 0) {
    const pageChunks = []
    let globalIndex = 0
    for (const page of options.pages) {
      const subChunks = chunkText(page.text, { chunkSize, chunkOverlap })
      for (const sub of subChunks) {
        pageChunks.push({
          ...sub,
          chunkIndex: globalIndex,
          pageNumber: page.pageNumber
        })
        globalIndex += 1
      }
    }
    return pageChunks
  }

  if (typeof text !== 'string' || !text.trim()) return []
  if (chunkSize < 100) throw new Error('chunkSize must be at least 100')
  if (chunkOverlap < 0 || chunkOverlap >= chunkSize) {
    throw new Error('chunkOverlap must be >= 0 and < chunkSize')
  }

  const normalized = text.trim()
  if (normalized.length <= chunkSize) {
    return [{
      chunkIndex: 0,
      text: normalized,
      charStart: 0,
      charEnd: normalized.length
    }]
  }

  const chunks = []
  let start = 0
  let chunkIndex = 0

  while (start < normalized.length) {
    let end = Math.min(start + chunkSize, normalized.length)

    if (end < normalized.length) {
      const slice = normalized.slice(start, end)
      const paragraphBreak = slice.lastIndexOf('\n\n')
      const sentenceBreak = Math.max(
        slice.lastIndexOf('. '),
        slice.lastIndexOf('? '),
        slice.lastIndexOf('! '),
        slice.lastIndexOf('\n')
      )

      if (paragraphBreak > chunkSize * 0.5) {
        end = start + paragraphBreak + 2
      } else if (sentenceBreak > chunkSize * 0.5) {
        end = start + sentenceBreak + 1
      } else {
        const wordBreak = slice.lastIndexOf(' ')
        if (wordBreak > chunkSize * 0.5) {
          end = start + wordBreak
        }
      }
    }

    const chunkBody = normalized.slice(start, end).trim()
    if (chunkBody) {
      chunks.push({
        chunkIndex,
        text: chunkBody,
        charStart: start,
        charEnd: end
      })
      chunkIndex += 1
    }

    if (end >= normalized.length) break
    const nextStart = end - chunkOverlap
    start = nextStart > start ? nextStart : end
  }

  return chunks
}
