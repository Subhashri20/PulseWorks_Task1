import { useEffect, useState } from 'react'
import { X, Plus, CalendarDays, ImagePlus } from 'lucide-react'
import { taskSchema } from '../validation/taskSchema'

const today = new Date().toISOString().slice(0, 10)
const empty = { title: '', description: '', priority: 'Medium', status: 'To do', dueDate: today, assignee: '' }
const maxAttachmentSize = 5 * 1024 * 1024
const acceptedImageTypes = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp'])

export default function TaskForm({ onClose, onCreate, user }) {
  const [values, setValues] = useState(() => ({ ...empty, assignee: user.role === 'Member' ? user.email : '' }))
  const [errors, setErrors] = useState({})
  const [attempted, setAttempted] = useState(false)
  const [attachment, setAttachment] = useState(null)
  const [attachmentError, setAttachmentError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [previewUrl, setPreviewUrl] = useState('')

  useEffect(() => {
    if (!attachment) {
      setPreviewUrl('')
      return undefined
    }
    const url = URL.createObjectURL(attachment)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [attachment])

  const update = (key, value) => {
    setValues(current => ({ ...current, [key]: value }))
    if (errors[key]) setErrors(current => ({ ...current, [key]: undefined }))
  }
  const chooseAttachment = event => {
    const file = event.target.files?.[0]
    setSubmitError('')
    if (!file) {
      setAttachment(null)
      setAttachmentError('')
      return
    }
    if (!acceptedImageTypes.has(file.type)) {
      setAttachment(null)
      setAttachmentError('Choose a JPEG, PNG, GIF, or WebP image.')
      event.target.value = ''
      return
    }
    if (file.size > maxAttachmentSize) {
      setAttachment(null)
      setAttachmentError('Image must be 5 MB or smaller.')
      event.target.value = ''
      return
    }
    setAttachment(file)
    setAttachmentError('')
  }
  const submit = async event => {
    event.preventDefault()
    if (isSubmitting) return
    setAttempted(true)
    const result = taskSchema.safeParse(values)
    if (!result.success) {
      setErrors(result.error.flatten().fieldErrors)
      return
    }
    setIsSubmitting(true)
    setSubmitError('')
    try {
      await onCreate(result.data, attachment)
      setValues({ ...empty, assignee: user.role === 'Member' ? user.email : '' }); setErrors({}); setAttempted(false); setAttachment(null)
    } catch (error) {
      setSubmitError(error.message || 'Could not create the task. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }
  const error = key => errors[key]?.[0]
  return (
    <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <section className="task-modal" role="dialog" aria-modal="true" aria-labelledby="form-title">
        <div className="modal-heading"><div><span className="modal-kicker">TASK MANAGEMENT</span><h2 id="form-title">Create a task</h2><p>Give your team a clear next step.</p></div><button className="icon-button" onClick={onClose} aria-label="Close"><X size={19} /></button></div>
        <form onSubmit={submit} noValidate>
          <label className="field-label">Task title <span>*</span><input autoFocus value={values.title} onChange={e => update('title', e.target.value)} placeholder="e.g. Prepare product launch" maxLength={80} aria-invalid={!!error('title')} />{error('title') && <small className="field-error">{error('title')}</small>}</label>
          <label className="field-label">Description <span className="optional">(optional)</span><textarea rows="3" value={values.description} onChange={e => update('description', e.target.value)} placeholder="Add a little context..." maxLength={300} /> <small className="field-hint">{values.description.length}/300 characters</small>{error('description') && <small className="field-error">{error('description')}</small>}</label>
          <label className="field-label attachment-field">Image attachment <span className="optional">(optional · max 5 MB)</span><span className="attachment-picker"><ImagePlus size={16}/><span>Choose image</span><input type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={chooseAttachment} aria-label="Choose task image attachment"/></span>{attachmentError && <small className="field-error">{attachmentError}</small>}{previewUrl && <span className="attachment-preview"><img src={previewUrl} alt="Selected task attachment preview"/><span>{attachment.name}</span><button type="button" className="button-secondary" onClick={() => { setAttachment(null); setAttachmentError('') }}>Remove</button></span>}</label>
          <div className="form-grid">
            <label className="field-label">Priority<select value={values.priority} onChange={e => update('priority', e.target.value)}><option>Low</option><option>Medium</option><option>High</option></select></label>
            <label className="field-label">Status<select value={values.status} onChange={e => update('status', e.target.value)}><option>To do</option><option>In progress</option><option>Done</option></select></label>
          </div>
          <div className="form-grid">
            <label className="field-label">Due date <span>*</span><div className="input-icon"><CalendarDays size={15} /><input type="date" min={today} value={values.dueDate} onChange={e => update('dueDate', e.target.value)} /></div>{error('dueDate') && <small className="field-error">{error('dueDate')}</small>}</label>
            <label className="field-label">Assignee email <span>*</span><input type="email" value={values.assignee} onChange={e => update('assignee', e.target.value)} placeholder="name@company.com" readOnly={user.role === 'Member'} />{user.role === 'Member' && <small className="field-hint">Members can only create tasks assigned to themselves.</small>}{error('assignee') && <small className="field-error">{error('assignee')}</small>}</label>
          </div>
          {attempted && Object.keys(errors).length > 0 && <div className="validation-note">Please fix the highlighted fields to continue.</div>}
          {submitError && <div className="validation-note">{submitError}</div>}
          <div className="modal-actions"><button type="button" className="button-secondary" onClick={onClose} disabled={isSubmitting}>Cancel</button><button type="submit" className="button-primary" disabled={isSubmitting}><Plus size={16} /> {isSubmitting ? 'Uploading…' : 'Create task'}</button></div>
        </form>
      </section>
    </div>
  )
}
