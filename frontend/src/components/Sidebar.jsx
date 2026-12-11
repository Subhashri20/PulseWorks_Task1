import { LayoutDashboard, CheckSquare, FileText, BarChart3, Settings, HelpCircle, ChevronLeft, Zap } from 'lucide-react'

const items = [
  { id: 'tasks', label: 'Tasks', Icon: CheckSquare },
  { id: 'pdf-chat', label: 'PDF Chat', Icon: FileText },
  { id: 'analytics', label: 'Analytics', Icon: BarChart3 },
  { id: 'settings', label: 'Settings', Icon: Settings },
]

export default function Sidebar({ open, onClose, page, onNavigate }) {
  return (
    <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
      <div className="workspace-switch">
        <div className="workspace-mark"><Zap size={17} fill="currentColor" /></div>
        <div className="workspace-name"><strong>PulseWorks</strong><span>Subha’s workspace</span></div>
        <button className="icon-button sidebar-collapse" onClick={onClose} aria-label="Close sidebar"><ChevronLeft size={17} /></button>
      </div>
      <div className="side-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Workspace navigation">
        {items.map(({ id, label, Icon }) => (
          <button key={id} className={`nav-item ${page === id ? 'active' : ''}`} onClick={() => { onNavigate(id); onClose() }} aria-current={page === id ? 'page' : undefined}>
            <Icon size={18} /><span>{label}</span>
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="upgrade-card"><div className="upgrade-icon"><Zap size={16} /></div><strong>Make work flow.</strong><p>One calm place to plan, track and improve your work.</p><button onClick={() => onNavigate('analytics')}>View analytics <span>↗</span></button></div>
        <button className="nav-item" onClick={() => onNavigate('settings')}><HelpCircle size={18} /><span>Help & support</span></button>
      </div>
    </aside>
  )
}
