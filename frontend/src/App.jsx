import { useEffect, useMemo, useState } from 'react'
import { Bell, Search, Plus, Menu, ChevronDown, ArrowUpRight, CheckCircle2, CircleDashed, ListTodo, Users, Sparkles, Filter, X, RefreshCw, ShieldCheck, SlidersHorizontal, ExternalLink, LogOut, Zap } from 'lucide-react'
import Sidebar from './components/Sidebar'
import SystemBanner from './components/SystemBanner'
import TaskCard from './components/TaskCard'
import TaskForm from './components/TaskForm'
import AuthPage from './components/AuthPage'
import { getCurrentUser, login, logout, register } from './services/authApi'
import { createTask as createTaskWithAttachment, deleteTask as deleteRemoteTask, getTasks, summarizeTask as summarizeRemoteTask, updateTask as updateRemoteTask } from './services/tasksApi'
import PDFChat from './components/PDFChat'
import SocketDemo from './SocketDemo'
const decorateTask = task => ({
  ...task,
  initials: task.assignee.split('@')[0].split(/[._-]/).map(part => part[0]).join('').slice(0, 2).toUpperCase(),
  color: 'violet'
})

function AnalyticsPage({ tasks }) {
  const [apiItems, setApiItems] = useState([])
  const [apiState, setApiState] = useState('loading')
  const [apiError, setApiError] = useState('')
  const [lastUpdated, setLastUpdated] = useState('')
  const counts = useMemo(() => ({
    total: tasks.length,
    todo: tasks.filter(t => t.status === 'To do').length,
    progress: tasks.filter(t => t.status === 'In progress').length,
    done: tasks.filter(t => t.status === 'Done').length,
  }), [tasks])
  const completion = counts.total ? Math.round(counts.done / counts.total * 100) : 0

  async function loadExternalData() {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 8000)
    setApiState('loading'); setApiError('')
    try {
      // Fixed public endpoint; read-only GET. No API key or user data is sent.
      const response = await fetch('https://jsonplaceholder.typicode.com/todos?_limit=5', {
        method: 'GET', headers: { Accept: 'application/json' }, signal: controller.signal,
      })
      if (!response.ok) throw new Error(`Service returned ${response.status}`)
      const payload = await response.json()
      if (!Array.isArray(payload)) throw new Error('Unexpected API response')
      const safeItems = payload.slice(0, 5).filter(item => item && Number.isInteger(item.id) && typeof item.title === 'string' && typeof item.completed === 'boolean').map(item => ({ id: item.id, title: item.title.slice(0, 120), completed: item.completed }))
      if (!safeItems.length) throw new Error('No valid items received')
      setApiItems(safeItems); setApiState('success'); setLastUpdated(new Date().toLocaleTimeString())
    } catch (error) {
      setApiState('error')
      setApiError(error.name === 'AbortError' ? 'The request timed out. Please try again.' : 'Could not load the external feed. Check your connection and retry.')
    } finally { clearTimeout(timeout) }
  }
  useEffect(() => { loadExternalData() }, [])

  return <>
    <div className="page-intro"><div><div className="page-eyebrow">WORKSPACE INSIGHTS</div><h1>Analytics overview</h1><p>A clear picture of your team’s work and progress.</p></div></div>
    <section className="stats-grid analytics-stats">
      <div className="stat-card"><div className="stat-top"><span>Total tasks</span><span className="stat-icon purple-bg"><ListTodo size={17}/></span></div><div className="stat-number">{counts.total}</div><div className="stat-foot">All workspace tasks</div></div>
      <div className="stat-card"><div className="stat-top"><span>To do</span><span className="stat-icon orange-bg"><CircleDashed size={17}/></span></div><div className="stat-number">{counts.todo}</div><div className="stat-foot">Waiting to be started</div></div>
      <div className="stat-card"><div className="stat-top"><span>In progress</span><span className="stat-icon blue-bg"><SlidersHorizontal size={17}/></span></div><div className="stat-number">{counts.progress}</div><div className="stat-foot">Currently active</div></div>
      <div className="stat-card"><div className="stat-top"><span>Completed</span><span className="stat-icon green-bg"><CheckCircle2 size={17}/></span></div><div className="stat-number">{counts.done}</div><div className="stat-foot">Successfully finished</div></div>
    </section>
    <div className="analytics-grid">
      <section className="panel analytics-panel"><div className="section-heading"><div><div className="section-kicker">DELIVERY SNAPSHOT</div><h2>Task completion</h2><p>Progress based on your current task list.</p></div><span className="completion-value">{completion}%</span></div>
        <div className="progress-track"><div className="progress-fill" style={{ width: `${completion}%` }}/></div>
        <div className="progress-legend"><span><i className="legend-dot done-dot"/>Completed <b>{counts.done}</b></span><span><i className="legend-dot active-dot"/>Remaining <b>{counts.total - counts.done}</b></span></div>
        <div className="analytics-breakdown">{[['To do', counts.todo, 'bar-todo'], ['In progress', counts.progress, 'bar-progress'], ['Done', counts.done, 'bar-done']].map(([label, value, cls]) => <div className="breakdown-row" key={label}><span>{label}</span><div className="breakdown-track"><i className={cls} style={{width: `${counts.total ? value / counts.total * 100 : 0}%`}}/></div><b>{value}</b></div>)}</div>
      </section>
      <section className="panel api-panel"><div className="section-heading"><div><div className="section-kicker">LIVE EXTERNAL DATA</div><h2>Productivity feed</h2><p>Sample items from a public demo API.</p></div><button className="icon-button api-refresh" onClick={loadExternalData} disabled={apiState === 'loading'} aria-label="Refresh API data"><RefreshCw size={16}/></button></div>
        <div className="api-security"><ShieldCheck size={15}/> Read-only request · No API key · Response checked</div>
        {apiState === 'loading' && <div className="api-message">Loading external data…</div>}
        {apiState === 'error' && <div className="api-message api-error">{apiError}<button className="button-secondary" onClick={loadExternalData}>Try again</button></div>}
        {apiState === 'success' && <><div className="api-list">{apiItems.map(item => <div className="api-item" key={item.id}><span className={`api-status-dot ${item.completed ? 'is-complete' : ''}`}/><span>{item.title}</span><small>{item.completed ? 'Done' : 'Open'}</small></div>)}</div><div className="api-foot"><span>Source: JSONPlaceholder</span><span>Updated {lastUpdated}</span></div></>}
        <a className="api-source" href="https://jsonplaceholder.typicode.com/" target="_blank" rel="noreferrer">API documentation <ExternalLink size={12}/></a>
      </section>
    </div>
  </>
}

