import React, { useState, useRef, useEffect } from 'react';
import { askTutor } from '../utils/api';

const QUICK_PROMPTS = [
  "Why is drift risk high?",
  "What should I review?",
  "Summarize this student",
  "How to improve?",
];

export default function TutorPanel({ studentId, selectedConcept, conceptResults }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: "Hello! I'm **Noetis**, your AI learning intelligence assistant. Select a concept on the graph or ask me anything about this student's learning trajectory.",
      timestamp: Date.now()
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Auto-explain when concept selected
  useEffect(() => {
    if (selectedConcept !== null && selectedConcept !== undefined && studentId) {
      const cname = conceptResults?.[selectedConcept]?.concept_name || `Concept ${selectedConcept}`;
      sendMessage(`Analyze concept: ${cname}`, selectedConcept);
    }
    // eslint-disable-next-line
  }, [selectedConcept]);

  const sendMessage = async (text, conceptId = null) => {
    if (!text.trim() || loading) return;

    const userMsg = { role: 'user', text, timestamp: Date.now() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await askTutor(studentId, conceptId ?? selectedConcept, text);
      const aiMsg = {
        role: 'assistant',
        text: res.explanation || 'Unable to generate explanation.',
        timestamp: Date.now()
      };
      setMessages(prev => [...prev, aiMsg]);
    } catch (err) {
      const errMsg = {
        role: 'assistant',
        text: '⚠️ Could not connect to the AI tutor service.',
        timestamp: Date.now(),
        error: true
      };
      setMessages(prev => [...prev, errMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      background: 'var(--bg-surface)',
    }}>
      {/* Header */}
      <div style={{
        padding: '12px 16px',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
      }}>
        <div style={{
          width: 32,
          height: 32,
          borderRadius: '50%',
          background: 'linear-gradient(135deg, #4f7cff, #00e5c8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 14,
        }}>
          ✦
        </div>
        <div>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 13, color: 'var(--text-primary)' }}>
            Noetis Tutor
          </div>
          <div style={{ fontSize: 10, color: 'var(--accent-secondary)' }}>
            AI-powered learning intelligence
          </div>
        </div>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflow: 'auto', padding: '12px' }}>
        {messages.map((msg, i) => (
          <div key={i} style={{
            marginBottom: 12,
            display: 'flex',
            flexDirection: 'column',
            alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start',
            animation: 'fadeIn 0.3s ease',
          }}>
            <div style={{
              maxWidth: '90%',
              padding: '10px 13px',
              borderRadius: msg.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
              background: msg.role === 'user'
                ? 'linear-gradient(135deg, rgba(79,124,255,0.3), rgba(79,124,255,0.15))'
                : msg.error ? 'rgba(255,77,109,0.1)' : 'var(--bg-elevated)',
              border: `1px solid ${msg.role === 'user' ? 'rgba(79,124,255,0.3)' : 'var(--border)'}`,
              fontSize: 12.5,
              lineHeight: 1.6,
              color: 'var(--text-primary)',
              whiteSpace: 'pre-wrap',
            }}>
              {renderText(msg.text)}
            </div>
            <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 3 }}>
              {new Date(msg.timestamp).toLocaleTimeString()}
            </div>
          </div>
        ))}

        {loading && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 12 }}>
            <div style={{ display: 'flex', gap: 3 }}>
              {[0, 1, 2].map(i => (
                <div key={i} style={{
                  width: 6, height: 6, borderRadius: '50%',
                  background: 'var(--accent-primary)',
                  animation: `pulse-dot 1.4s ease ${i * 0.2}s infinite`,
                  animationName: 'pulseDot',
                }} />
              ))}
            </div>
            Noetis is thinking...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick prompts */}
      <div style={{
        padding: '8px 12px 0',
        display: 'flex',
        gap: 6,
        flexWrap: 'wrap',
      }}>
        {QUICK_PROMPTS.map(prompt => (
          <button key={prompt}
            onClick={() => sendMessage(prompt)}
            disabled={loading}
            style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border)',
              borderRadius: 100,
              padding: '4px 10px',
              fontSize: 10.5,
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              transition: 'all 0.2s',
              fontFamily: 'var(--font-body)',
            }}
            onMouseEnter={e => {
              e.target.style.borderColor = 'var(--border-active)';
              e.target.style.color = 'var(--accent-primary)';
            }}
            onMouseLeave={e => {
              e.target.style.borderColor = 'var(--border)';
              e.target.style.color = 'var(--text-secondary)';
            }}
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Input */}
      <div style={{ padding: '10px 12px', display: 'flex', gap: 8 }}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
          placeholder="Ask about this student..."
          disabled={loading}
          style={{
            flex: 1,
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            padding: '8px 12px',
            color: 'var(--text-primary)',
            fontSize: 12.5,
            outline: 'none',
            fontFamily: 'var(--font-body)',
            transition: 'border-color 0.2s',
          }}
          onFocus={e => e.target.style.borderColor = 'var(--border-active)'}
          onBlur={e => e.target.style.borderColor = 'var(--border)'}
        />
        <button
          onClick={() => sendMessage(input)}
          disabled={loading || !input.trim()}
          style={{
            background: 'linear-gradient(135deg, #4f7cff, #00e5c8)',
            border: 'none',
            borderRadius: 10,
            padding: '8px 14px',
            color: '#fff',
            cursor: loading || !input.trim() ? 'not-allowed' : 'pointer',
            fontSize: 14,
            opacity: loading || !input.trim() ? 0.5 : 1,
            transition: 'opacity 0.2s',
          }}
        >
          ↑
        </button>
      </div>

      <style>{`
        @keyframes pulseDot {
          0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
          40% { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </div>
  );
}

function renderText(text) {
  // Simple bold rendering
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    return <span key={i}>{part}</span>;
  });
}
