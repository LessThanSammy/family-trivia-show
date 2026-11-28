import React from 'react';
import type { ThemeConfig } from '../../shared/types.js';

interface Props {
  theme: ThemeConfig;
  backgroundOverride?: string;
  children: React.ReactNode;
}

const SNOWFLAKES = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 19) % 100}%`,
  duration: `${8 + (i % 6) * 2}s`,
  delay: `${(i % 5) * -1.8}s`,
  size: `${5 + (i % 4) * 2}px`,
}));

export const ThemeStage: React.FC<Props> = ({ theme, backgroundOverride, children }) => {
  const customStyle: React.CSSProperties = {
    ['--bg-primary' as string]: theme.bgPrimary,
    ['--bg-surface' as string]: theme.bgSurface,
    ['--bg-card' as string]: theme.bgCard,
    ['--text-primary' as string]: theme.textPrimary,
    ['--text-muted' as string]: theme.textMuted,
    ['--accent' as string]: theme.accent,
    ['--accent-secondary' as string]: theme.accentSecondary,
    ['--font-display' as string]: theme.fontDisplay,
    background: backgroundOverride || theme.bgPrimary,
  };

  return (
    <div className="app-stage" style={customStyle}>
      <div className="stage-backdrop" />
      {theme.backgroundStyle === 'snow' && (
        <div className="snow-layer" aria-hidden="true">
          {SNOWFLAKES.map((flake, idx) => (
            <span
              key={idx}
              className="snowflake"
              style={{
                left: flake.left,
                width: flake.size,
                height: flake.size,
                animationDuration: flake.duration,
                animationDelay: flake.delay,
              }}
            />
          ))}
        </div>
      )}
      <div className="stage-content">{children}</div>
    </div>
  );
};
