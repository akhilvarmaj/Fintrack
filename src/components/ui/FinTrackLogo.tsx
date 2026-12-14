import React from 'react';

export const FinTrackLogo: React.FC<{
  className?: string;
  tone?: 'dark' | 'light' | 'gold';
}> = ({ className = 'w-8 h-8', tone = 'dark' }) => {
  const barColor =
    tone === 'light'
      ? '#FFFFFF'
      : tone === 'gold'
      ? '#C9A24E'
      : '#0B1F3B';
  const accentColor = tone === 'gold' ? '#0B1F3B' : '#C9A24E';

  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* 3 ascending geometric bars matching FinTrack brand mark */}
      <rect x="4" y="20" width="7" height="11" rx="2.2" fill={barColor} fillOpacity="0.85" />
      <rect x="14.5" y="13" width="7" height="18" rx="2.2" fill={barColor} />
      <rect x="25" y="6" width="7" height="25" rx="2.2" fill={accentColor} />
    </svg>
  );
};
