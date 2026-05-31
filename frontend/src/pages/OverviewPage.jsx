import React from 'react';
import { RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import useStudentData from '../utils/useStudentData';

const STATUS_COLORS = { drifting:'var(--status-drifting)', at_risk:'var(--status-at_risk)', learning:'var(--status-learning)', mastered:'var(--status-mastered)', unseen:'var(--status-unseen)' };

function StatCard({ label, value, sub, color, icon }) {
  return (
    <div className="card animate-in" style={{ padding:'20px 22px', display:'flex', flexDirection:'column', gap:10 }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
        <span style={{ fontSize:11.5, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'.07em', fontWeight:600 }}>{label}</span>
        <span style={{ fontSize:20, opacity:.7 }}>{icon}</span>
      </div>
      <div style={{ fontFamily:'var(--font-display)', fontSize:30, fontWeight:700, color: color||'var(--text-primary)', lineHeight:1 }}>{value}</div>
      <div style={{ fontSize:11.5, color:'var(--text-muted)' }}>{sub}</div>
    </div>
  );
}

export default function OverviewPage({ studentId, analysis, setAnalysis }) {
  const { loading, error, reload } = useStudentData(studentId, analysis, setAnalysis);

  if (!studentId) return <EmptyState/>;
  if (loading) return <Loader/>;
  if (error)   return <ErrorState msg={error} onRetry={reload}/>;
  if (!analysis) return <Loader/>;

  const { overall, concepts } = analysis;
  const conceptList = Object.values(concepts||{});

  // Radar — top 8 seen concepts
  const radarData = conceptList
    .filter(c=>c.attempts>0)
    .sort((a,b)=>b.attempts-a.attempts)
    .slice(0,8)
    .map(c=>({
      concept: c.concept_name?.length>10 ? c.concept_name.slice(0,9)+'…' : c.concept_name,
      Accuracy: Math.round((c.accuracy||0)*100),
      'Drift Risk': Math.round((c.drift_prob||0)*100),
    }));

  // Concept status breakdown
  const byStatus = conceptList.reduce((acc,c)=>{ acc[c.status]=(acc[c.status]||0)+1; return acc; }, {});

  return (
    <div className="page-wrap">
      {/* Header */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
        <div className="page-header">
          <h1 className="section-title">
            Student Overview
            <span style={{ fontFamily:'var(--font-mono)', fontSize:14, fontWeight:400, color:'var(--accent-primary)', marginLeft:12 }}>
              {studentId === 99999 ? 'UPLOAD' : `S-${String(studentId).padStart(4,'0')}`}
            </span>
          </h1>
          <p className="section-sub">Cognitive drift summary · {overall?.total_attempts} interactions analysed</p>
        </div>
        <button onClick={reload} style={{
          padding:'8px 16px', borderRadius:8, border:'1px solid var(--border)',
          background:'var(--bg-elevated)', color:'var(--text-secondary)', cursor:'pointer', fontSize:12,
        }}>↻ Refresh</button>
      </div>

      {/* Stat cards */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:14 }}>
        <StatCard label="Overall Accuracy"  value={`${((overall?.overall_accuracy||0)*100).toFixed(1)}%`} sub={`${overall?.total_attempts||0} attempts`}     color="var(--text-primary)" icon="◎"/>
        <StatCard label="Concepts Seen"     value={overall?.concepts_seen??'—'}   sub="unique topics"           color="var(--accent-secondary)" icon="⬡"/>
        <StatCard label="Drift Alerts"      value={overall?.drift_alerts??'—'}     sub="active drifts"           color={overall?.drift_alerts>0?'var(--status-drifting)':'var(--text-primary)'} icon="⚠"/>
        <StatCard label="At Risk"           value={overall?.at_risk??'—'}          sub="concepts"                color={overall?.at_risk>0?'var(--status-at_risk)':'var(--text-primary)'} icon="◈"/>
        <StatCard label="Mastered"          value={overall?.mastered??'—'}         sub="concepts"                color="var(--status-mastered)" icon="✓"/>
      </div>

      {/* Radar + status breakdown */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 340px', gap:18 }}>
        {/* RADAR — big and clear */}
        <div className="card" style={{ padding:'24px' }}>
          <div style={{ marginBottom:16 }}>
            <div className="section-title" style={{ fontSize:15 }}>Concept Mastery Radar</div>
            <div className="section-sub">Accuracy vs. Drift Risk across most-attempted concepts</div>
          </div>
          {radarData.length < 3 ? (
            <div style={{ textAlign:'center', color:'var(--text-muted)', padding:'40px 0', fontSize:13 }}>
              Not enough concept data yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={380}>
              <RadarChart data={radarData} margin={{ top:20, right:40, bottom:20, left:40 }}>
                <PolarGrid stroke="var(--border-strong)" />
                <PolarAngleAxis dataKey="concept" tick={{
                  fontSize:12, fill:'var(--text-secondary)', fontFamily:'Inter, sans-serif', fontWeight:500
                }}/>
                <Radar name="Accuracy (%)"   dataKey="Accuracy"   stroke="var(--accent-primary)"   fill="var(--accent-primary)"   fillOpacity={0.18} strokeWidth={2}/>
                <Radar name="Drift Risk (%)" dataKey="Drift Risk" stroke="var(--status-drifting)" fill="var(--status-drifting)" fillOpacity={0.12} strokeWidth={2}/>
                <Tooltip contentStyle={{ background:'var(--bg-surface)', border:'1px solid var(--border)', borderRadius:8, fontSize:12 }}
                  formatter={(v,n)=>[`${v}%`, n]}/>
                <Legend iconType="circle" wrapperStyle={{ fontSize:12, color:'var(--text-secondary)', paddingTop:16 }}/>
              </RadarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Status breakdown + top drifting */}
        <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
          {/* Status bars */}
          <div className="card" style={{ padding:'20px' }}>
            <div className="section-title" style={{ fontSize:14, marginBottom:14 }}>Status Distribution</div>
            {Object.entries({ drifting:'Drifting', at_risk:'At Risk', learning:'Learning', mastered:'Mastered', unseen:'Unseen' }).map(([k,label])=>{
              const count = byStatus[k]||0;
              const total = conceptList.length||1;
              return (
                <div key={k} style={{ marginBottom:10 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', fontSize:12, marginBottom:4 }}>
                    <span style={{ color:'var(--text-secondary)', fontWeight:500 }}>{label}</span>
                    <span style={{ fontFamily:'var(--font-mono)', color:STATUS_COLORS[k], fontWeight:600 }}>{count}</span>
                  </div>
                  <div style={{ height:6, background:'var(--bg-elevated)', borderRadius:3, overflow:'hidden' }}>
                    <div style={{ height:'100%', width:`${(count/total)*100}%`, background:STATUS_COLORS[k], borderRadius:3, transition:'width .5s' }}/>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Top drifting */}
          <div className="card" style={{ padding:'20px', flex:1 }}>
            <div className="section-title" style={{ fontSize:14, marginBottom:14 }}>Top Risk Concepts</div>
            {conceptList
              .filter(c=>c.drift_prob>0.2)
              .sort((a,b)=>b.drift_prob-a.drift_prob)
              .slice(0,6)
              .map(c=>(
              <div key={c.concept_id} style={{
                display:'flex', justifyContent:'space-between', alignItems:'center',
                padding:'8px 0', borderBottom:'1px solid var(--border)',
              }}>
                <div>
                  <div style={{ fontSize:12.5, fontWeight:500, color:'var(--text-primary)' }}>{c.concept_name}</div>
                  <span className={`badge badge-${c.status}`} style={{ marginTop:2 }}>{c.status}</span>
                </div>
                <div style={{ fontFamily:'var(--font-mono)', fontSize:13, fontWeight:700, color:STATUS_COLORS[c.status] }}>
                  {(c.drift_prob*100).toFixed(0)}%
                </div>
              </div>
            ))}
            {conceptList.filter(c=>c.drift_prob>0.2).length===0 && (
              <div style={{ color:'var(--text-muted)', fontSize:12, textAlign:'center', padding:'16px 0' }}>
                ✅ No significant drift risk detected
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div style={{ display:'flex', height:'100%', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:12, color:'var(--text-muted)' }}>
      <div style={{ fontSize:36 }}>⊞</div>
      <div style={{ fontSize:14 }}>Select a student from the sidebar to begin</div>
    </div>
  );
}
function Loader() {
  return (
    <div style={{ display:'flex', height:'100%', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:14 }}>
      <div style={{ width:36, height:36, borderRadius:'50%', border:'3px solid var(--bg-elevated)', borderTop:'3px solid var(--accent-primary)', animation:'spin 0.8s linear infinite' }}/>
      <div style={{ color:'var(--text-muted)', fontSize:13 }}>Analysing cognitive patterns…</div>
    </div>
  );
}
function ErrorState({ msg, onRetry }) {
  return (
    <div style={{ display:'flex', height:'100%', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:12 }}>
      <div style={{ fontSize:28 }}>⚠️</div>
      <div style={{ color:'var(--status-drifting)', fontSize:13 }}>{msg}</div>
      <button onClick={onRetry} style={{ padding:'7px 18px', borderRadius:8, border:'1px solid var(--border)', background:'var(--bg-elevated)', cursor:'pointer', color:'var(--text-secondary)' }}>Retry</button>
    </div>
  );
}
