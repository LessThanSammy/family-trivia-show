import React from 'react';
import type { ThemeConfig } from '../../shared/types.js';

interface Props {
  theme: ThemeConfig;
  backgroundOverride?: string;
  mode?: 'default' | 'tv';
  cleanBackdrop?: boolean;
  children: React.ReactNode;
}

const PARTICLES = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 19 + 4) % 96}%`,
  duration: `${8 + (i % 6) * 2}s`,
  delay: `${(i % 5) * -1.8}s`,
  size: `${6 + (i % 4) * 2}px`,
  leaf: ['🍂', '🍁', '🍃'][i % 3],
  color: ['#e85d4a', '#f2b705', '#10b981', '#0284c7', '#db2777'][i % 5],
}));

function formatBg(val?: string, mode: 'default' | 'tv' = 'default'): string | undefined {
  if (!val) return undefined;
  if (val.startsWith('http') || val.startsWith('data:image')) {
    if (mode === 'tv') {
      return `url("${val}") center/cover no-repeat`;
    }
    return `linear-gradient(rgba(10, 18, 15, 0.56), rgba(10, 18, 15, 0.64)), url("${val}") center/cover no-repeat`;
  }
  return val;
}

export const ThemeStage: React.FC<Props> = ({
  theme,
  backgroundOverride,
  mode = 'default',
  cleanBackdrop = false,
  children,
}) => {
  const resolvedBg =
    formatBg(backgroundOverride, mode) ??
    formatBg(theme.backgroundImageUrl, mode) ??
    theme.bgPrimary;

  const customStyle: React.CSSProperties = {
    ['--bg-primary' as string]: theme.bgPrimary,
    ['--bg-surface' as string]: theme.bgSurface,
    ['--bg-card' as string]: theme.bgCard,
    ['--text-primary' as string]: theme.textPrimary,
    ['--text-muted' as string]: theme.textMuted,
    ['--accent' as string]: theme.accent,
    ['--accent-secondary' as string]: theme.accentSecondary,
    ['--font-display' as string]: theme.fontDisplay,
    background: resolvedBg,
  };

  return (
    <div className={`app-stage ${mode === 'tv' ? 'app-stage-tv' : ''}`} style={customStyle}>
      {mode === 'tv' ? (
        <div className={`tv-vignette-layer ${cleanBackdrop ? 'clean' : ''}`} aria-hidden="true" />
      ) : (
        <div className="stage-backdrop" />
      )}
      {theme.backgroundStyle === 'snow' && (
        <div className="snow-layer" aria-hidden="true">
          {PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className="snowflake"
              style={{
                left: p.left,
                width: p.size,
                height: p.size,
                animationDuration: p.duration,
                animationDelay: p.delay,
              }}
            />
          ))}
        </div>
      )}
      {theme.backgroundStyle === 'leaves' && (
        <div className="snow-layer" aria-hidden="true">
          {PARTICLES.slice(0, 12).map((p, idx) => (
            <span
              key={idx}
              className="snowflake"
              style={{
                left: p.left,
                width: 'auto',
                height: 'auto',
                background: 'transparent',
                fontSize: '1.15rem',
                animationDuration: p.duration,
                animationDelay: p.delay,
              }}
            >
              {p.leaf}
            </span>
          ))}
        </div>
      )}
      {theme.backgroundStyle === 'confetti' && (
        <div className="snow-layer" aria-hidden="true">
          {PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className="snowflake"
              style={{
                left: p.left,
                width: '8px',
                height: '12px',
                borderRadius: '2px',
                background: p.color,
                animationDuration: p.duration,
                animationDelay: p.delay,
              }}
            />
          ))}
        </div>
      )}
      <div className="stage-content">{children}</div>
    </div>
  );
};
