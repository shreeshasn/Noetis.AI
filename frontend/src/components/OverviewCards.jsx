import React from 'react';
import { RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer, Tooltip } from 'recharts';

export default function OverviewCards({ overall, conceptResults }) {
  const cards = [
    {
      label: 'Overall Accuracy',
      value: overall ? `${(overall.overall_accuracy * 100).toFixed(1)}%` : '—',
      sub: `${overall?.total_attempts || 0} attempts`,
      color: '#4f7cff',
      icon: '◎',
    },
    {
      label: 'Concepts Seen',
      value: overall?.concepts_seen ?? '—',
      sub: 'unique topics',
      color: '#00e5c8',
      icon: '⬡',
    },
    {
      label: 'Drift Alerts',
      value: overall?.drift_alerts ?? '—',
      sub: 'active',
      color: '#ff4d6d',
      icon: '⚠',
      alert: (overall?.drift_alerts ?? 0) > 0,
    },
    {
      label: 'At Risk',
      value: overall?.at_risk ?? '—',
      sub: 'concepts',
      color: '#ff8c42',
      icon: '◈',
    },
    {
      label: 'Mastered',
      value: overall?.mastered ?? '—',
      sub: 'concepts',
      color: '#3ddc97',
      icon: '✓',
    },
  ];

  // Radar data from top concepts
  const radarData = Object.values(conceptResults || {})
    .filter(c => c.attempts > 0)
    .sort((a, b) => b.attempts - a.attempts)
    .slice(0, 6)
    .map(c => ({
      concept: c.concept_name?.split(' ')[0] || `C${c.concept_id}`,
      accuracy: Math.round((c.accuracy || 0) * 100),
      risk: Math.round((c.drift_prob || 0) * 100),
    }));

  return (
    <div style={{ display: 'flex', gap: 10, height: '100%', alignItems: 'stretch' }}>
      {/* Stat cards */}
      <div style={{ display: 'flex', gap: 8, flex: 1 }}>
        {cards.map(card => (
          <div key={card.label} style={{
            flex: 1,
            background: 'var(--bg-elevated)',
            border: `1px solid ${card.alert ? 'rgba(255,77,109,0.3)' : 'var(--border)'}`,
            borderRadius: 12,
            padding: '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden',
            animation: 'fadeIn 0.4s ease',
          }}>
            {/* Background glow */}
            <div style={{
              position: 'absolute',
              top: -20,
              right: -20,
              width: 60,
              height: 60,
              borderRadius: '50%',
              background: card.color,
              opacity: 0.05,
              filter: 'blur(20px)',
            }} />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>
                {card.label}
              </div>
              <span style={{ fontSize: 16, color: card.color, opacity: 0.7 }}>{card.icon}</span>
            </div>

            <div>
              <div style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 800,
                fontSize: 24,
                color: card.alert ? card.color : 'var(--text-primary)',
                lineHeight: 1,
                marginBottom: 3,
              }}>
                {card.value}
              </div>
              <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{card.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Radar chart */}
      {radarData.length > 2 && (
        <div style={{
          width: 200,
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border)',
          borderRadius: 12,
          padding: '10px 8px 4px',
          display: 'flex',
          flexDirection: 'column',
        }}>
          <div style={{ fontSize: 9.5, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, marginBottom: 4, paddingLeft: 4 }}>
            Concept Radar
          </div>
          <div style={{ flex: 1 }}>
            <ResponsiveContainer width="100%" height={110}>
              <RadarChart data={radarData} margin={{ top: 5, right: 20, bottom: 5, left: 20 }}>
                <PolarGrid stroke="rgba(255,255,255,0.05)" />
                <PolarAngleAxis dataKey="concept" tick={{ fontSize: 8, fill: '#8892b0', fontFamily: 'DM Sans' }} />
                <Radar name="Accuracy" dataKey="accuracy" stroke="#4f7cff" fill="#4f7cff" fillOpacity={0.15} strokeWidth={1.5} />
                <Radar name="Risk" dataKey="risk" stroke="#ff4d6d" fill="#ff4d6d" fillOpacity={0.1} strokeWidth={1.5} />
                <Tooltip contentStyle={{ background: '#0b1020', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 8, fontSize: 10 }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
