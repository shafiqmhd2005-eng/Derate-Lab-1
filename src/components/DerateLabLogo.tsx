import React from 'react';

interface DerateLabLogoProps {
  compact?: boolean;
}

export const DerateLabLogo: React.FC<DerateLabLogoProps> = ({ compact = false }) => {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
      <svg
        width={compact ? 32 : 40}
        height={compact ? 32 : 40}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="40" height="40" rx="10" fill="#0F766E" />
        <path
          d="M8 14H19L26 26H32"
          stroke="#CCFBF1"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="19" cy="14" r="2.6" fill="#5EEAD4" />
        <circle cx="26" cy="26" r="2.6" fill="#5EEAD4" />
        <path
          d="M8 28H32"
          stroke="rgba(255,255,255,0.3)"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
      </svg>
      <div>
        <div
          style={{
            fontWeight: 700,
            fontSize: compact ? '1.05rem' : '1.35rem',
            letterSpacing: '-0.02em',
            color: '#0F172A',
            lineHeight: 1.1,
          }}
        >
          Derate<span style={{ color: '#0D9488' }}>Lab</span>
        </div>
        {!compact && (
          <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '2px' }}>
            Electronic Component Derating Analysis
          </div>
        )}
      </div>
    </div>
  );
};
