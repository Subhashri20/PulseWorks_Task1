export const EMBEDDING_DIMENSIONS = 384

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from',
  'has', 'have', 'he', 'in', 'is', 'it', 'its', 'of', 'on', 'or',
  'that', 'the', 'to', 'was', 'were', 'will', 'with', 'this', 'these',
  'those', 'they', 'their', 'what', 'when', 'where', 'which', 'who', 'why', 'how'
])

function hashToken(token, seed = 2166136261) {
  let hash = seed >>> 0
  for (let i = 0; i < token.length; i += 1) {
    hash ^= token.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function tokenize(text) {
  if (typeof text !== 'string') return []
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(token => token.length > 1 && !STOP_WORDS.has(token))
}

function addFeature(vector, feature, weight) {
  const index = hashToken(feature, 2166136261) % EMBEDDING_DIMENSIONS
  const sign = (hashToken(feature, 2654435761) & 1) === 0 ? 1 : -1
  vector[index] += sign * weight
}

function embedLocally(text) {
  const vector = new Float64Array(EMBEDDING_DIMENSIONS)
  const tokens = tokenize(text)

  if (tokens.length === 0) {
    return Array.from(vector)
  }

  const termCounts = new Map()
  for (const token of tokens) {
    termCounts.set(token, (termCounts.get(token) || 0) + 1)
  }

  for (const [token, count] of termCounts) {
    const tfWeight = 1 + Math.log(count)
    addFeature(vector, `w:${token}`, tfWeight)

    if (token.length >= 4) {
      for (let i = 0; i <= token.length - 3; i += 1) {
        addFeature(vector, `g:${token.slice(i, i + 3)}`, 0.35)
      }
    }
  }

  for (let i = 0; i < tokens.length - 1; i += 1) {
    addFeature(vector, `b:${tokens[i]}_${tokens[i + 1]}`, 0.7)
  }

  let normSq = 0
  for (let i = 0; i < EMBEDDING_DIMENSIONS; i += 1) {
    normSq += vector[i] * vector[i]
  }
  const norm = Math.sqrt(normSq)
  if (norm === 0) {
    return Array.from(vector)
  }

  const normalized = new Array(EMBEDDING_DIMENSIONS)
  for (let i = 0; i < EMBEDDING_DIMENSIONS; i += 1) {
    normalized[i] = Number((vector[i] / norm).toFixed(6))
  }
  return normalized
}

/**
 * Generates deterministic 384-dimensional local L2-normalized embedding vectors
 * without requiring any external embedding API key.
 */
export async function generateEmbeddings(texts) {
  if (!Array.isArray(texts) || texts.length === 0) return []
  return texts.map(text => embedLocally(text))
}

/**
 * Generates a single 384-dimensional local L2-normalized embedding vector.
 */
export async function generateEmbedding(text) {
  return embedLocally(text)
}
