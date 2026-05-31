import React, { useState, useRef } from 'react';
import { uploadData } from '../utils/api';

const RISK_COLORS = { high: '#ff4d6d', medium: '#ff8c42', low: '#3ddc97' };

export default function StudentSelector({ students, selectedId, onSelect, onUpload }) {
  const [search, setSearch] = useState('');
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const fileRef = useRef(null);

  const filtered = (students || []).filter(s =>
    String(s.student_id).includes(search) ||
    s.risk_level?.includes(search.toLowerCase())
  );

  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadLoading(true);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await uploadData(formData);
      onUpload && onUpload(res.student_id);
    } catch (err) {
      setUploadError('Upload failed. Check CSV format.');
    } finally {
      setUploadLoading(false);
      e.target.value = '';
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Search */}
      <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ position: 'relative' }}>
          <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontSize: 12, color: 'var(--text-muted)' }}>⌕</span>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search students..."
            style={{
              width: '100%',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              padding: '7px 10px 7px 28px',
              color: 'var(--text-primary)',
              fontSize: 12,
              outline: 'none',
              fontFamily: 'var(--font-body)',
              boxSizing: 'border-box',
            }}
          />
        </div>
      </div>

      {/* Upload */}
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)' }}>
        <input ref={fileRef} type="file" accept=".csv" onChange={handleFile} style={{ display: 'none' }} />
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploadLoading}
          style={{
            width: '100%',
            padding: '7px',
            background: 'var(--bg-elevated)',
            border: '1px dashed var(--border)',
            borderRadius: 8,
            color: 'var(--text-secondary)',
            fontSize: 11.5,
            cursor: 'pointer',
            fontFamily: 'var(--font-body)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <span style={{ fontSize: 14 }}>↑</span>
          {uploadLoading ? 'Uploading...' : 'Upload CSV'}
        </button>
        {uploadError && <div style={{ fontSize: 10.5, color: 'var(--status-drifting)', marginTop: 4 }}>{uploadError}</div>}
        <div style={{ fontSize: 9.5, color: 'var(--text-muted)', marginTop: 4, textAlign: 'center' }}>
          Required: timestamp, concept_id, correct
        </div>
      </div>

      {/* Student list */}
      <div style={{ flex: 1, overflow: 'auto', padding: '8px 8px' }}>
        <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, padding: '4px 6px 8px' }}>
          {filtered.length} Students
        </div>

        {filtered.map(student => (
          <div
            key={student.student_id}
            onClick={() => onSelect(student.student_id)}
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              cursor: 'pointer',
              background: selectedId === student.student_id ? 'rgba(79,124,255,0.12)' : 'transparent',
              border: `1px solid ${selectedId === student.student_id ? 'rgba(79,124,255,0.3)' : 'transparent'}`,
              marginBottom: 4,
              transition: 'all 0.15s',
            }}
            onMouseEnter={e => {
              if (selectedId !== student.student_id)
                e.currentTarget.style.background = 'var(--bg-elevated)';
            }}
            onMouseLeave={e => {
              if (selectedId !== student.student_id)
                e.currentTarget.style.background = 'transparent';
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: 12, color: 'var(--text-primary)' }}>
                S-{String(student.student_id).padStart(4, '0')}
              </div>
              <div style={{
                width: 8, height: 8, borderRadius: '50%',
                background: RISK_COLORS[student.risk_level] || '#4a5568',
                boxShadow: `0 0 6px ${RISK_COLORS[student.risk_level] || 'transparent'}`,
              }} />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                <span style={{ color: 'var(--text-secondary)' }}>{(student.overall_accuracy * 100).toFixed(0)}%</span> acc
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                <span style={{ color: student.drift_events > 0 ? 'var(--status-drifting)' : 'var(--text-secondary)' }}>
                  {student.drift_events}
                </span> drifts
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                {student.concepts_seen} topics
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
