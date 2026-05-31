import React, { useState } from 'react';
import useStudentData from '../utils/useStudentData';
import { runSimulation } from '../utils/api';

const STATUS_COLORS = { drifting:'var(--status-drifting)', at_risk:'var(--status-at_risk)', learning:'var(--status-learning)', mastered:'var(--status-mastered)', unseen:'var(--status-unseen)' };

export default function SimulationPage({ studentId, analysis, setAnalysis }) {
  const { loading, error } = useStudentData(studentId, analysis, setAnalysis);
  const [mods, setMods]           = useState({});
  const [simResult, setSimResult] = useState(null);
  const [running, setRunning]     = useState(false);
  const [simError, setSimError]   = useState(null);

  const concepts = analysis?.concepts || {};
  const riskyConcepts = Object.entries(concepts)
    .filter(([,c]) => c.attempts > 0)
    .sort((a,b) => b[1].drift_prob - a[1].drift_prob)
    .slice(0, 12);

  const toggle = (cid, type) => {
    setSimResult(null);
    setMods(prev => {
      const key = String(cid);
      const cur = prev[key] || {};
      if (type === 'correct') {
        const next = cur.correct === 1 ? {} : { correct: 1, streak_reset: true };
        return { ...prev, [key]: next };
      } else {
        const next = cur.correct === 0 ? {} : { correct: 0 };
        return { ...prev, [key]: next };
      }
    });
  };

  const runSim = async () => {
    const activeMods = Object.fromEntries(Object.entries(mods).filter(([,v])=>Object.keys(v).length>0));
    if (!Object.keys(activeMods).length) return;
    setRunning(true); setSimError(null);
    try {
      const res = await runSimulation(studentId, activeMods);
      setSimResult(res);
    } catch (e) {
      setSimError('Simulation failed — ensure the backend is running.');
    } finally { setRunning(false); }
  };

  if (!studentId) return <Empty/>;
  if (loading) return <Spinner/>;
  if (error) return <Err msg={error}/>;

  const activeMods = Object.entries(mods).filter(([,v])=>Object.keys(v).length>0);
  const origOverall  = analysis?.overall;
  const simOverall   = simResult?.overall;

  return (
    <div className="page-wrap">
      <div className="page-header">
        <h1 className="section-title">What-If Simulator</h1>
        <p className="section-sub">Modify hypothetical answers and preview how drift risk changes.</p>
      </div>

      {/* Instructions */}
      <div className="card" style={{ padding:'16px 20px', background:'var(--accent-primary-light)', border:'1px solid var(--border-active)' }}>
        <div style={{ fontSize:13, color:'var(--accent-primary)', fontWeight:500 }}>
          ① Mark concepts as Correct or Wrong → ② Click Run Simulation → ③ Compare before/after drift scores
        </div>
      </div>

      {/* Before / After summary */}
      {simResult && (
        <div className="card animate-in" style={{ padding:'20px', background:'rgba(22,163,74,.05)', border:'1px solid rgba(22,163,74,.25)' }}>
          <div className="section-title" style={{ fontSize:15, marginBottom:14 }}>Simulation Result</div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12 }}>
            {[
              ['Drift Alerts', origOverall?.drift_alerts, simOverall?.drift_alerts, true],
              ['At Risk',      origOverall?.at_risk,      simOverall?.at_risk,      true],
              ['Mastered',     origOverall?.mastered,     simOverall?.mastered,     false],
              ['Accuracy',     `${((origOverall?.overall_accuracy||0)*100).toFixed(0)}%`,
                                `${((simOverall?.overall_accuracy||0)*100).toFixed(0)}%`, false],
            ].map(([label,before,after,lowerBetter])=>{
              const changed = before !== after;
              const better  = lowerBetter ? after < before : after > before;
              return (
                <div key={label} className="card" style={{ padding:'14px', textAlign:'center' }}>
                  <div style={{ fontSize:10.5, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'.07em', marginBottom:8 }}>{label}</div>
                  <div style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}>
                    <span style={{ fontFamily:'var(--font-mono)', fontSize:20, fontWeight:700, color:'var(--text-muted)' }}>{before}</span>
                    {changed && <span style={{ fontSize:16 }}>→</span>}
                    {changed && <span style={{ fontFamily:'var(--font-mono)', fontSize:22, fontWeight:800, color: better?'var(--accent-success)':'var(--status-drifting)' }}>{after}</span>}
                    {!changed && <span style={{ fontSize:11, color:'var(--text-muted)' }}>no change</span>}
                  </div>
                  {changed && <div style={{ fontSize:11, color: better?'var(--accent-success)':'var(--status-drifting)', marginTop:4 }}>{better?'↓ Improved':'↑ Worsened'}</div>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Concept grid */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))', gap:14 }}>
        {riskyConcepts.map(([cidStr, concept])=>{
          const cid = parseInt(cidStr);
          const mod = mods[String(cid)] || {};
          const simC = simResult?.concepts?.[cid];
          const origProb = concept.drift_prob;
          const simProb  = simC?.drift_prob;
          const delta    = simProb!=null ? simProb - origProb : null;
          const isModded = Object.keys(mod).length > 0;

          return (
            <div key={cid} className="card" style={{
              padding:'18px', border:`1px solid ${isModded?'var(--border-active)':'var(--border)'}`,
              transition:'border-color .2s',
            }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:10 }}>
                <div>
                  <div style={{ fontWeight:600, fontSize:13.5, color:'var(--text-primary)', marginBottom:3 }}>{concept.concept_name}</div>
                  <span className={`badge badge-${concept.status}`}>{concept.status}</span>
                </div>
                <div style={{ textAlign:'right' }}>
                  <div style={{ fontFamily:'var(--font-mono)', fontSize:18, fontWeight:700, color:STATUS_COLORS[concept.status] }}>
                    {(origProb*100).toFixed(0)}%
                  </div>
                  {delta!=null && (
                    <div style={{ fontFamily:'var(--font-mono)', fontSize:13, fontWeight:700, color: delta<0?'var(--accent-success)':'var(--status-drifting)' }}>
                      {delta<0?'↓':'↑'}{Math.abs(delta*100).toFixed(0)}%
                    </div>
                  )}
                </div>
              </div>

              {/* Risk bars */}
              <div style={{ position:'relative', height:6, background:'var(--bg-elevated)', borderRadius:3, marginBottom:12, overflow:'hidden' }}>
                <div style={{ height:'100%', width:`${origProb*100}%`, background:STATUS_COLORS[concept.status], opacity: simProb!=null?.4:1, borderRadius:3 }}/>
                {simProb!=null && (
                  <div style={{ position:'absolute', top:0, height:'100%', width:`${simProb*100}%`,
                    background: simProb<origProb?'var(--accent-success)':'var(--status-drifting)', borderRadius:3 }}/>
                )}
              </div>

              <div style={{ fontSize:11.5, color:'var(--text-muted)', marginBottom:10 }}>
                Acc: {concept.accuracy!=null?`${(concept.accuracy*100).toFixed(0)}%`:'—'} · Streak wrong: {concept.streak_wrong||0} · Attempts: {concept.attempts||0}
              </div>

              <div style={{ display:'flex', gap:8 }}>
                <button onClick={()=>toggle(cid,'correct')} style={{
                  flex:1, padding:'8px', borderRadius:7,
                  border:`1px solid ${mod.correct===1?'rgba(22,163,74,.5)':'var(--border)'}`,
                  background: mod.correct===1?'rgba(22,163,74,.1)':'var(--bg-elevated)',
                  color: mod.correct===1?'var(--accent-success)':'var(--text-secondary)',
                  fontSize:12, cursor:'pointer', fontWeight:500,
                }}>✓ Mark Correct</button>
                <button onClick={()=>toggle(cid,'wrong')} style={{
                  flex:1, padding:'8px', borderRadius:7,
                  border:`1px solid ${mod.correct===0?'rgba(220,38,38,.5)':'var(--border)'}`,
                  background: mod.correct===0?'rgba(220,38,38,.1)':'var(--bg-elevated)',
                  color: mod.correct===0?'var(--status-drifting)':'var(--text-secondary)',
                  fontSize:12, cursor:'pointer', fontWeight:500,
                }}>✗ Mark Wrong</button>
              </div>
            </div>
          );
        })}
      </div>

      {simError && (
        <div style={{ padding:'12px 16px', background:'rgba(220,38,38,.08)', border:'1px solid rgba(220,38,38,.25)', borderRadius:8, fontSize:13, color:'var(--status-drifting)' }}>
          {simError}
        </div>
      )}

      {/* Action bar */}
      <div style={{ display:'flex', gap:12, position:'sticky', bottom:0, background:'var(--bg-base)', padding:'14px 0', borderTop:'1px solid var(--border)', marginTop:'auto' }}>
        <button onClick={runSim} disabled={running || activeMods.length===0} style={{
          flex:2, padding:'11px', borderRadius:9, border:'none',
          background: activeMods.length>0 ? 'var(--accent-primary)' : 'var(--bg-elevated)',
          color: activeMods.length>0 ? '#fff' : 'var(--text-muted)',
          fontSize:13.5, fontWeight:600, cursor: activeMods.length>0&&!running?'pointer':'not-allowed',
          opacity: running?.7:1, transition:'opacity .2s',
        }}>{running ? 'Running…' : `▶ Run Simulation (${activeMods.length} change${activeMods.length!==1?'s':''})`}</button>
        <button onClick={()=>{ setMods({}); setSimResult(null); setSimError(null); }} style={{
          flex:1, padding:'11px', borderRadius:9, border:'1px solid var(--border)',
          background:'var(--bg-elevated)', color:'var(--text-secondary)', fontSize:13, cursor:'pointer',
        }}>Reset</button>
      </div>
    </div>
  );
}
function Empty(){ return <div style={{display:'flex',height:'100%',alignItems:'center',justifyContent:'center',color:'var(--text-muted)',fontSize:14}}>Select a student to run simulations</div>; }
function Spinner(){ return <div style={{display:'flex',height:'100%',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:14}}><div style={{width:36,height:36,borderRadius:'50%',border:'3px solid var(--bg-elevated)',borderTop:'3px solid var(--accent-primary)',animation:'spin 0.8s linear infinite'}}/></div>; }
function Err({msg}){ return <div style={{display:'flex',height:'100%',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:12}}><div style={{color:'var(--status-drifting)',fontSize:13}}>{msg}</div></div>; }
