import React, { useMemo, useState } from 'react';

const STATUS_COLORS = {
  drifting: '#ff4d6d',
  at_risk: '#ff8c42',
  learning: '#4f7cff',
  mastered: '#3ddc97',
  unseen: '#2d3748',
};

export default function TimelineHeatmap({ timeline, conceptResults, onSelectConcept, selectedConcept }) {
  const [hoveredCell, setHoveredCell] = useState(null);

  const { matrix, concepts, timeSteps } = useMemo(() => {
    if (!timeline || timeline.length === 0) {
      return { matrix: {}, concepts: [], timeSteps: 0 };
    }

    // Get unique concepts that appear in timeline
    const seenConcepts = [...new Set(timeline.map(t => t.concept_id))].slice(0, 20);
    const maxTime = Math.max(...timeline.map(t => t.time_idx || 0));
    const steps = Math.min(maxTime + 1, 40);

    const matrix = {};
    seenConcepts.forEach(cid => {
      matrix[cid] = new Array(steps).fill(null);
    });

    timeline.forEach(entry => {
      const cid = entry.concept_id;
      const tidx = Math.min(entry.time_idx || 0, steps - 1);
      if (matrix[cid] !== undefined) {
        const cell = matrix[cid][tidx];
        if (cell === null) {
          matrix[cid][tidx] = { correct: entry.correct, drift: entry.drift, count: 1 };
        } else {
          matrix[cid][tidx] = {
            correct: (cell.correct * cell.count + entry.correct) / (cell.count + 1),
            drift: Math.max(cell.drift, entry.drift),
            count: cell.count + 1
          };
        }
      }
    });

    return { matrix, concepts: seenConcepts, timeSteps: steps };
  }, [timeline]);

  const getCellColor = (cell, conceptId) => {
    if (!cell) return 'transparent';
    if (cell.drift) return 'rgba(255, 77, 109, 0.8)';
    const g = Math.round(cell.correct * 200);
    const r = Math.round((1 - cell.correct) * 200);
    return `rgba(${r}, ${g}, 100, 0.7)`;
  };

  if (!timeline || timeline.length === 0) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', fontSize: 13 }}>
        No timeline data available
      </div>
    );
  }

  const cellW = Math.max(6, Math.min(16, (window.innerWidth * 0.45) / (timeSteps + 8)));
  const cellH = 20;

  return (
    <div style={{ width: '100%', height: '100%', overflow: 'auto', padding: '8px 4px' }}>
      {/* Legend */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 10, padding: '0 4px', flexWrap: 'wrap' }}>
        {[
          { color: '#3ddc97', label: 'Correct' },
          { color: '#ff4d6d', label: 'Drift Event' },
          { color: '#ff8c42', label: 'Wrong' },
        ].map(item => (
          <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-secondary)' }}>
            <div style={{ width: 12, height: 12, borderRadius: 2, background: item.color }} />
            {item.label}
          </div>
        ))}
      </div>

      {/* Time axis */}
      <div style={{ display: 'flex', marginLeft: 100, marginBottom: 4 }}>
        {Array.from({ length: Math.ceil(timeSteps / 5) }).map((_, i) => (
          <div key={i} style={{
            width: cellW * 5,
            fontSize: 9,
            color: 'var(--text-muted)',
            fontFamily: 'var(--font-mono)',
          }}>
            {i * 5}
          </div>
        ))}
      </div>

      {/* Heatmap grid */}
      {concepts.map(conceptId => {
        const conceptName = conceptResults?.[conceptId]?.concept_name || `Concept ${conceptId}`;
        const status = conceptResults?.[conceptId]?.status || 'unseen';
        const driftProb = conceptResults?.[conceptId]?.drift_prob || 0;
        const row = matrix[conceptId] || [];

        return (
          <div
            key={conceptId}
            style={{
              display: 'flex',
              alignItems: 'center',
              marginBottom: 3,
              cursor: 'pointer',
              background: selectedConcept === conceptId ? 'rgba(79, 124, 255, 0.05)' : 'transparent',
              borderRadius: 4,
              padding: '1px 2px',
            }}
            onClick={() => onSelectConcept(conceptId)}
          >
            {/* Concept label */}
            <div style={{
              width: 100,
              minWidth: 100,
              fontSize: 11,
              color: selectedConcept === conceptId ? 'var(--accent-primary)' : 'var(--text-secondary)',
              fontFamily: 'var(--font-body)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              paddingRight: 8,
              borderRight: `2px solid ${STATUS_COLORS[status]}30`,
            }}>
              {conceptName.length > 12 ? conceptName.slice(0, 11) + '…' : conceptName}
            </div>

            {/* Cells */}
            <div style={{ display: 'flex', gap: 1 }}>
              {row.map((cell, t) => (
                <div
                  key={t}
                  title={cell ? `t=${t}: ${(cell.correct * 100).toFixed(0)}% correct${cell.drift ? ' ⚠️ DRIFT' : ''}` : `t=${t}: no data`}
                  onMouseEnter={() => setHoveredCell({ conceptId, t, cell })}
                  onMouseLeave={() => setHoveredCell(null)}
                  style={{
                    width: cellW,
                    height: cellH,
                    borderRadius: 2,
                    background: getCellColor(cell, conceptId),
                    border: cell?.drift ? '1px solid rgba(255, 77, 109, 0.6)' : '1px solid transparent',
                    transition: 'transform 0.1s',
                    transform: hoveredCell?.conceptId === conceptId && hoveredCell?.t === t
                      ? 'scaleY(1.3)' : 'scaleY(1)',
                  }}
                />
              ))}
            </div>

            {/* Drift prob indicator */}
            <div style={{
              marginLeft: 8,
              width: 28,
              fontSize: 9,
              color: driftProb > 0.5 ? 'var(--status-drifting)' : 'var(--text-muted)',
              fontFamily: 'var(--font-mono)',
              textAlign: 'right',
            }}>
              {driftProb > 0 ? `${Math.round(driftProb * 100)}%` : ''}
            </div>
          </div>
        );
      })}
    </div>
  );
}