function SettingsPage() {
  const [workspace, setWorkspace] = useState(() => localStorage.getItem('pulseworks-workspace-name') || 'Subha’s workspace')
  const [emailAlerts, setEmailAlerts] = useState(() => localStorage.getItem('pulseworks-email-alerts') !== 'false')
  const [weeklySummary, setWeeklySummary] = useState(() => localStorage.getItem('pulseworks-weekly-summary') === 'true')
  const [saved, setSaved] = useState(false)
  const save = () => {
    localStorage.setItem('pulseworks-workspace-name', workspace.trim() || 'Subha’s workspace')
    localStorage.setItem('pulseworks-email-alerts', String(emailAlerts))
    localStorage.setItem('pulseworks-weekly-summary', String(weeklySummary))
    setSaved(true); setTimeout(() => setSaved(false), 2400)
  }
  return <>
    <div className="page-intro"><div><div className="page-eyebrow">PREFERENCES</div><h1>Workspace settings</h1><p>Manage your workspace details and notification preferences.</p></div></div>
    <section className="panel settings-panel"><div className="settings-heading"><div><div className="section-kicker">GENERAL</div><h2>Workspace profile</h2><p>Update the name shown around your workspace.</p></div><span className="settings-icon"><SlidersHorizontal size={19}/></span></div>
      <label className="settings-field">Workspace name<input value={workspace} maxLength={48} onChange={e => setWorkspace(e.target.value)} placeholder="Enter workspace name"/></label>
      <div className="settings-divider"/><div className="settings-heading"><div><div className="section-kicker">NOTIFICATIONS</div><h2>Stay in the loop</h2><p>Choose which updates you want to receive.</p></div></div>
      <label className="setting-toggle"><span><b>Email notifications</b><small>Receive important task and workspace updates.</small></span><input type="checkbox" checked={emailAlerts} onChange={e => setEmailAlerts(e.target.checked)}/></label>
      <label className="setting-toggle"><span><b>Weekly summary</b><small>Get a weekly overview of completed and pending work.</small></span><input type="checkbox" checked={weeklySummary} onChange={e => setWeeklySummary(e.target.checked)}/></label>
      <div className="settings-actions"><span className="settings-note">Preferences are saved in this browser.</span><button className="button-primary" onClick={save}>Save changes</button></div>
      {saved && <div className="saved-note"><CheckCircle2 size={15}/> Settings saved successfully.</div>}
    </section>
  </>
}

