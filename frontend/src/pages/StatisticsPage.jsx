import React, { useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend, ScatterChart, Scatter, Cell
} from 'recharts';
import useStudentData from '../utils/useStudentData';

const STATUS_COLORS = {
  drifting: '#dc2626', at_risk: '#d97706',
  learning: '#2563eb', mastered: '#16a34a', unseen: '#9ca3af'
};

const TT_STYLE = {
  background: 'var(--bg-surface)', border: '1px solid var(--border)',
  borderRadius: 8, fontSize: 11.5, color: 'var(--text-primary)'
};

export default function StatisticsPage({ studentId, analysis, setAnalysis }) {
  const { loading, error } = useStudentData(studentId, analysis, setAnalysis);

  const { accuracyByConceptData, driftRiskData, timelineChartData, scatterData } = useMemo(() => {
    if (!analysis) return {};
    const concepts = Object.values(analysis.concepts || {});
    const seen = concepts.filter(c => c.attempts > 0);

    // 1. Accuracy by concept (sorted)
    const accuracyByConceptData = seen
      .sort((a, b) => (b.accuracy || 0) - (a.accuracy || 0))
      .slice(0, 16)
      .map(c => ({
        name: c.concept_name?.length > 11 ? c.concept_name.slice(0, 10) + '…' : c.concept_name,
        Accuracy: Math.round((c.accuracy || 0) * 100),
        Recent: Math.round((c.recent_accuracy || 0) * 100),
        status: c.status,
      }));

    // 2. Drift risk distribution
    const driftRiskData = seen
      .sort((a, b) => b.drift_prob - a.drift_prob)
      .slice(0, 16)
      .map(c => ({
        name: c.concept_name?.length > 11 ? c.concept_name.slice(0, 10) + '…' : c.concept_name,
        Risk: Math.round((c.drift_prob || 0) * 100),
        status: c.status,
      }));

    // 3. Accuracy over time (from timeline)
    const tl = analysis.timeline || [];
    const byTime = {};
    tl.forEach(e => {
      const t = e.time_idx || 0;
      if (!byTime[t]) byTime[t] = { correct: 0, total: 0, drifts: 0 };
      byTime[t].correct += e.correct;
      byTime[t].total   += 1;
      byTime[t].drifts  += e.drift || 0;
    });
    const timelineChartData = Object.entries(byTime)
      .sort((a, b) => +a[0] - +b[0])
      .map(([t, v]) => ({
        t: +t,
        Accuracy: Math.round((v.correct / v.total) * 100),
        Drifts: v.drifts,
      }));

    // 4. Scatter: attempts vs accuracy
    const scatterData = seen.map(c => ({
      x: c.attempts,
      y: Math.round((c.accuracy || 0) * 100),
      name: c.concept_name,
      status: c.status,
      risk: c.drift_prob,
    }));

    return { accuracyByConceptData, driftRiskData, timelineChartData, scatterData };
  }, [analysis]);

  if (!studentId) return <Empty />;
  if (loading)    return <Spinner />;
  if (error)      return <Err msg={error} />;
  if (!analysis)  return <Spinner />;

  return (
    <div className="page-wrap">
      <div className="page-header">
        <h1 className="section-title">Statistics</h1>
        <p className="section-sub">
          Detailed performance charts for student{' '}
          <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-primary)' }}>
            {studentId === 99999 ? 'UPLOAD' : `S-${String(studentId).padStart(4, '0')}`}
          </span>
        </p>
      </div>

      {/* Row 1: Accuracy over time */}
      <div className="card" style={{ padding: '22px 24px' }}>
        <div style={{ marginBottom: 16 }}>
          <div className="section-title" style={{ fontSize: 15 }}>Accuracy Over Time</div>
          <div className="section-sub">Rolling correctness rate and drift event count across interaction sequence</div>
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={timelineChartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="t" tick={{ fontSize: 11, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
              label={{ value: 'Interaction index', position: 'insideBottom', offset: -2, fontSize: 11, fill: 'var(--text-muted)' }} />
            <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
            <Tooltip contentStyle={TT_STYLE} formatter={(v, n) => [`${v}${n === 'Accuracy' ? '%' : ''}`, n]} />
            <Legend iconType="circle" wrapperStyle={{ fontSize: 12, color: 'var(--text-secondary)' }} />
            <Line type="monotone" dataKey="Accuracy" stroke="var(--accent-primary)" strokeWidth={2}
              dot={false} activeDot={{ r: 4 }} />
            <Line type="monotone" dataKey="Drifts" stroke="var(--status-drifting)" strokeWidth={1.5}
              dot={false} strokeDasharray="4 4" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Row 2: Accuracy by concept + Drift risk */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
        {/* Accuracy by concept */}
        <div className="card" style={{ padding: '22px 24px' }}>
          <div style={{ marginBottom: 16 }}>
            <div className="section-title" style={{ fontSize: 15 }}>Accuracy by Concept</div>
            <div className="section-sub">Overall vs recent accuracy per topic (top 16)</div>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={accuracyByConceptData} layout="vertical"
              margin={{ top: 0, right: 16, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
              <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }} unit="%" />
              <YAxis type="category" dataKey="name" width={82}
                tick={{ fontSize: 10.5, fill: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }} />
              <Tooltip contentStyle={TT_STYLE} formatter={(v, n) => [`${v}%`, n]} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 11, color: 'var(--text-secondary)' }} />
              <Bar dataKey="Accuracy" fill="var(--accent-primary)" radius={[0, 3, 3, 0]} barSize={8}>
                {(accuracyByConceptData || []).map((entry, i) => (
                  <Cell key={i} fill={STATUS_COLORS[entry.status] || 'var(--accent-primary)'} />
                ))}
              </Bar>
              <Bar dataKey="Recent" fill="var(--accent-secondary)" radius={[0, 3, 3, 0]} barSize={5} opacity={0.7} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Drift risk */}
        <div className="card" style={{ padding: '22px 24px' }}>
          <div style={{ marginBottom: 16 }}>
            <div className="section-title" style={{ fontSize: 15 }}>Drift Risk Distribution</div>
            <div className="section-sub">XGBoost-predicted drift probability per concept</div>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={driftRiskData} layout="vertical"
              margin={{ top: 0, right: 16, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
              <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }} unit="%" />
              <YAxis type="category" dataKey="name" width={82}
                tick={{ fontSize: 10.5, fill: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }} />
              <Tooltip contentStyle={TT_STYLE} formatter={(v) => [`${v}%`, 'Drift Risk']} />
              <Bar dataKey="Risk" radius={[0, 3, 3, 0]} barSize={10}>
                {(driftRiskData || []).map((entry, i) => (
                  <Cell key={i} fill={
                    entry.Risk > 60 ? '#dc2626' :
                    entry.Risk > 35 ? '#d97706' :
                    entry.Risk > 15 ? '#2563eb' : '#16a34a'
                  } />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Row 3: Scatter */}
      <div className="card" style={{ padding: '22px 24px' }}>
        <div style={{ marginBottom: 16 }}>
          <div className="section-title" style={{ fontSize: 15 }}>Attempts vs. Accuracy</div>
          <div className="section-sub">
            Each point is a concept. Color = status. Size indicates drift risk.
          </div>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <ScatterChart margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="x" name="Attempts" type="number"
              tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
              label={{ value: 'Attempts', position: 'insideBottom', offset: -10, fontSize: 11, fill: 'var(--text-muted)' }} />
            <YAxis dataKey="y" name="Accuracy %" type="number" domain={[0, 100]}
              tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
              label={{ value: 'Accuracy %', angle: -90, position: 'insideLeft', fontSize: 11, fill: 'var(--text-muted)' }} />
            <Tooltip contentStyle={TT_STYLE}
              formatter={(v, n, p) => [
                n === 'Accuracy %' ? `${v}%` : v,
                n
              ]}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0]?.payload;
                return (
                  <div style={{ ...TT_STYLE, padding: '10px 13px' }}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>{d?.name}</div>
                    <div>Attempts: {d?.x}</div>
                    <div>Accuracy: {d?.y}%</div>
                    <div>Drift risk: {Math.round((d?.risk || 0) * 100)}%</div>
                    <span className={`badge badge-${d?.status}`} style={{ marginTop: 4, display: 'inline-block' }}>{d?.status}</span>
                  </div>
                );
              }}
            />
            <Scatter data={scatterData || []} shape={(props) => {
              const { cx, cy, payload } = props;
              const r = 5 + (payload.risk || 0) * 10;
              return <circle cx={cx} cy={cy} r={r} fill={STATUS_COLORS[payload.status] || '#888'}
                fillOpacity={0.75} stroke="var(--bg-surface)" strokeWidth={1.5} />;
            }} />
          </ScatterChart>
        </ResponsiveContainer>
        {/* Legend */}
        <div style={{ display: 'flex', gap: 16, justifyContent: 'center', marginTop: 8 }}>
          {Object.entries({ Drifting: 'drifting', 'At Risk': 'at_risk', Learning: 'learning', Mastered: 'mastered' })
            .map(([label, key]) => (
              <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--text-secondary)' }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', background: STATUS_COLORS[key] }} />
                {label}
              </div>
            ))}
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>· Bubble size = drift risk</div>
        </div>
      </div>

      {/* Row 4: SHAP table */}
      <div className="card" style={{ padding: '22px 24px' }}>
        <div style={{ marginBottom: 16 }}>
          <div className="section-title" style={{ fontSize: 15 }}>Top Drifting Concepts — Detail Table</div>
          <div className="section-sub">SHAP attribution breakdown for highest-risk concepts</div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border)', textAlign: 'left' }}>
                {['Concept', 'Status', 'Drift Risk', 'Accuracy', 'Recent', 'Wrong Streak', 'Top SHAP Factor'].map(h => (
                  <th key={h} style={{ padding: '8px 12px', fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '.07em', fontWeight: 600, whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.values(analysis.concepts || {})
                .filter(c => c.attempts > 0)
                .sort((a, b) => b.drift_prob - a.drift_prob)
                .slice(0, 12)
                .map(c => {
                  const topShap = Object.entries(c.shap_values || {})
                    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
                  return (
                    <tr key={c.concept_id} style={{ borderBottom: '1px solid var(--border)' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                      <td style={{ padding: '9px 12px', fontWeight: 500 }}>{c.concept_name}</td>
                      <td style={{ padding: '9px 12px' }}>
                        <span className={`badge badge-${c.status}`}>{c.status}</span>
                      </td>
                      <td style={{ padding: '9px 12px', fontFamily: 'var(--font-mono)', fontWeight: 700,
                        color: c.drift_prob > 0.6 ? 'var(--status-drifting)' : c.drift_prob > 0.35 ? 'var(--status-at_risk)' : 'var(--text-primary)' }}>
                        {(c.drift_prob * 100).toFixed(0)}%
                      </td>
                      <td style={{ padding: '9px 12px', fontFamily: 'var(--font-mono)' }}>
                        {c.accuracy != null ? `${(c.accuracy * 100).toFixed(0)}%` : '—'}
                      </td>
                      <td style={{ padding: '9px 12px', fontFamily: 'var(--font-mono)' }}>
                        {c.recent_accuracy != null ? `${(c.recent_accuracy * 100).toFixed(0)}%` : '—'}
                      </td>
                      <td style={{ padding: '9px 12px', fontFamily: 'var(--font-mono)',
                        color: (c.streak_wrong || 0) > 2 ? 'var(--status-drifting)' : 'var(--text-secondary)' }}>
                        {c.streak_wrong || 0}
                      </td>
                      <td style={{ padding: '9px 12px', fontSize: 12, color: 'var(--text-muted)' }}>
                        {topShap ? (
                          <span>
                            <span style={{ color: topShap[1] > 0 ? 'var(--status-drifting)' : 'var(--status-mastered)', fontWeight: 600 }}>
                              {topShap[1] > 0 ? '↑' : '↓'}
                            </span>
                            {' '}{topShap[0].replace(/_/g, ' ')}
                            {' '}
                            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>({topShap[1] > 0 ? '+' : ''}{topShap[1].toFixed(3)})</span>
                          </span>
                        ) : '—'}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Empty() { return <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 14 }}>Select a student to view statistics</div>; }
function Spinner() { return <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 14 }}><div style={{ width: 36, height: 36, borderRadius: '50%', border: '3px solid var(--bg-elevated)', borderTop: '3px solid var(--accent-primary)', animation: 'spin 0.8s linear infinite' }} /></div>; }
function Err({ msg }) { return <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12 }}><div style={{ color: 'var(--status-drifting)', fontSize: 13 }}>{msg}</div></div>; }
