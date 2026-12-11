import { useEffect, useState } from 'react'
import { FileText, MessageSquare, Plus, Send, Sparkles, Trash2, Upload } from 'lucide-react'
import {
  askDocumentQuestion,
  deleteDocument,
  getDocuments,
  uploadDocument
} from '../services/documentQaApi'

const MAX_PDF_SIZE = 10 * 1024 * 1024

function isPdfFile(file) {
  if (!file) return false
  const name = (file.name || '').toLowerCase()
  return file.type === 'application/pdf' || name.endsWith('.pdf')
}

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB'
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function PDFChat({ onSessionExpired }) {
  const [documents, setDocuments] = useState([])
  const [selectedDocId, setSelectedDocId] = useState('')
  const [loadingDocs, setLoadingDocs] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const [conversations, setConversations] = useState({})
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoadingDocs(true)
    getDocuments()
      .then(list => {
        if (!active) return
        const pdfDocs = list.filter(doc => doc.mimeType === 'application/pdf' || (doc.originalName || '').toLowerCase().endsWith('.pdf'))
        setDocuments(pdfDocs)
        if (pdfDocs.length > 0) setSelectedDocId(pdfDocs[0].id)
      })
      .catch(err => {
        if (!active) return
        if (err.status === 401 && onSessionExpired) onSessionExpired()
        else setError(err.message || 'Could not load your uploaded PDFs.')
      })
      .finally(() => {
        if (active) setLoadingDocs(false)
      })
    return () => { active = false }
  }, [onSessionExpired])

  const activeDoc = documents.find(doc => doc.id === selectedDocId) || null
  const activeMessages = selectedDocId ? (conversations[selectedDocId] || []) : []

  async function handleFileUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setError('')
    if (!isPdfFile(file)) {
      setError('Please choose a valid PDF (.pdf) file.')
      return
    }
    if (file.size === 0) {
      setError('The selected PDF file is empty.')
      return
    }
    if (file.size > MAX_PDF_SIZE) {
      setError('PDF must be 10 MB or smaller.')
      return
    }

    setUploading(true)
    try {
      const result = await uploadDocument(file)
      const doc = result.document
      setDocuments(current => {
        const exists = current.some(item => item.id === doc.id)
        return exists ? current : [doc, ...current]
      })
      setSelectedDocId(doc.id)
      setConversations(current => ({
        ...current,
        [doc.id]: current[doc.id] || []
      }))
    } catch (err) {
      if (err.status === 401 && onSessionExpired) onSessionExpired()
      else setError(err.message || 'Could not process the PDF document.')
    } finally {
      setUploading(false)
    }
  }

  async function handleAsk(event) {
    event.preventDefault()
    const trimmed = question.trim()
    if (!trimmed || !selectedDocId || asking) return

    const targetDocId = selectedDocId
    const userMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed
    }

    setConversations(current => ({
      ...current,
      [targetDocId]: [...(current[targetDocId] || []), userMessage]
    }))
    setQuestion('')
    setAsking(true)
    setError('')

    try {
      const result = await askDocumentQuestion(targetDocId, trimmed)
      const assistantMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        text: result.answer,
        sources: result.sources || []
      }
      setConversations(current => ({
        ...current,
        [targetDocId]: [...(current[targetDocId] || []), assistantMessage]
      }))
    } catch (err) {
      if (err.status === 401 && onSessionExpired) onSessionExpired()
      else setError(err.message || 'Could not generate an answer for your question.')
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
        }
        return next
      })
      setConversations(current => {
        const copy = { ...current }
        delete copy[docId]
        return copy
      })
    } catch (err) {
      if (err.status === 401 && onSessionExpired) onSessionExpired()
      else setError(err.message || 'Could not delete the PDF document.')
    }
  }

  function startNewConversation() {
    if (!selectedDocId) return
    setConversations(current => ({
      ...current,
      [selectedDocId]: []
    }))
    setError('')
  }

  return (
    <>
      <div className="page-intro">
        <div>
          <div className="page-eyebrow">DOCUMENT INTELLIGENCE</div>
          <h1>PDF Chat</h1>
          <p>Upload any PDF and ask grounded questions with source references.</p>
        </div>
        <label className="button-primary pdf-upload-cta">
          <Upload size={16} />
          <span>{uploading ? 'Indexing PDF…' : 'Upload PDF'}</span>
          <input
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileUpload}
            disabled={uploading}
          />
        </label>
      </div>

      <div className="pdf-chat-layout">
        <aside className="panel pdf-sidebar-panel">
          <div className="section-heading">
            <div>
              <div className="section-kicker">YOUR DOCUMENTS</div>
              <h2>Uploaded PDFs</h2>
              <p>Select a document or upload a new one.</p>
            </div>
          </div>

          <label className="pdf-dropzone">
            <Plus size={16} />
            <span>{uploading ? 'Processing PDF…' : 'Choose a PDF (max 10 MB)'}</span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              onChange={handleFileUpload}
              disabled={uploading}
            />
          </label>

          {loadingDocs && <p className="pdf-muted-note">Loading your PDFs…</p>}

          {!loadingDocs && documents.length === 0 && (
            <p className="pdf-muted-note">No PDFs uploaded yet. Upload a PDF to start chatting.</p>
          )}

          {!loadingDocs && documents.length > 0 && (
            <div className="pdf-doc-list" role="list">
              {documents.map(doc => (
                <div
                  key={doc.id}
                  role="listitem"
                  className={`pdf-doc-item ${doc.id === selectedDocId ? 'is-active' : ''}`}
                >
                  <button
                    type="button"
                    className="pdf-doc-select"
                    onClick={() => {
                      setSelectedDocId(doc.id)
                      setError('')
                    }}
                  >
                    <FileText size={15} />
                    <span>
                      <strong>{doc.originalName}</strong>
                      <small>{formatFileSize(doc.sizeBytes)} · {doc.chunkCount} chunks</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    title="Delete PDF"
                    aria-label={`Delete ${doc.originalName}`}
                    onClick={() => handleDelete(doc.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </aside>

        <section className="panel pdf-conversation-panel">
          {activeDoc ? (
            <>
              <div className="pdf-chat-topbar">
                <div className="pdf-active-file">
                  <span className="stat-icon purple-bg"><FileText size={16} /></span>
                  <div>
                    <strong>{activeDoc.originalName}</strong>
                    <small>{formatFileSize(activeDoc.sizeBytes)} · {activeDoc.chunkCount} indexed sections</small>
                  </div>
                </div>
                {activeMessages.length > 0 && (
                  <button type="button" className="button-secondary" onClick={startNewConversation}>
                    New chat
                  </button>
                )}
              </div>

              <div className="pdf-messages" aria-live="polite">
                {activeMessages.length === 0 ? (
                  <div className="empty-state pdf-empty-chat">
                    <div className="empty-icon"><Sparkles size={20} /></div>
                    <strong>Ask anything about {activeDoc.originalName}</strong>
                    <p>Your questions are answered strictly from this document with source references.</p>
                  </div>
                ) : (
                  activeMessages.map(msg => (
                    <div key={msg.id} className={`pdf-message pdf-message-${msg.role}`}>
                      <div className="pdf-message-label">
                        {msg.role === 'user' ? 'You' : <><Sparkles size={12} /> PulseWorks AI</>}
                      </div>
                      <p className="pdf-message-text">{msg.text}</p>
                      {msg.role === 'assistant' && Array.isArray(msg.sources) && msg.sources.length > 0 && (
                        <div className="doc-qa-sources">
                          <small>Sources</small>
                          {msg.sources.map(source => (
                            <div className="doc-qa-source-item" key={source.chunkId}>
                              <span>
                                {source.filename}
                                {source.pageNumber ? ` · Page ${source.pageNumber}` : ''}
                                {` · Chunk ${source.chunkIndex + 1}`}
                              </span>
                              <p>{source.excerpt}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}

                {asking && (
                  <div className="pdf-message pdf-message-assistant">
                    <div className="pdf-message-label"><Sparkles size={12} /> PulseWorks AI</div>
                    <p className="pdf-message-text pdf-thinking">Searching document and generating answer…</p>
                  </div>
                )}
              </div>

              {error && <p className="field-error" role="alert">{error}</p>}

              <form className="pdf-chat-form" onSubmit={handleAsk}>
                <input
                  type="text"
                  value={question}
                  onChange={e => setQuestion(e.target.value)}
                  placeholder={`Ask a question about ${activeDoc.originalName}…`}
                  maxLength={1500}
                  disabled={asking}
                  aria-label="Ask a question about the uploaded PDF"
                />
                <button type="submit" className="button-primary" disabled={asking || !question.trim()}>
                  <Send size={14} />
                  <span>{asking ? 'Sending…' : 'Send'}</span>
                </button>
              </form>
            </>
          ) : (
            <div className="empty-state pdf-empty-chat">
              <div className="empty-icon"><MessageSquare size={20} /></div>
              <strong>Start a PDF conversation</strong>
              <p>Upload a PDF document on the left or click Upload PDF above to ask questions about its content.</p>
              {error && <p className="field-error" role="alert">{error}</p>}
            </div>
          )}
        </section>
      </div>
    </>
  )
}
