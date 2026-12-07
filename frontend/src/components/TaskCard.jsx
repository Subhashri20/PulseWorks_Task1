import { CalendarDays, MoreHorizontal, Check, Circle, Clock3, Sparkles } from 'lucide-react'

const priorityClass = { High: 'priority-high', Medium: 'priority-medium', Low: 'priority-low' }
const statusClass = { 'To do': 'status-todo', 'In progress': 'status-progress', Done: 'status-done' }
export default function TaskCard({
  task, onToggle, onDelete, canDelete,
  onSummarize, summary, summaryError, isSummarizing
}) {
  const due = new Date(`${task.dueDate}T00:00:00`)
  const dueLabel = due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  return (
    <article className={`task-card ${task.status === 'Done' ? 'task-complete' : ''}`}>
      <button className={`task-check ${task.status === 'Done' ? 'checked' : ''}`} onClick={() => onToggle(task.id)} aria-label="Toggle task completion">
        {task.status === 'Done' ? <Check size={13} /> : <Circle size={17} />}
      </button>
      <div className="task-main">
        <div className="task-title-row">
          <h3>{task.title}</h3>
          <button type="button" className="text-action" onClick={() => onSummarize(task.id)} disabled={isSummarizing}>
            <Sparkles size={14} />{isSummarizing ? 'Summarizing…' : 'Summarize'}
          </button>
          {canDelete && <button className="more-button" title="Delete task" aria-label={`Delete ${task.title}`} onClick={() => onDelete(task.id)}><MoreHorizontal size={18} /></button>}
        </div>
        {task.description && <p className="task-description">{task.description}</p>}
        {summary && <div role="status"><strong>AI summary</strong><p className="task-description">{summary}</p></div>}
        {summaryError && <p className="field-error" role="alert">{summaryError}</p>}
        {task.attachmentUrl && <a className="task-attachment" href={task.attachmentUrl} target="_blank" rel="noreferrer"><img src={task.attachmentUrl} alt={`${task.title} attachment`} loading="lazy"/><span>View attachment</span></a>}
        <div className="task-meta">
          <span className={`priority-pill ${priorityClass[task.priority]}`}><i />{task.priority}</span>
          <span className={`status-pill ${statusClass[task.status]}`}>{task.status}</span>
          <span className="due-meta"><CalendarDays size={13} /> {dueLabel}</span>
          <span className="assignee"><span className={`avatar avatar-${task.color || 'violet'}`}>{task.initials || task.assignee.slice(0,2).toUpperCase()}</span><span className="assignee-email">{task.assignee}</span></span>
        </div>
      </div>
    </article>
  )
}
