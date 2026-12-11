import { useEffect, useState } from 'react'
import { FileText, Send, Trash2, Upload } from 'lucide-react'
import {
  askDocumentQuestion,
  deleteDocument,
  getDocuments,
  isDocumentFile,
  uploadDocument
} from '../services/documentQaApi'

const MAX_DOC_SIZE = 10 * 1024 * 1024

export default function DocumentQAPanel({ taskId, onSessionExpired }) {
  const [documents, setDocuments] = useState([])
  const [selectedDocId, setSelectedDocId] = useState('')
  const [loadingDocs, setLoadingDocs] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const [answer, setAnswer] = useState('')
  const [sources, setSources] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoadingDocs(true)
    getDocuments(taskId)
      .then(list => {
        if (!active) return
        setDocuments(list)
        if (list.length > 0) setSelectedDocId(list[0].id)
      })
      .catch(err => {
        if (!active) return
        if (err.status === 401 && onSessionExpired) onSessionExpired()
        else setError(err.message || 'Could not load attached documents.')
      })
      .finally(() => {
        if (active) setLoadingDocs(false)
      })
    return () => { active = false }
  }, [taskId, onSessionExpired])

  async function handleFileChange(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setError('')
    if (!isDocumentFile(file)) {
      setError('Unsupported file type. Choose a PDF (.pdf), DOCX (.docx), or TXT (.txt) file.')
      return
    }
    if (file.size === 0) {
      setError('The selected document is empty.')
      return
    }
    if (file.size > MAX_DOC_SIZE) {
      setError('Document must be 10 MB or smaller.')
      return
    }

    setUploading(true)
    try {
      const result = await uploadDocument(file, taskId)
      const doc = result.document
      setDocuments(current => {
        const exists = current.some(item => item.id === doc.id)
        return exists ? current : [doc, ...current]
      })
      setSelectedDocId(doc.id)
      setAnswer('')
      setSources([])
    } catch (err) {
      if (err.status === 401 && onSessionExpired) onSessionExpired()
      else setError(err.message || 'Could not process the document.')
    } finally {
      setUploading(false)
    }
  }

  async function handleAsk(event) {
    event.preventDefault()
    const trimmed = question.trim()
    if (!trimmed || !selectedDocId || asking) return

    setAsking(true)
    setError('')
    try {
      const result = await askDocumentQuestion(selectedDocId, trimmed)
      setAnswer(result.answer)
      setSources(result.sources || [])
    } catch (err) {
      if (err.status === 401 && onSessionExpired) onSessionExpired()
      else setError(err.message || 'Could not answer your question.')
    } finally {
      setAsking(false)
    }
  }

  async function handleDelete(docId) {
    setError('')
    try {
      await deleteDocument(docId)
      setDocuments(current => {
        const next = current.filter(item => item.id !== docId)
        if (selectedDocId === docId) {
          setSelectedDocId(next[0]?.id || '')
          setAnswer('')
          setSources([])
        }
        return next
      })
    } catch (err) {
      if (err.status === 401 && onSessionExpired) onSessionExpired()
      else setError(err.message || 'Could not delete the document.')
    }
  }

  return (
    <div className="doc-qa-panel">
      <div className="doc-qa-header">
        <strong><FileText size={13} /> Document Q&amp;A</strong>
        <label className="button-secondary doc-qa-upload-btn">
          <Upload size={12} />
          <span>{uploading ? 'Indexing…' : 'Upload PDF / DOCX / TXT'}</span>
          <input
            type="file"
            accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            onChange={handleFileChange}
            disabled={uploading}
          />
        </label>
      </div>

      {loadingDocs && <p className="doc-qa-empty">Loading documents…</p>}

      {!loadingDocs && documents.length === 0 && (
        <p className="doc-qa-empty">No document attached yet. Upload a PDF, DOCX, or TXT file to ask questions.</p>
      )}

      {!loadingDocs && documents.length > 0 && (
        <>
          <div className="doc-qa-selector">
            <select
              value={selectedDocId}
              onChange={e => {
                setSelectedDocId(e.target.value)
                setAnswer('')
                setSources([])
                setError('')
              }}
              aria-label="Select document"
            >
              {documents.map(doc => (
                <option key={doc.id} value={doc.id}>
                  {doc.originalName} ({doc.chunkCount} chunks)
                </option>
              ))}
            </select>
            {selectedDocId && (
              <button
                type="button"
                className="icon-button"
                title="Remove document"
                aria-label="Remove selected document"
                onClick={() => handleDelete(selectedDocId)}
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>

          <form className="doc-qa-form" onSubmit={handleAsk}>
            <input
              type="text"
              value={question}
              onChange={e => setQuestion(e.target.value)}
              placeholder="Ask a question about this document…"
              maxLength={1500}
              disabled={asking}
              aria-label="Question about document"
            />
            <button type="submit" className="button-primary" disabled={asking || !question.trim()}>
              <Send size={13} />
              <span>{asking ? 'Thinking…' : 'Ask'}</span>
            </button>
          </form>
        </>
      )}

      {error && <p className="field-error" role="alert">{error}</p>}

      {answer && (
        <div className="doc-qa-answer" role="status">
          <strong>Answer</strong>
          <p className="task-description">{answer}</p>
          {sources.length > 0 && (
            <div className="doc-qa-sources">
              <small>Sources</small>
              {sources.map(source => (
                <div className="doc-qa-source-item" key={source.chunkId}>
                  <span>{source.filename} · Chunk {source.chunkIndex + 1}</span>
                  <p>{source.excerpt}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
