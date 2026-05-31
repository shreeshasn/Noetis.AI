import React, { useState } from 'react';
import { runSimulation } from '../utils/api';

const STATUS_COLORS = {
  drifting: '#ff4d6d',
  at_risk: '#ff8c42',
  learning: '#4f7cff',
  mastered: '#3ddc97',
  unseen: '#4a5568',
};

export default function SimulationPanel({ studentId, conceptResults, onSimulationResult }) {
  const [modifications, setModifications] = useState({});
  const [loading, setLoading] = useState(false);
  const [simResult, setSimResult] = useState(null);
  const [error, setError] = useState(null);

  const riskyConcepts = Object.entries(conceptResults || {})
    .filter(([, r]) => r.status === 'drifting' || r.status === 'at_risk')
    .sort((a, b) => b[1].drift_prob - a[1].drift_prob)
    .slice(0, 8);

  const toggleMod = (conceptId, type) => {
    setModifications(prev => {
      const key = String(conceptId);
      const curr = prev[key] || {};
      if (type === 'correct') {
        return { ...prev, [key]: { ...curr, correct: curr.correct === 1 ? undefined : 1, streak_reset: curr.correct === 1 ? undefined : true } };
      }
      if (type === 'wrong') {
        return { ...prev, [key]: { ...curr, correct: curr.correct === 0 ? undefined : 0 } };
      }
      return prev;
    });
  };

  const runSim = async () => {
    const activeMods = Object.fromEntries(
      Object.entries(modifications).filter(([, v]) => Object.keys(v).length > 0)
    );
    if (Object.keys(activeMods).length === 0) return;

    setLoading(true);
    setError(null);
    try {
      const result = await runSimulation(studentId, activeMods);
      setSimResult(result);
      onSimulationResult && onSimulationResult(result);
    } catch (e) {
      setError('Simulation failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const resetSim = () => {
    setModifications({});
    setSimResult(null);
    onSimulationResult && onSimulationResult(null);
  };

  return (
    <div style={{ padding: 14, height: '100%', overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Header */}
      <div>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 13, color: 'var(--text-primary)', marginBottom: 4 }}>
          What-If Simulator
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5 }}>
          Modify student answers to simulate interventions and preview drift changes.
        </div>
      </div>

      {/* Concept modifications */}
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, marginBottom: 8 }}>
          High-Risk Concepts
        </div>

        {riskyConcepts.length === 0 ? (
          <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', padding: '20px 0' }}>
            No at-risk concepts detected
          </div>
        ) : (
          riskyConcepts.map(([cid, result]) => {
            const cidNum = parseInt(cid);
            const mod = modifications[String(cid)] || {};
            const simConcept = simResult?.concepts?.[cidNum];
            const originalProb = result.drift_prob;
            const simProb = simConcept?.drift_prob;
            const delta = simProb != null ? simProb - originalProb : null;

            return (
              <div key={cid} style={{
                background: 'var(--bg-elevated)',
                border: `1px solid ${Object.keys(mod).length > 0 ? 'var(--border-active)' : 'var(--border)'}`,
                borderRadius: 10,
                padding: '10px 12px',
                marginBottom: 8,
                transition: 'border-color 0.2s',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div>
                    <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {result.concept_name}
                    </span>
                    <span className={`badge badge-${result.status}`} style={{ marginLeft: 8 }}>
                      {result.status}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 12,
                      color: STATUS_COLORS[result.status],
                    }}>
                      {(originalProb * 100).toFixed(0)}%
                    </span>
                    {delta !== null && (
                      <span style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 11,
                        color: delta < 0 ? 'var(--status-mastered)' : 'var(--status-drifting)',
                        fontWeight: 700,
                      }}>
                        {delta < 0 ? '↓' : '↑'}{Math.abs(delta * 100).toFixed(0)}%
                      </span>
                    )}
                  </div>
                </div>

                {/* Risk bar */}
                <div style={{ marginBottom: 8 }}>
                  <div style={{ height: 4, background: 'var(--bg-surface)', borderRadius: 2, overflow: 'hidden', position: 'relative' }}>
                    <div style={{
                      height: '100%',
                      width: `${originalProb * 100}%`,
                      background: STATUS_COLORS[result.status],
                      borderRadius: 2,
                      opacity: simProb != null ? 0.4 : 1,
                      transition: 'width 0.3s',
                    }} />
                    {simProb != null && (
                      <div style={{
                        position: 'absolute',
                        top: 0,
                        height: '100%',
                        width: `${simProb * 100}%`,
                        background: simProb < originalProb ? 'var(--status-mastered)' : 'var(--status-drifting)',
                        borderRadius: 2,
                        transition: 'width 0.3s',
                      }} />
                    )}
                  </div>
                </div>

                {/* Action buttons */}
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    onClick={() => toggleMod(cid, 'correct')}
                    style={{
                      flex: 1,
                      padding: '5px 8px',
                      borderRadius: 7,
                      border: `1px solid ${mod.correct === 1 ? 'rgba(61,220,151,0.6)' : 'var(--border)'}`,
                      background: mod.correct === 1 ? 'rgba(61,220,151,0.15)' : 'var(--bg-surface)',
                      color: mod.correct === 1 ? 'var(--status-mastered)' : 'var(--text-muted)',
                      fontSize: 11,
                      cursor: 'pointer',
                      fontFamily: 'var(--font-body)',
                      transition: 'all 0.15s',
                    }}
                  >
                    ✓ Mark Correct
                  </button>
                  <button
                    onClick={() => toggleMod(cid, 'wrong')}
                    style={{
                      flex: 1,
                      padding: '5px 8px',
                      borderRadius: 7,
                      border: `1px solid ${mod.correct === 0 ? 'rgba(255,77,109,0.6)' : 'var(--border)'}`,
                      background: mod.correct === 0 ? 'rgba(255,77,109,0.15)' : 'var(--bg-surface)',
                      color: mod.correct === 0 ? 'var(--status-drifting)' : 'var(--text-muted)',
                      fontSize: 11,
                      cursor: 'pointer',
                      fontFamily: 'var(--font-body)',
                      transition: 'all 0.15s',
                    }}
                  >
                    ✗ Mark Wrong
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Error */}
      {error && (
        <div style={{ padding: '8px 12px', background: 'rgba(255,77,109,0.1)', border: '1px solid rgba(255,77,109,0.3)', borderRadius: 8, fontSize: 12, color: 'var(--status-drifting)' }}>
          {error}
        </div>
      )}

      {/* Sim result summary */}
      {simResult && (
        <div style={{
          padding: '10px 12px',
          background: 'rgba(0,229,200,0.05)',
          border: '1px solid rgba(0,229,200,0.2)',
          borderRadius: 10,
        }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent-secondary)', marginBottom: 4 }}>
            Simulation Result
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            Drift alerts: {simResult.overall?.drift_alerts ?? '—'} →{' '}
            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
              {simResult.overall?.drift_alerts ?? '—'}
            </span>
          </div>
        </div>
      )}

      {/* Action buttons */}
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          onClick={runSim}
          disabled={loading || Object.keys(modifications).length === 0}
          style={{
            flex: 2,
            padding: '9px',
            borderRadius: 10,
            border: 'none',
            background: Object.keys(modifications).length > 0
              ? 'linear-gradient(135deg, #4f7cff, #00e5c8)'
              : 'var(--bg-elevated)',
            color: Object.keys(modifications).length > 0 ? '#fff' : 'var(--text-muted)',
            fontSize: 12,
            fontWeight: 600,
            cursor: Object.keys(modifications).length > 0 && !loading ? 'pointer' : 'not-allowed',
            fontFamily: 'var(--font-body)',
            transition: 'opacity 0.2s',
            opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? 'Running...' : '▶ Run Simulation'}
        </button>
        <button
          onClick={resetSim}
          style={{
            flex: 1,
            padding: '9px',
            borderRadius: 10,
            border: '1px solid var(--border)',
            background: 'var(--bg-surface)',
            color: 'var(--text-muted)',
            fontSize: 12,
            cursor: 'pointer',
            fontFamily: 'var(--font-body)',
          }}
        >
          Reset
        </button>
      </div>
    </div>
  );
}
