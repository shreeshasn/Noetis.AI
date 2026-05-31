import React from 'react';
export default function NoetisLogo({ size = 36, showText = true }) {
  return (
    <div style={{ display:'flex', alignItems:'center', gap:10 }}>
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="lg1" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--accent-primary)"/>
            <stop offset="100%" stopColor="var(--accent-secondary)"/>
          </linearGradient>
        </defs>
        <circle cx="20" cy="20" r="18" stroke="url(#lg1)" strokeWidth="1.5" fill="none" opacity=".4"/>
        <circle cx="9"  cy="20" r="2.5" fill="url(#lg1)"/>
        <circle cx="20" cy="8"  r="2.5" fill="url(#lg1)"/>
        <circle cx="31" cy="20" r="2.5" fill="url(#lg1)"/>
        <circle cx="20" cy="32" r="2.5" fill="url(#lg1)"/>
        <circle cx="20" cy="20" r="3.5" fill="url(#lg1)"/>
        <line x1="9" y1="20" x2="20" y2="8"  stroke="url(#lg1)" strokeWidth="1" opacity=".6"/>
        <line x1="9" y1="20" x2="20" y2="20" stroke="url(#lg1)" strokeWidth="1" opacity=".6"/>
        <line x1="9" y1="20" x2="20" y2="32" stroke="url(#lg1)" strokeWidth="1" opacity=".4"/>
        <line x1="20" y1="8"  x2="31" y2="20" stroke="url(#lg1)" strokeWidth="1" opacity=".6"/>
        <line x1="20" y1="8"  x2="20" y2="20" stroke="url(#lg1)" strokeWidth="1" opacity=".6"/>
        <line x1="31" y1="20" x2="20" y2="20" stroke="url(#lg1)" strokeWidth="1" opacity=".6"/>
        <line x1="31" y1="20" x2="20" y2="32" stroke="url(#lg1)" strokeWidth="1" opacity=".6"/>
        <line x1="20" y1="20" x2="20" y2="32" stroke="url(#lg1)" strokeWidth="1" opacity=".6"/>
        <path d="M7 22 Q12 14 20 20 Q28 26 33 18" stroke="var(--accent-secondary)"
              strokeWidth="1.5" fill="none" strokeDasharray="2 2" opacity=".8"/>
      </svg>
      {showText && (
        <div style={{ display:'flex', flexDirection:'column', lineHeight:1 }}>
          <span style={{
            fontFamily:'Source Serif 4, Georgia, serif', fontWeight:700,
            fontSize: size*0.5, color:'var(--text-primary)', letterSpacing:'-.02em'
          }}>Noetis</span>
          <span style={{
            fontFamily:'JetBrains Mono, monospace', fontWeight:400,
            fontSize: size*0.24, color:'var(--accent-primary)', letterSpacing:'.1em', marginTop:1
          }}>.AI</span>
        </div>
      )}
    </div>
  );
}
