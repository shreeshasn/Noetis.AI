import React, { useMemo, useState } from 'react';
import useStudentData from '../utils/useStudentData';

const STATUS_COLORS = { drifting:'#dc2626', at_risk:'#d97706', learning:'#2563eb', mastered:'#16a34a', unseen:'#9ca3af' };

export default function TimelinePage({ studentId, analysis, setAnalysis }) {
  const { loading, error } = useStudentData(studentId, analysis, setAnalysis);
  const [hovered, setHovered] = useState(null);
  const [selected, setSelected] = useState(null);

  const { matrix, conceptList, steps } = useMemo(()=>{
    if (!analysis?.timeline || !analysis?.concepts) return { matrix:{}, conceptList:[], steps:0 };
    const tl = analysis.timeline;
    const cids = [...new Set(tl.map(t=>t.concept_id))].slice(0,22);
    const maxT = Math.max(...tl.map(t=>t.time_idx||0), 1);
    const S = Math.min(maxT+1, 40);
    const m = {};
    cids.forEach(cid=>{ m[cid]=Array(S).fill(null); });
    tl.forEach(e=>{
      const cid=e.concept_id, ti=Math.min(e.time_idx||0, S-1);
      if(!m[cid]) return;
      const cur=m[cid][ti];
      m[cid][ti]=!cur ? {correct:e.correct, drift:e.drift, n:1}
        : {correct:(cur.correct*cur.n+e.correct)/(cur.n+1), drift:Math.max(cur.drift,e.drift), n:cur.n+1};
    });
    const cl = cids.map(cid=>analysis.concepts[cid]).filter(Boolean).sort((a,b)=>b.drift_prob-a.drift_prob);
    return { matrix:m, conceptList:cl, steps:S };
  }, [analysis]);

  if (!studentId) return <Empty/>;
  if (loading) return <Spinner/>;
  if (error) return <Err msg={error}/>;

  const cellW = Math.max(8, Math.min(22, 700 / (steps+1)));
  const cellH = 26;

  const getCellBg = (cell) => {
    if (!cell) return 'transparent';
    if (cell.drift) return 'rgba(220,38,38,0.85)';
    const g = Math.round(cell.correct*210);
    const r = Math.round((1-cell.correct)*210);
    return `rgba(${r},${g},80,0.75)`;
  };

  const selConcept = selected!=null ? analysis?.concepts?.[selected] : null;

  return (
    <div className="page-wrap" style={{ height:'100%', padding:0, overflow:'hidden', display:'flex', flexDirection:'column' }}>
      <div style={{ padding:'20px 28px 14px', borderBottom:'1px solid var(--border)', flexShrink:0 }}>
        <h1 className="section-title">Timeline Heatmap</h1>
        <p className="section-sub">Concept correctness over time. Red cells = drift events. Click any row to inspect concept.</p>
        <div style={{ display:'flex', gap:18, marginTop:10 }}>
          {[['Correct (100%)','#16a34a'],['Wrong (0%)','#dc2626'],['Drift Event','rgba(220,38,38,0.85)'],['No Data','var(--bg-elevated)']].map(([l,c])=>(
            <div key={l} style={{ display:'flex', alignItems:'center', gap:6, fontSize:11.5, color:'var(--text-secondary)' }}>
              <div style={{ width:14, height:14, borderRadius:2, background:c, border:'1px solid var(--border)' }}/>
              {l}
            </div>
          ))}
        </div>
      </div>

      <div style={{ flex:1, display:'grid', gridTemplateColumns: selConcept ? '1fr 280px' : '1fr', minHeight:0, overflow:'hidden' }}>
        {/* Heatmap */}
        <div style={{ overflow:'auto', padding:'20px 28px' }}>
          {/* Time axis */}
          <div style={{ display:'flex', marginLeft:152, marginBottom:6 }}>
            {Array.from({length:Math.ceil(steps/5)}).map((_,i)=>(
              <div key={i} style={{ width:cellW*5, fontSize:10, color:'var(--text-muted)', fontFamily:'var(--font-mono)' }}>
                {i===0 ? 'Start' : `+${i*5}`}
              </div>
            ))}
          </div>

          {/* Rows */}
          {conceptList.map(concept=>{
            const cid = concept.concept_id;
            const row = matrix[cid]||[];
            const isSelected = selected===cid;
            return (
              <div key={cid} onClick={()=>setSelected(isSelected ? null : cid)}
                style={{ display:'flex', alignItems:'center', marginBottom:4, cursor:'pointer',
                  background: isSelected ? 'var(--accent-primary-light)' : 'transparent',
                  borderRadius:6, padding:'3px 4px', transition:'background .15s',
                  border:`1px solid ${isSelected?'var(--border-active)':'transparent'}`,
                }}>
                {/* Concept label */}
                <div style={{ width:148, minWidth:148, paddingRight:8, borderRight:`3px solid ${STATUS_COLORS[concept.status]}40` }}>
                  <div style={{ fontSize:11.5, fontWeight:500, color:'var(--text-primary)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                    {concept.concept_name}
                  </div>
                  <span className={`badge badge-${concept.status}`} style={{ fontSize:9, padding:'1px 6px' }}>
                    {concept.status}
                  </span>
                </div>

                {/* Cells */}
                <div style={{ display:'flex', gap:2, marginLeft:8 }}>
                  {row.map((cell,t)=>(
                    <div key={t}
                      onMouseEnter={()=>setHovered({cid,t,cell})}
                      onMouseLeave={()=>setHovered(null)}
                      title={cell ? `t=${t}: ${(cell.correct*100).toFixed(0)}% correct${cell.drift?' ⚠ DRIFT':''}` : `t=${t}: no data`}
                      style={{
                        width:cellW, height:cellH, borderRadius:3,
                        background:getCellBg(cell),
                        border:`1px solid ${cell?.drift?'rgba(220,38,38,0.5)':'transparent'}`,
                        transition:'transform .08s',
                        transform: hovered?.cid===cid && hovered?.t===t ? 'scaleY(1.3)':'scaleY(1)',
                      }}
                    />
                  ))}
                </div>

                {/* Risk */}
                <div style={{ marginLeft:10, width:34, fontFamily:'var(--font-mono)', fontSize:10.5,
                  color:concept.drift_prob>0.5?'var(--status-drifting)':'var(--text-muted)', textAlign:'right' }}>
                  {concept.drift_prob>0.05 ? `${(concept.drift_prob*100).toFixed(0)}%` : ''}
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected concept detail */}
        {selConcept && (
          <div className="card animate-in" style={{ borderRadius:0, borderTop:'none', borderBottom:'none', borderRight:'none', overflow:'auto' }}>
            <div style={{ padding:'20px' }}>
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:10 }}>
                <h3 style={{ fontFamily:'var(--font-display)', fontSize:15, fontWeight:600 }}>{selConcept.concept_name}</h3>
                <button onClick={()=>setSelected(null)} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--text-muted)', fontSize:16 }}>✕</button>
              </div>
              <span className={`badge badge-${selConcept.status}`} style={{ marginBottom:14, display:'inline-block' }}>{selConcept.status}</span>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
                {[
                  ['Drift Risk',   `${(selConcept.drift_prob*100).toFixed(0)}%`],
                  ['Accuracy',     selConcept.accuracy!=null?`${(selConcept.accuracy*100).toFixed(0)}%`:'—'],
                  ['Recent',       selConcept.recent_accuracy!=null?`${(selConcept.recent_accuracy*100).toFixed(0)}%`:'—'],
                  ['Wrong Streak', selConcept.streak_wrong||0],
                  ['Attempts',     selConcept.attempts||0],
                ].map(([l,v])=>(
                  <div key={l} style={{ background:'var(--bg-elevated)', borderRadius:7, padding:'9px 11px' }}>
                    <div style={{ fontSize:10, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'.06em', marginBottom:3 }}>{l}</div>
                    <div style={{ fontFamily:'var(--font-mono)', fontSize:16, fontWeight:700, color:'var(--text-primary)' }}>{v}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
function Empty(){ return <div style={{display:'flex',height:'100%',alignItems:'center',justifyContent:'center',color:'var(--text-muted)',fontSize:14}}>Select a student to view timeline</div>; }
function Spinner(){ return <div style={{display:'flex',height:'100%',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:14}}><div style={{width:36,height:36,borderRadius:'50%',border:'3px solid var(--bg-elevated)',borderTop:'3px solid var(--accent-primary)',animation:'spin 0.8s linear infinite'}}/><div style={{color:'var(--text-muted)',fontSize:13}}>Loading timeline…</div></div>; }
function Err({msg}){ return <div style={{display:'flex',height:'100%',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:12}}><div style={{fontSize:28}}>⚠️</div><div style={{color:'var(--status-drifting)',fontSize:13}}>{msg}</div></div>; }
