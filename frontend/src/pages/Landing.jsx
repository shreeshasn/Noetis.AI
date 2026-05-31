import React, { useEffect, useRef } from 'react';
import NoetisLogo from '../components/Logo';

export default function Landing({ onEnter, loading }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); let raf;
    const resize = () => { canvas.width=window.innerWidth; canvas.height=window.innerHeight; };
    resize(); window.addEventListener('resize', resize);
    const pts = Array.from({length:55}, ()=>({
      x:Math.random()*canvas.width, y:Math.random()*canvas.height,
      vx:(Math.random()-.5)*.35, vy:(Math.random()-.5)*.35,
      r:Math.random()*1.8+.8, p:Math.random()*Math.PI*2,
    }));
    const draw = () => {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      pts.forEach(p=>{ p.x+=p.vx; p.y+=p.vy; p.p+=.018;
        if(p.x<0||p.x>canvas.width) p.vx*=-1;
        if(p.y<0||p.y>canvas.height) p.vy*=-1;
      });
      for(let i=0;i<pts.length;i++) for(let j=i+1;j<pts.length;j++){
        const dx=pts[i].x-pts[j].x, dy=pts[i].y-pts[j].y, d=Math.sqrt(dx*dx+dy*dy);
        if(d<120){ ctx.strokeStyle=`rgba(37,99,235,${(1-d/120)*.12})`; ctx.lineWidth=.8;
          ctx.beginPath(); ctx.moveTo(pts[i].x,pts[i].y); ctx.lineTo(pts[j].x,pts[j].y); ctx.stroke(); }
      }
      pts.forEach(p=>{
        const g=.5+.5*Math.sin(p.p);
        ctx.fillStyle=`rgba(37,99,235,${.5+.4*g})`;
        ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill();
      });
      raf=requestAnimationFrame(draw);
    };
    raf=requestAnimationFrame(draw);
    return ()=>{ cancelAnimationFrame(raf); window.removeEventListener('resize',resize); };
  }, []);

  return (
    <div style={{ position:'relative', width:'100%', height:'100%', background:'var(--bg-base)',
                  display:'flex', alignItems:'center', justifyContent:'center', overflow:'hidden' }}>
      <canvas ref={canvasRef} style={{ position:'absolute', inset:0, opacity:.5 }}/>
      <div style={{ position:'relative', zIndex:2, textAlign:'center', maxWidth:560, padding:'0 28px', animation:'fadeIn .8s ease' }}>
        <div style={{ display:'flex', justifyContent:'center', marginBottom:32 }}>
          <NoetisLogo size={52} showText={true}/>
        </div>
        <h1 style={{ fontFamily:'var(--font-display)', fontWeight:700, fontSize:40,
                     lineHeight:1.12, letterSpacing:'-.03em', marginBottom:16, color:'var(--text-primary)' }}>
          Cognitive Drift<br/>
          <span style={{ color:'var(--accent-primary)' }}>Intelligence</span>
        </h1>
        <p style={{ color:'var(--text-secondary)', fontSize:15.5, lineHeight:1.7, marginBottom:36 }}>
          Track how student understanding evolves over time. Detect knowledge decay early,
          visualize concept mastery, and intervene before it's too late.
        </p>
        <div style={{ display:'flex', justifyContent:'center', flexWrap:'wrap', gap:8, marginBottom:36 }}>
          {['Transformer + GNN','XGBoost Classifier','SHAP Explainability','AI Tutor','What-If Simulator']
            .map(f=>(
              <span key={f} style={{ padding:'5px 13px', borderRadius:100,
                background:'var(--accent-primary-light)', border:'1px solid var(--border-active)',
                fontSize:12, color:'var(--accent-primary)' }}>{f}</span>
          ))}
        </div>
        <button onClick={onEnter} disabled={loading} style={{
          padding:'13px 40px', background:'var(--accent-primary)', border:'none',
          borderRadius:10, color:'#fff', fontSize:15, fontWeight:600, cursor:loading?'wait':'pointer',
          boxShadow:'0 4px 20px rgba(37,99,235,.3)', transition:'transform .15s, box-shadow .15s',
        }}
          onMouseEnter={e=>{ e.target.style.transform='translateY(-1px)'; e.target.style.boxShadow='0 8px 28px rgba(37,99,235,.4)'; }}
          onMouseLeave={e=>{ e.target.style.transform='translateY(0)'; e.target.style.boxShadow='0 4px 20px rgba(37,99,235,.3)'; }}
        >{loading ? 'Loading…' : 'Launch Dashboard →'}</button>
        <div style={{ marginTop:20, fontSize:11, color:'var(--text-muted)' }}>
          Built on EdNet · 131M+ interactions · Transformer · GNN · XGBoost
        </div>
      </div>
    </div>
  );
}
