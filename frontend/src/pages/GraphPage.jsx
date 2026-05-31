import React, { useState, useEffect, useRef } from 'react';
import * as d3 from 'd3';
import useStudentData from '../utils/useStudentData';

const STATUS_COLORS = { drifting:'#dc2626', at_risk:'#d97706', learning:'#2563eb', mastered:'#16a34a', unseen:'#9ca3af' };

export default function GraphPage({ studentId, analysis, setAnalysis }) {
  const { loading, error, reload } = useStudentData(studentId, analysis, setAnalysis);
  const [selected, setSelected] = useState(null);
  const svgRef = useRef(null);

  useEffect(() => {
    if (!analysis?.graph || !svgRef.current) return;
    const { graph, concepts } = analysis;
    const container = svgRef.current.parentElement;
    const W = container.clientWidth || 800;
    const H = container.clientHeight || 600;

    d3.select(svgRef.current).selectAll('*').remove();
    const svg = d3.select(svgRef.current).attr('width', W).attr('height', H);
    const defs = svg.append('defs');
    const filt = defs.append('filter').attr('id', 'glow');
    filt.append('feGaussianBlur').attr('stdDeviation', 3).attr('result', 'blur');
    const fm = filt.append('feMerge');
    fm.append('feMergeNode').attr('in', 'blur');
    fm.append('feMergeNode').attr('in', 'SourceGraphic');

    const g = svg.append('g');
    svg.call(d3.zoom().scaleExtent([0.3, 3]).on('zoom', e => g.attr('transform', e.transform)));

    const nodes = (graph.nodes || []).map(n => ({ ...n }));
    const edges = (graph.edges || []).map(e => ({ ...e }));

    const sim = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(edges).id(d=>d.id).distance(90).strength(0.4))
      .force('charge', d3.forceManyBody().strength(-280))
      .force('center', d3.forceCenter(W/2, H/2))
      .force('collision', d3.forceCollide(34));

    const link = g.append('g').selectAll('line').data(edges).join('line')
      .attr('stroke', 'var(--border-strong)').attr('stroke-width', 1.5).attr('opacity', 0.5);

    const node = g.append('g').selectAll('g').data(nodes).join('g')
      .attr('cursor', 'pointer')
      .call(d3.drag()
        .on('start', (e,d)=>{ if(!e.active) sim.alphaTarget(0.3).restart(); d.fx=d.x; d.fy=d.y; })
        .on('drag', (e,d)=>{ d.fx=e.x; d.fy=e.y; })
        .on('end', (e,d)=>{ if(!e.active) sim.alphaTarget(0); d.fx=null; d.fy=null; })
      )
      .on('click', (e,d)=>{ e.stopPropagation(); setSelected(d.id); });

    // Pulse rings for drifting
    node.append('circle').attr('r', d=>{
      const s = concepts?.[d.id]?.status;
      return s==='drifting' ? 24 : 0;
    }).attr('fill','none').attr('stroke',d=>STATUS_COLORS[concepts?.[d.id]?.status||'unseen'])
      .attr('stroke-width',1).attr('opacity',0.3)
      .each(function(d){
        if(concepts?.[d.id]?.status==='drifting'){
          const el=d3.select(this);
          (function rep(){el.attr('r',16).attr('opacity',.5).transition().duration(1600).attr('r',28).attr('opacity',0).on('end',rep);})();
        }
      });

    // Main circles
    node.append('circle').attr('r', d=>{
      const a=concepts?.[d.id]?.attempts||0;
      return 12+Math.min(a/8,8);
    })
      .attr('fill', d=>{ const c=d3.color(STATUS_COLORS[concepts?.[d.id]?.status||'unseen']); if(c){c.opacity=.85;return c.toString();} return '#888'; })
      .attr('stroke', d=> selected===d.id ? 'var(--text-primary)' : STATUS_COLORS[concepts?.[d.id]?.status||'unseen'])
      .attr('stroke-width', d=> selected===d.id ? 2.5 : 1.2)
      .attr('filter', d=> (concepts?.[d.id]?.drift_prob||0)>0.5 ? 'url(#glow)' : null);

    // Labels
    node.append('text').text(d=>(d.name||`C${d.id}`).split(' ')[0])
      .attr('text-anchor','middle').attr('dy','0.35em')
      .attr('font-size',9).attr('font-weight',600)
      .attr('fill','var(--bg-surface)').attr('pointer-events','none');

    // Risk % badge
    node.append('text')
      .text(d=>{ const dp=concepts?.[d.id]?.drift_prob||0; return dp>0.25 ? `${Math.round(dp*100)}%` : ''; })
      .attr('text-anchor','middle').attr('dy','2.6em').attr('font-size',8)
      .attr('fill',d=>STATUS_COLORS[concepts?.[d.id]?.status||'unseen']).attr('pointer-events','none');

    sim.on('tick',()=>{
      link.attr('x1',d=>d.source.x).attr('y1',d=>d.source.y).attr('x2',d=>d.target.x).attr('y2',d=>d.target.y);
      node.attr('transform',d=>`translate(${d.x},${d.y})`);
    });
    svg.on('click', ()=>setSelected(null));
    return ()=>sim.stop();
  }, [analysis, selected]);

  const sel = selected != null ? analysis?.concepts?.[selected] : null;

  if (!studentId) return <Empty/>;
  if (loading) return <Spinner/>;
  if (error) return <Err msg={error}/>;

  return (
    <div className="page-wrap" style={{ height:'100%', padding:0, overflow:'hidden', display:'flex', flexDirection:'column' }}>
      <div style={{ padding:'20px 28px 14px', borderBottom:'1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'center', flexShrink:0 }}>
        <div>
          <h1 className="section-title">Concept Map</h1>
          <p className="section-sub">Force-directed graph of concept relationships. Click a node to inspect.</p>
        </div>
        {/* Legend */}
        <div style={{ display:'flex', gap:14 }}>
          {Object.entries({Drifting:'drifting','At Risk':'at_risk',Learning:'learning',Mastered:'mastered'}).map(([label,key])=>(
            <div key={key} style={{ display:'flex', alignItems:'center', gap:5, fontSize:11.5, color:'var(--text-secondary)' }}>
              <div style={{ width:10, height:10, borderRadius:'50%', background:STATUS_COLORS[key] }}/>
              {label}
            </div>
          ))}
        </div>
      </div>

      <div style={{ flex:1, display:'grid', gridTemplateColumns: sel ? '1fr 300px' : '1fr', gap:0, minHeight:0, overflow:'hidden' }}>
        {/* Graph */}
        <div style={{ position:'relative', overflow:'hidden' }}>
          <svg ref={svgRef} style={{ width:'100%', height:'100%', display:'block' }}/>
        </div>

        {/* Detail panel */}
        {sel && (
          <div className="card animate-in" style={{ borderRadius:0, borderTop:'none', borderBottom:'none', borderRight:'none', overflow:'auto' }}>
            <div style={{ padding:'20px' }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:12 }}>
                <h2 style={{ fontFamily:'var(--font-display)', fontSize:17, fontWeight:600 }}>{sel.concept_name}</h2>
                <button onClick={()=>setSelected(null)} style={{ background:'none', border:'none', cursor:'pointer', fontSize:16, color:'var(--text-muted)' }}>✕</button>
              </div>
              <span className={`badge badge-${sel.status}`}>{sel.status}</span>

              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginTop:14 }}>
                {[
                  ['Drift Risk',  `${(sel.drift_prob*100).toFixed(0)}%`,  sel.drift_prob>0.5?'var(--status-drifting)':sel.drift_prob>0.3?'var(--status-at_risk)':'var(--accent-primary)'],
                  ['Accuracy',   sel.accuracy!=null ? `${(sel.accuracy*100).toFixed(0)}%`:'—', 'var(--text-primary)'],
                  ['Recent Acc', sel.recent_accuracy!=null ? `${(sel.recent_accuracy*100).toFixed(0)}%`:'—', 'var(--text-primary)'],
                  ['Wrong Streak', sel.streak_wrong||0, sel.streak_wrong>2?'var(--status-drifting)':'var(--text-secondary)'],
                  ['Attempts',   sel.attempts||0, 'var(--text-primary)'],
                ].map(([label,val,color])=>(
                  <div key={label} style={{ background:'var(--bg-elevated)', borderRadius:8, padding:'10px 12px' }}>
                    <div style={{ fontSize:10, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'.06em', marginBottom:4 }}>{label}</div>
                    <div style={{ fontFamily:'var(--font-mono)', fontSize:18, fontWeight:700, color }}>{val}</div>
                  </div>
                ))}
              </div>

              <div style={{ marginTop:14, height:6, background:'var(--bg-elevated)', borderRadius:3, overflow:'hidden' }}>
                <div style={{ height:'100%', width:`${(sel.drift_prob||0)*100}%`,
                  background: sel.drift_prob>0.6?'var(--status-drifting)':sel.drift_prob>0.35?'var(--status-at_risk)':'var(--accent-primary)',
                  borderRadius:3, transition:'width .4s' }}/>
              </div>

              {Object.keys(sel.shap_values||{}).length>0 && (
                <div style={{ marginTop:16 }}>
                  <div style={{ fontSize:11, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'.07em', fontWeight:600, marginBottom:10 }}>SHAP Attribution</div>
                  {Object.entries(sel.shap_values).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,6).map(([k,v])=>(
                    <div key={k} style={{ marginBottom:7 }}>
                      <div style={{ display:'flex', justifyContent:'space-between', fontSize:11, marginBottom:2 }}>
                        <span style={{ color:'var(--text-secondary)' }}>{k.replace(/_/g,' ')}</span>
                        <span style={{ fontFamily:'var(--font-mono)', fontSize:10.5, color:v>0?'var(--status-drifting)':'var(--status-mastered)' }}>{v>0?'+':''}{v.toFixed(3)}</span>
                      </div>
                      <div style={{ height:4, background:'var(--bg-elevated)', borderRadius:2, overflow:'hidden' }}>
                        <div style={{ height:'100%', width:`${Math.min(Math.abs(v)*200, 100)}%`, background:v>0?'var(--status-drifting)':'var(--status-mastered)', borderRadius:2 }}/>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
function Empty(){ return <div style={{display:'flex',height:'100%',alignItems:'center',justifyContent:'center',color:'var(--text-muted)',fontSize:14}}>Select a student to view concept map</div>; }
function Spinner(){ return <div style={{display:'flex',height:'100%',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:14}}><div style={{width:36,height:36,borderRadius:'50%',border:'3px solid var(--bg-elevated)',borderTop:'3px solid var(--accent-primary)',animation:'spin 0.8s linear infinite'}}/><div style={{color:'var(--text-muted)',fontSize:13}}>Building concept graph…</div></div>; }
function Err({msg}){ return <div style={{display:'flex',height:'100%',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:12}}><div style={{fontSize:28}}>⚠️</div><div style={{color:'var(--status-drifting)',fontSize:13}}>{msg}</div></div>; }
