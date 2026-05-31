import React, { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';

export default function ShapPanel({ conceptResult }) {
  const data = useMemo(() => {
    if (!conceptResult?.shap_values) return [];
    const vals = conceptResult.shap_values;
    return Object.entries(vals)
      .map(([name, value]) => ({ name: formatFeatureName(name), value: parseFloat(value.toFixed(4)) }))
      .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
      .slice(0, 8);
  }, [conceptResult]);

  if (!conceptResult) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', fontSize: 13 }}>
        Select a concept to see explanation
      </div>
    );
  }

  const { concept_name, drift_prob, status, accuracy, recent_accuracy, streak_wrong, attempts } = conceptResult;

  return (
    <div style={{ padding: '12px', height: '100%', overflow: 'auto' }}>
      {/* Header */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>
            {concept_name}
          </div>
          <span className={`badge badge-${status}`}>{status.replace('_', ' ')}</span>
        </div>

        {/* Stats row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
          {[
            { label: 'Drift Risk', value: `${(drift_prob * 100).toFixed(0)}%`, color: drift_prob > 0.5 ? 'var(--status-drifting)' : drift_prob > 0.3 ? 'var(--status-at-risk)' : 'var(--status-mastered)' },
            { label: 'Accuracy', value: accuracy != null ? `${(accuracy * 100).toFixed(0)}%` : 'N/A', color: 'var(--text-primary)' },
            { label: 'Recent Acc', value: recent_accuracy != null ? `${(recent_accuracy * 100).toFixed(0)}%` : 'N/A', color: 'var(--text-primary)' },
            { label: 'Wrong Streak', value: streak_wrong || 0, color: streak_wrong > 2 ? 'var(--status-drifting)' : 'var(--text-secondary)' },
          ].map(stat => (
            <div key={stat.label} style={{
              background: 'var(--bg-surface)',
              borderRadius: 8,
              padding: '8px 10px',
              border: '1px solid var(--border)',
            }}>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 2, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {stat.label}
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, color: stat.color, fontFamily: 'var(--font-mono)' }}>
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        {/* Drift risk bar */}
        <div style={{ marginBottom: 4 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>
            <span>Drift Risk Score</span>
            <span style={{ fontFamily: 'var(--font-mono)' }}>{(drift_prob * 100).toFixed(1)}%</span>
          </div>
          <div style={{ height: 6, background: 'var(--bg-surface)', borderRadius: 3, overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: `${drift_prob * 100}%`,
              background: drift_prob > 0.7 ? 'var(--status-drifting)' : drift_prob > 0.4 ? 'var(--accent-warn)' : 'var(--accent-primary)',
              borderRadius: 3,
              transition: 'width 0.5s ease',
            }} />
          </div>
        </div>
      </div>

      {/* SHAP chart */}
      {data.length > 0 && (
        <div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>
            Feature Attribution (SHAP)
          </div>
          <div style={{ height: 180 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} layout="vertical" margin={{ left: 0, right: 20, top: 0, bottom: 0 }}>
                <XAxis type="number" tick={{ fontSize: 9, fill: '#8892b0', fontFamily: 'DM Mono' }}
                  domain={['auto', 'auto']} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: '#8892b0', fontFamily: 'DM Sans' }}
                  width={90} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ background: '#0b1020', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 8, fontSize: 11 }}
                  formatter={(v) => [v.toFixed(4), 'SHAP']}
                />
                <ReferenceLine x={0} stroke="rgba(255,255,255,0.1)" />
                <Bar dataKey="value" radius={[0, 3, 3, 0]}>
                  {data.map((entry, i) => (
                    <Cell key={i} fill={entry.value > 0 ? '#ff4d6d' : '#3ddc97'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div style={{ display: 'flex', gap: 12, marginTop: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: 'var(--text-muted)' }}>
              <div style={{ width: 10, height: 10, background: '#ff4d6d', borderRadius: 2 }} />
              Increases drift risk
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: 'var(--text-muted)' }}>
              <div style={{ width: 10, height: 10, background: '#3ddc97', borderRadius: 2 }} />
              Decreases drift risk
            </div>
          </div>
        </div>
      )}

      {/* Attempts */}
      <div style={{ marginTop: 12, padding: '8px 10px', background: 'var(--bg-surface)', borderRadius: 8, border: '1px solid var(--border)' }}>
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Total attempts: </span>
        <span style={{ fontSize: 11, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{attempts || 0}</span>
      </div>
    </div>
  );
}

function formatFeatureName(name) {
  const map = {
    rolling_correct_5: 'Rolling Acc (5)',
    streak_wrong: 'Wrong Streak',
    streak_correct: 'Correct Streak',
    decay_factor: 'Time Decay',
    student_rolling_acc: 'Overall Acc',
    concept_difficulty: 'Concept Diff.',
    elapsed_time: 'Time on Q',
    time_gap: 'Time Gap',
  };
  if (map[name]) return map[name];
  if (name.startsWith('seq_')) return `Seq Emb ${name.slice(4)}`;
  if (name.startsWith('gnn_')) return `Graph ${name.slice(4)}`;
  return name;
}
