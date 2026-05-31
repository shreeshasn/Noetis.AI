import React, { useState, useRef, useEffect } from 'react';
import useStudentData from '../utils/useStudentData';
import { askTutor } from '../utils/api';

const QUICK = [
  { label:'Why is drift high?',           q:'Why is drift risk high for this student?' },
  { label:'What should be reviewed?',      q:'What topics should this student review?' },
  { label:'How to improve performance?',   q:'How can we improve this student\'s performance?' },
  { label:'Summarize overall status',      q:'Summarize the overall status of this student' },
  { label:'What are the top risk topics?', q:'Which are the top risk concepts and why?' },
  { label:'Recommend next steps',          q:'Recommend the next learning steps for this student' },
];

export default function ExplanationPage({ studentId, analysis, setAnalysis }) {
  const { loading, error } = useStudentData(studentId, analysis, setAnalysis);
  const [selectedConcept, setSelectedConcept] = useState(null);
  const [messages, setMessages]     = useState([]);
  const [input, setInput]           = useState('');
  const [thinking, setThinking]     = useState(false);
  const bottomRef = useRef(null);

  useEffect(()=>{ bottomRef.current?.scrollIntoView({behavior:'smooth'}); }, [messages]);

  useEffect(()=>{
    if (analysis && messages.length === 0) {
      setMessages([{ role:'assistant', text:"Hello! I'm **Noetis**, your AI learning assistant. Select a concept from the list or ask me anything about this student's performance.", ts:Date.now() }]);
    }
  }, [analysis]); // eslint-disable-line

  const send = async (text, conceptId=null) => {
    if (!text.trim() || thinking) return;
    const cid = conceptId ?? selectedConcept;
    setMessages(p=>[...p, { role:'user', text, ts:Date.now() }]);
    setInput(''); setThinking(true);
    try {
      const res = await askTutor(studentId, cid, text);
      setMessages(p=>[...p, { role:'assistant', text: res.explanation || 'No response received.', ts:Date.now() }]);
    } catch {
      setMessages(p=>[...p, { role:'assistant', text:'⚠️ Could not reach the AI tutor.', ts:Date.now(), err:true }]);
    } finally { setThinking(false); }
  };

  const concepts = analysis?.concepts || {};
  const conceptList = Object.values(concepts).filter(c=>c.attempts>0).sort((a,b)=>b.drift_prob-a.drift_prob);

  if (!studentId) return <Empty/>;
  if (loading) return <Spinner/>;
  if (error) return <Err msg={error}/>;

  const selC = selectedConcept != null ? concepts[selectedConcept] : null;

  return (
    <div style={{ display:'flex', height:'100%', overflow:'hidden' }}>
      {/* Left — concept picker */}
      <div style={{ width:220, borderRight:'1px solid var(--border)', display:'flex', flexDirection:'column', flexShrink:0 }}>
        <div style={{ padding:'16px', borderBottom:'1px solid var(--border)', flexShrink:0 }}>
          <div style={{ fontFamily:'var(--font-display)', fontSize:13, fontWeight:600, marginBottom:2 }}>Concepts</div>
          <div style={{ fontSize:11, color:'var(--text-muted)' }}>Click to focus explanation</div>
        </div>
        <div style={{ flex:1, overflow:'auto', padding:'8px' }}>
          <div onClick={()=>setSelectedConcept(null)} style={{
            padding:'8px 10px', borderRadius:7, cursor:'pointer', marginBottom:2,
            background: selectedConcept===null ? 'var(--accent-primary-light)' : 'transparent',
            border:`1px solid ${selectedConcept===null?'var(--border-active)':'transparent'}`,
            fontSize:12.5, color: selectedConcept===null?'var(--accent-primary)':'var(--text-secondary)', fontWeight:500,
          }}>
            ⊞ All concepts
          </div>
          {conceptList.map(c=>(
            <div key={c.concept_id} onClick={()=>setSelectedConcept(c.concept_id)} style={{
              padding:'9px 10px', borderRadius:7, cursor:'pointer', marginBottom:2,
              background: selectedConcept===c.concept_id ? 'var(--accent-primary-light)' : 'transparent',
              border:`1px solid ${selectedConcept===c.concept_id?'var(--border-active)':'transparent'}`,
              transition:'all .12s',
            }}>
              <div style={{ fontSize:12, fontWeight:500, color:'var(--text-primary)', marginBottom:2 }}>{c.concept_name}</div>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                <span className={`badge badge-${c.status}`} style={{ fontSize:9 }}>{c.status}</span>
                <span style={{ fontFamily:'var(--font-mono)', fontSize:10.5, color:'var(--text-muted)' }}>{(c.drift_prob*100).toFixed(0)}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right — chat */}
      <div style={{ flex:1, display:'flex', flexDirection:'column', overflow:'hidden' }}>
        {/* Chat header */}
        <div style={{ padding:'14px 20px', borderBottom:'1px solid var(--border)', flexShrink:0, display:'flex', alignItems:'center', gap:12 }}>
          <div style={{ width:36, height:36, borderRadius:'50%', background:'linear-gradient(135deg,var(--accent-primary),var(--accent-secondary))', display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontSize:16 }}>✦</div>
          <div>
            <div style={{ fontFamily:'var(--font-display)', fontWeight:600, fontSize:14 }}>
              Noetis AI Tutor
              {selC && <span style={{ fontFamily:'var(--font-body)', fontWeight:400, fontSize:12, color:'var(--text-muted)', marginLeft:8 }}>— {selC.concept_name}</span>}
            </div>
            <div style={{ fontSize:11, color:'var(--accent-secondary)' }}>Question-aware explanations with SHAP grounding</div>
          </div>
        </div>

        {/* Messages */}
        <div style={{ flex:1, overflow:'auto', padding:'16px 20px', display:'flex', flexDirection:'column', gap:12 }}>
          {messages.map((m,i)=>(
            <div key={i} style={{ display:'flex', flexDirection:'column', alignItems: m.role==='user'?'flex-end':'flex-start', animation:'fadeIn .25s ease' }}>
              {m.role==='assistant' && (
                <div style={{ fontSize:10.5, color:'var(--text-muted)', marginBottom:4, paddingLeft:4 }}>Noetis</div>
              )}
              <div style={{
                maxWidth:'80%', padding:'12px 15px', borderRadius: m.role==='user'?'14px 14px 4px 14px':'14px 14px 14px 4px',
                background: m.role==='user' ? 'var(--accent-primary)' : m.err?'rgba(220,38,38,.08)':'var(--bg-elevated)',
                color: m.role==='user' ? '#fff' : 'var(--text-primary)',
                border:`1px solid ${m.role==='user'?'transparent':m.err?'rgba(220,38,38,.2)':'var(--border)'}`,
                fontSize:13.5, lineHeight:1.65,
              }}>
                {renderMd(m.text)}
              </div>
              <div style={{ fontSize:9.5, color:'var(--text-muted)', marginTop:3 }}>
                {new Date(m.ts).toLocaleTimeString()}
              </div>
            </div>
          ))}
          {thinking && (
            <div style={{ display:'flex', alignItems:'center', gap:8, color:'var(--text-muted)', fontSize:12 }}>
              {[0,1,2].map(i=>(
                <div key={i} style={{ width:6, height:6, borderRadius:'50%', background:'var(--accent-primary)', animation:`pulse 1.4s ${i*.2}s infinite` }}/>
              ))}
              Noetis is thinking…
            </div>
          )}
          <div ref={bottomRef}/>
        </div>

        {/* Quick prompts */}
        <div style={{ padding:'8px 16px 0', display:'flex', flexWrap:'wrap', gap:6, flexShrink:0 }}>
          {QUICK.map(({ label, q })=>(
            <button key={label} onClick={()=>send(q)} disabled={thinking} style={{
              padding:'5px 12px', borderRadius:100, border:'1px solid var(--border)',
              background:'var(--bg-elevated)', color:'var(--text-secondary)',
              fontSize:11.5, cursor:'pointer', transition:'all .15s',
            }}
              onMouseEnter={e=>{ e.target.style.borderColor='var(--border-active)'; e.target.style.color='var(--accent-primary)'; }}
              onMouseLeave={e=>{ e.target.style.borderColor='var(--border)'; e.target.style.color='var(--text-secondary)'; }}
            >{label}</button>
          ))}
        </div>

        {/* Input */}
        <div style={{ padding:'12px 16px', display:'flex', gap:10, borderTop:'1px solid var(--border)', marginTop:8, flexShrink:0 }}>
          <input
            value={input} onChange={e=>setInput(e.target.value)}
            onKeyDown={e=>{ if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); send(input); }}}
            disabled={thinking}
            placeholder={selC ? `Ask about ${selC.concept_name}…` : 'Ask anything about this student…'}
            style={{
              flex:1, padding:'10px 14px', borderRadius:9, border:'1px solid var(--border)',
              background:'var(--bg-elevated)', color:'var(--text-primary)', fontSize:13.5,
              outline:'none', transition:'border-color .2s',
            }}
            onFocus={e=>e.target.style.borderColor='var(--border-active)'}
            onBlur={e=>e.target.style.borderColor='var(--border)'}
          />
          <button onClick={()=>send(input)} disabled={thinking||!input.trim()} style={{
            padding:'10px 18px', borderRadius:9, border:'none',
            background:'var(--accent-primary)', color:'#fff', fontSize:15, cursor:'pointer',
            opacity: thinking||!input.trim() ? .5 : 1,
          }}>↑</button>
        </div>
      </div>
    </div>
  );
}

function renderMd(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p,i)=> p.startsWith('**')&&p.endsWith('**') ? <strong key={i}>{p.slice(2,-2)}</strong> : <span key={i}>{p}</span>);
}
function Empty(){ return <div style={{display:'flex',height:'100%',alignItems:'center',justifyContent:'center',color:'var(--text-muted)',fontSize:14}}>Select a student to use the AI tutor</div>; }
function Spinner(){ return <div style={{display:'flex',height:'100%',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:14}}><div style={{width:36,height:36,borderRadius:'50%',border:'3px solid var(--bg-elevated)',borderTop:'3px solid var(--accent-primary)',animation:'spin 0.8s linear infinite'}}/></div>; }
function Err({msg}){ return <div style={{display:'flex',height:'100%',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:12}}><div style={{color:'var(--status-drifting)',fontSize:13}}>{msg}</div></div>; }
