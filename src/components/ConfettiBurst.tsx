import React from 'react';

const COLORS = ['#c8342b', '#f59e0b', '#15803d', '#2563eb', '#ec4899', '#ffffff'];
const PIECES = Array.from({ length: 34 }, (_, i) => ({
  left: `${(i * 17 + 7) % 98}%`,
  delay: `${(i % 8) * 0.08}s`,
  duration: `${1.5 + (i % 5) * 0.25}s`,
  color: COLORS[i % COLORS.length],
  rotate: `${(i * 47) % 360}deg`,
}));

interface Props {
  burstKey: number;
}

export const ConfettiBurst: React.FC<Props> = ({ burstKey }) => {
  if (!burstKey) return null;
  return (
    <div key={burstKey} className="confetti-layer" aria-hidden="true">
      {PIECES.map((p, idx) => (
        <span
          key={idx}
          className="confetti-piece"
          style={{
            left: p.left,
            background: p.color,
            animationDelay: p.delay,
            animationDuration: p.duration,
            transform: `rotate(${p.rotate})`,
          }}
        />
      ))}
    </div>
  );
};