function Workspace({ user, onSessionExpired, onLogout }) {
  const [tasks, setTasks] = useState([])
  const [tasksLoading, setTasksLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [page, setPage] = useState('tasks')
  const [filter, setFilter] = useState('All tasks')
  const [search, setSearch] = useState('')
  const [toast, setToast] = useState('')
  const [taskSummaries, setTaskSummaries] = useState({})
  const notify = message => { setToast(message); setTimeout(() => setToast(''), 2600) }
  useEffect(() => {
    let active = true
    getTasks().then(remoteTasks => {
      if (!active) return
      setTasks(remoteTasks.map(decorateTask))
    }).catch(error => {
      if (!active) return
      if (error.status === 401) onSessionExpired()
      else notify(error.message || 'Could not load tasks. Check that the backend is running.')
    }).finally(() => {
      if (active) setTasksLoading(false)
    })
    return () => { active = false }
  }, [onSessionExpired, user.id])
  const counts = useMemo(() => ({ total: tasks.length, progress: tasks.filter(t => t.status === 'In progress').length, done: tasks.filter(t => t.status === 'Done').length }), [tasks])
  const visibleTasks = tasks.filter(task => {
    const matchesSearch = `${task.title} ${task.description} ${task.assignee}`.toLowerCase().includes(search.toLowerCase())
    const matchesFilter = filter === 'All tasks' || task.status === filter
    return matchesSearch && matchesFilter
  })
  const createTask = async (data, attachment) => {
    const task = await createTaskWithAttachment(data, attachment)
    setTasks(current => [decorateTask(task), ...current])
    setShowForm(false); notify('Task created successfully')
  }
  const requestTaskSummary = async id => {
    setTaskSummaries(current => ({
      ...current,
      [id]: { ...current[id], isLoading: true, error: '' }
    }))

    try {
      const result = await summarizeRemoteTask(id)
      setTaskSummaries(current => ({
        ...current,
        [id]: { summary: result.summary, isLoading: false, error: '' }
      }))
    } catch (error) {
      setTaskSummaries(current => ({
        ...current,
        [id]: { ...current[id], isLoading: false, error: error.message }
      }))
      if (error.status === 401) onSessionExpired()
    }
  }
  const toggleTask = async id => {
    const task = tasks.find(item => item.id === id)
    if (!task) return
    const status = task.status === 'Done' ? 'To do' : 'Done'
    try {
      await updateRemoteTask(id, { status })
      setTasks(current => current.map(item => item.id === id ? { ...item, status } : item))
    } catch (error) {
      if (error.status === 401) onSessionExpired()
      else notify(error.message || 'Could not update the task.')
    }
  }
  const deleteTask = async id => {
    try {
      await deleteRemoteTask(id)
      setTasks(current => current.filter(task => task.id !== id))
      notify('Task removed')
    } catch (error) {
      if (error.status === 401) onSessionExpired()
      else notify(error.message || 'Could not remove the task.')
    }
  }
  const handleLogout = async () => {
    try {
      await onLogout()
    } catch (error) {
      notify(error.message || 'Could not sign out. Please try again.')
    }
  }
  const pageTitle = page === 'tasks' ? 'Tasks' : page === 'pdf-chat' ? 'PDF Chat' : page === 'analytics' ? 'Analytics' : 'Settings'
  return <div className="app-shell">
    <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} page={page} onNavigate={setPage}/>
    {sidebarOpen && <button className="mobile-scrim" onClick={() => setSidebarOpen(false)} aria-label="Close menu"/>}
    <main className="main-area">
      <header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><Menu size={20}/></button><span className="breadcrumb-muted">Workspace</span><span className="breadcrumb-slash">/</span><strong>{pageTitle}</strong></div>
        <div className="topbar-right">{page === 'tasks' && <div className="top-search"><Search size={16}/><input placeholder="Search tasks..." value={search} onChange={e => setSearch(e.target.value)}/></div>}<button className="icon-button notification-button" aria-label="Notifications"><Bell size={18}/><i/></button><div className="top-divider"/><div className="profile-button"><span className="avatar avatar-profile">{user.name.slice(0, 1).toUpperCase()}</span><span className="profile-copy"><strong>{user.name}</strong><small>{user.role}</small></span></div><button className="button-secondary logout-button" onClick={handleLogout}><LogOut size={14}/><span>Sign out</span></button></div>
      </header>
      <div className="page-content">
        <SocketDemo user={user} onSessionExpired={onSessionExpired} />
        {page === 'tasks' && <>
          <div className="welcome-row"><div><div className="page-eyebrow">YOUR DAILY WORKSPACE · LET’S MAKE PROGRESS</div><h1>Let’s make today count, {user.name.split(' ')[0]} <span>✦</span></h1><p>A clear view of your priorities, progress and team activity.</p></div><button className="button-primary create-top" onClick={() => setShowForm(true)}><Plus size={17}/> Create task</button></div>
          <SystemBanner/>
          <section className="stats-grid"><div className="stat-card"><div className="stat-top"><span>Total tasks</span><span className="stat-icon purple-bg"><ListTodo size={17}/></span></div><div className="stat-number">{counts.total}<span className="stat-change">In workspace</span></div><div className="stat-foot">Across your workspace <ArrowUpRight size={13}/></div></div><div className="stat-card"><div className="stat-top"><span>In progress</span><span className="stat-icon blue-bg"><CircleDashed size={17}/></span></div><div className="stat-number">{counts.progress}<span className="stat-caption">active right now</span></div><div className="stat-foot">Keep the momentum going</div></div><div className="stat-card"><div className="stat-top"><span>Completed</span><span className="stat-icon green-bg"><CheckCircle2 size={17}/></span></div><div className="stat-number">{counts.done}<span className="stat-change">Great work!</span></div><div className="stat-foot">Tasks checked off <ArrowUpRight size={13}/></div></div><div className="stat-card"><div className="stat-top"><span>Team members</span><span className="stat-icon orange-bg"><Users size={17}/></span></div><div className="stat-number">08<span className="stat-caption">working together</span></div><div className="avatar-stack"><span className="avatar avatar-violet">AC</span><span className="avatar avatar-orange">MK</span><span className="avatar avatar-blue">SJ</span><span className="avatar avatar-green">+5</span></div></div></section>
          <section className="tasks-section"><div className="section-heading"><div><div className="section-kicker">YOUR FOCUS BOARD</div><h2>Work in motion</h2><p>Pick up where you left off and keep things moving.</p></div><button className="button-secondary filter-button" onClick={() => setFilter(filter === 'All tasks' ? 'To do' : 'All tasks')}><Filter size={15}/> {filter === 'All tasks' ? 'Filter' : filter} <ChevronDown size={14}/></button></div>
            <div className="task-toolbar"><div className="task-tabs">{['All tasks','To do','In progress','Done'].map(tab => <button key={tab} className={filter === tab ? 'selected' : ''} onClick={() => setFilter(tab)}>{tab}<span>{tab === 'All tasks' ? tasks.length : tasks.filter(t => t.status === tab).length}</span></button>)}</div><button className="text-action" onClick={() => setShowForm(true)}><Plus size={15}/> Add task</button></div>
            <div className="task-list">{tasksLoading ? <div className="empty-state"><div className="empty-icon"><Zap size={20}/></div><strong>Loading your tasks</strong><p>Connecting to your workspace…</p></div> : visibleTasks.length ? visibleTasks.map(task => <TaskCard key={task.id} task={task} onToggle={toggleTask} onDelete={deleteTask} canDelete={user.role === 'Admin'} onSummarize={requestTaskSummary} summary={taskSummaries[task.id]?.summary} summaryError={taskSummaries[task.id]?.error} isSummarizing={taskSummaries[task.id]?.isLoading}/>) : <div className="empty-state"><div className="empty-icon"><Search size={20}/></div><strong>No tasks found</strong><p>Try a different search or create a new task.</p><button className="button-primary" onClick={() => setShowForm(true)}><Plus size={15}/> Create task</button></div>}</div><div className="list-footer"><span>Showing {visibleTasks.length} of {tasks.length} tasks</span><span><span className="footer-dot"/> Changes saved to your account</span></div>
          </section>
        </>}
        {page === 'pdf-chat' && <PDFChat onSessionExpired={onSessionExpired}/>}
        {page === 'analytics' && <AnalyticsPage tasks={tasks}/>}
        {page === 'settings' && <SettingsPage/>}
        <footer className="page-footer"><span>© 2026 PulseWorks AI · Subha’s workspace</span><span><Sparkles size={13}/> Plan clearly. Do meaningful work.</span></footer>
      </div>
    </main>
    {showForm && <TaskForm onClose={() => setShowForm(false)} onCreate={createTask} user={user}/>}
    {toast && <div className="toast"><CheckCircle2 size={17}/>{toast}<button onClick={() => setToast('')}><X size={14}/></button></div>}
  </div>
}

export default function App() {
  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    let active = true
    getCurrentUser().then(account => {
      if (active) setUser(account)
    }).catch(error => {
      if (!active) return
      if (error.status !== 401) setAuthError('Could not connect to PulseWorks. Make sure the backend is running.')
    }).finally(() => {
      if (active) setAuthReady(true)
    })
    return () => { active = false }
  }, [])

  async function handleAuthenticate(mode, credentials) {
    const account = mode === 'register' ? await register(credentials) : await login(credentials)
    setUser(account)
    setAuthError('')
  }

  async function handleLogout() {
    await logout()
    setUser(null)
  }

  async function handleSessionExpired() {
    try {
      await logout()
    } finally {
      setUser(null)
    }
  }

  if (!authReady) {
    return <main className="auth-loading"><span className="auth-brand-mark"><Zap size={19} fill="currentColor" /></span><p>Connecting to PulseWorks…</p></main>
  }
  if (!user) return <AuthPage onAuthenticate={handleAuthenticate} initialError={authError}/>
  return <Workspace key={user.id} user={user} onSessionExpired={handleSessionExpired} onLogout={handleLogout}/>
}
