import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import NoetisLogo from './Logo';
import { useTheme } from '../utils/theme';

const NAV = [
  { to:'/overview',    label:'Overview',    icon:'⊞' },
  { to:'/graph',       label:'Concept Map', icon:'◉' },
  { to:'/timeline',    label:'Timeline',    icon:'▤' },
  { to:'/simulation',  label:'Simulation',  icon:'⚡' },
  { to:'/explanation', label:'Explanation', icon:'✦' },
  { to:'/statistics',  label:'Statistics',  icon:'◈' },
];

export default function Navbar({ studentId, students, onSelectStudent, onDemoLoad, onUpload }) {
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [uploading, setUploading] = React.useState(false);
  const fileRef = React.useRef();

  const filtered = (students||[]).filter(s =>
    String(s.student_id).includes(search) || s.risk_level?.includes(search.toLowerCase())
  );

  const handleFile = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData(); fd.append('file', file);
      const res = await onUpload(fd);
      if (res?.student_id) { onSelectStudent(res.student_id); navigate('/overview'); }
    } catch {}
    setUploading(false); e.target.value='';
  };

  const RISK_DOT = { high:'var(--status-drifting)', medium:'var(--status-at_risk)', low:'var(--status-mastered)' };

  return (
    <>
      {/* Top bar */}
      <div style={{
        position:'fixed', top:0, left:0, right:0, height:'var(--nav-h)',
        background:'var(--bg-surface)', borderBottom:'1px solid var(--border)',
        display:'flex', alignItems:'center', padding:'0 20px', gap:14,
        zIndex:100, boxShadow:'var(--shadow-sm)',
      }}>
        <button onClick={()=>setSidebarOpen(v=>!v)} style={{
          background:'none', border:'none', cursor:'pointer', padding:'6px',
          color:'var(--text-muted)', display:'flex', flexDirection:'column', gap:3.5,
        }}>
          {[0,1,2].map(i=><div key={i} style={{width:17,height:1.5,background:'currentColor',borderRadius:1}}/>)}
        </button>

        <NoetisLogo size={30} showText={true}/>

        <div style={{ flex:1 }}/>

        {/* Nav pills */}
        <div style={{ display:'flex', gap:2 }}>
          {NAV.map(n => (
            <NavLink key={n.to} to={n.to} style={({ isActive }) => ({
              padding:'5px 11px', borderRadius:6, textDecoration:'none',
              fontSize:12.5, fontWeight:500,
              background: isActive ? 'var(--accent-primary-light)' : 'transparent',
              color: isActive ? 'var(--accent-primary)' : 'var(--text-secondary)',
              border: isActive ? '1px solid var(--border-active)' : '1px solid transparent',
              transition:'all .15s',
            })}>
              {n.label}
            </NavLink>
          ))}
        </div>

        <div style={{ flex:1 }}/>

        {/* Theme toggle */}
        <button onClick={toggle} title="Toggle theme" style={{
          background:'var(--bg-elevated)', border:'1px solid var(--border)',
          borderRadius:8, padding:'6px 10px', cursor:'pointer',
          color:'var(--text-secondary)', fontSize:14,
        }}>
          {theme==='dark' ? '☀' : '☾'}
        </button>

        {/* Status dot */}
        <div style={{ display:'flex', alignItems:'center', gap:6, fontSize:11.5, color:'var(--text-muted)' }}>
          <div style={{ width:7, height:7, borderRadius:'50%', background:'var(--accent-success)' }}/>
          API Online
        </div>
      </div>

      {/* Sidebar */}
      <div style={{
        position:'fixed', top:'var(--nav-h)', left:0, bottom:0,
        width: sidebarOpen ? 'var(--sidebar-w)' : 0,
        background:'var(--bg-surface)', borderRight:'1px solid var(--border)',
        overflow:'hidden', transition:'width .2s ease', zIndex:90,
        display:'flex', flexDirection:'column',
      }}>
        <div style={{ width:'var(--sidebar-w)', display:'flex', flexDirection:'column', height:'100%' }}>

          {/* Student info */}
          {studentId != null && (
            <div style={{
              padding:'14px 16px', borderBottom:'1px solid var(--border)',
              background:'var(--accent-primary-light)',
            }}>
              <div style={{ fontSize:10.5, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'.07em', marginBottom:3 }}>
                Active Student
              </div>
              <div style={{ fontFamily:'var(--font-mono)', fontWeight:600, fontSize:14, color:'var(--accent-primary)' }}>
                {studentId === 99999 ? 'UPLOAD' : `S-${String(studentId).padStart(4,'0')}`}
              </div>
            </div>
          )}

          {/* Demo + Upload */}
          <div style={{ padding:'10px 12px', borderBottom:'1px solid var(--border)', display:'flex', gap:8 }}>
            <button onClick={onDemoLoad} style={{
              flex:1, padding:'7px 0', borderRadius:7, border:'1px solid var(--border-active)',
              background:'var(--accent-primary-light)', color:'var(--accent-primary)',
              fontSize:11.5, cursor:'pointer', fontWeight:600,
            }}>✦ Demo</button>
            <button onClick={()=>fileRef.current?.click()} disabled={uploading} style={{
              flex:1, padding:'7px 0', borderRadius:7, border:'1px dashed var(--border)',
              background:'var(--bg-elevated)', color:'var(--text-secondary)',
              fontSize:11.5, cursor:'pointer',
            }}>{uploading ? '...' : '↑ CSV'}</button>
            <input ref={fileRef} type="file" accept=".csv" onChange={handleFile} style={{display:'none'}}/>
          </div>

          {/* Search */}
          <div style={{ padding:'10px 12px', borderBottom:'1px solid var(--border)' }}>
            <input value={search} onChange={e=>setSearch(e.target.value)}
              placeholder="Search students…"
              style={{
                width:'100%', padding:'7px 10px', borderRadius:7,
                border:'1px solid var(--border)', background:'var(--bg-elevated)',
                color:'var(--text-primary)', fontSize:12, outline:'none', boxSizing:'border-box',
              }}
            />
          </div>

          {/* Student list */}
          <div style={{ flex:1, overflow:'auto', padding:'6px 8px' }}>
            {filtered.length === 0 && (
              <div style={{ fontSize:12, color:'var(--text-muted)', textAlign:'center', padding:'20px 0' }}>
                No students found
              </div>
            )}
            {filtered.map(s => (
              <div key={s.student_id}
                onClick={()=>{ onSelectStudent(s.student_id); navigate('/overview'); }}
                style={{
                  padding:'9px 10px', borderRadius:8, cursor:'pointer', marginBottom:2,
                  background: studentId===s.student_id ? 'var(--accent-primary-light)' : 'transparent',
                  border:`1px solid ${studentId===s.student_id ? 'var(--border-active)' : 'transparent'}`,
                  transition:'all .12s',
                }}
                onMouseEnter={e=>{ if(studentId!==s.student_id) e.currentTarget.style.background='var(--bg-elevated)'; }}
                onMouseLeave={e=>{ if(studentId!==s.student_id) e.currentTarget.style.background='transparent'; }}
              >
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:3 }}>
                  <span style={{ fontFamily:'var(--font-mono)', fontSize:12, fontWeight:600, color:'var(--text-primary)' }}>
                    S-{String(s.student_id).padStart(4,'0')}
                  </span>
                  <span style={{ width:7, height:7, borderRadius:'50%', background:RISK_DOT[s.risk_level]||'#ccc', display:'inline-block' }}/>
                </div>
                <div style={{ display:'flex', gap:10, fontSize:10.5, color:'var(--text-muted)' }}>
                  <span>{(s.overall_accuracy*100).toFixed(0)}% acc</span>
                  <span style={{ color: s.drift_events>0 ? 'var(--status-drifting)' : 'var(--text-muted)' }}>
                    {s.drift_events} drift{s.drift_events!==1?'s':''}
                  </span>
                  <span>{s.concepts_seen} topics</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
