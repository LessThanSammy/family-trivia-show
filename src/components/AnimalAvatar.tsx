import React from 'react';
import type { AnimalType, AvatarConfig } from '../../shared/types.js';

interface AnimalPalette {
  fur: string;
  belly: string;
  earInner: string;
  muzzle: string;
}

const ANIMAL_PALETTES: Record<AnimalType, AnimalPalette> = {
  fox: { fur: '#e06324', belly: '#fff1e0', earInner: '#3b2416', muzzle: '#fff5e9' },
  bear: { fur: '#8b5a34', belly: '#d6b08c', earInner: '#5e3b21', muzzle: '#e5c6a8' },
  cat: { fur: '#f2a83b', belly: '#fff2d6', earInner: '#f48fb1', muzzle: '#fff6e3' },
  dog: { fur: '#b57b4a', belly: '#f4dec5', earInner: '#6b4226', muzzle: '#f7e5d0' },
  bunny: { fur: '#ece6df', belly: '#ffffff', earInner: '#f3a6b8', muzzle: '#ffffff' },
  owl: { fur: '#6d5c4d', belly: '#e9dfd1', earInner: '#473a2f', muzzle: '#f5efe6' },
  penguin: { fur: '#26323d', belly: '#f7fafc', earInner: '#1b242c', muzzle: '#ffffff' },
  panda: { fur: '#f5f5f5', belly: '#ffffff', earInner: '#1f2328', muzzle: '#ffffff' },
  frog: { fur: '#4d9f48', belly: '#c9e8a9', earInner: '#347430', muzzle: '#d9f0be' },
  lion: { fur: '#e5a432', belly: '#fbe5b6', earInner: '#b56c16', muzzle: '#fdf0d2' },
};

interface Props {
  avatar: AvatarConfig;
  size?: number;
}

export const AnimalAvatar: React.FC<Props> = ({ avatar, size = 84 }) => {
  const p = ANIMAL_PALETTES[avatar.animal] ?? ANIMAL_PALETTES.fox;
  const accent = avatar.accentColor || '#c8342b';

  const renderEars = () => {
    switch (avatar.animal) {
      case 'bunny':
        return (
          <>
            <ellipse cx="36" cy="20" rx="7" ry="18" fill={p.fur} stroke="#222" strokeWidth="2" />
            <ellipse cx="36" cy="21" rx="3.5" ry="12" fill={p.earInner} />
            <ellipse cx="64" cy="20" rx="7" ry="18" fill={p.fur} stroke="#222" strokeWidth="2" />
            <ellipse cx="64" cy="21" rx="3.5" ry="12" fill={p.earInner} />
          </>
        );
      case 'fox':
      case 'cat':
        return (
          <>
            <polygon points="24,42 30,18 45,32" fill={p.fur} stroke="#222" strokeWidth="2" strokeLinejoin="round" />
            <polygon points="29,37 32,24 40,32" fill={p.earInner} />
            <polygon points="76,42 70,18 55,32" fill={p.fur} stroke="#222" strokeWidth="2" strokeLinejoin="round" />
            <polygon points="71,37 68,24 60,32" fill={p.earInner} />
          </>
        );
      case 'dog':
        return (
          <>
            <ellipse cx="22" cy="48" rx="8" ry="14" transform="rotate(14 22 48)" fill={p.earInner} stroke="#222" strokeWidth="2" />
            <ellipse cx="78" cy="48" rx="8" ry="14" transform="rotate(-14 78 48)" fill={p.earInner} stroke="#222" strokeWidth="2" />
          </>
        );
      case 'frog':
        return (
          <>
            <circle cx="34" cy="30" r="10" fill={p.fur} stroke="#222" strokeWidth="2" />
            <circle cx="66" cy="30" r="10" fill={p.fur} stroke="#222" strokeWidth="2" />
          </>
        );
      case 'lion':
        return (
          <circle cx="50" cy="46" r="29" fill="#a85517" stroke="#222" strokeWidth="2" strokeDasharray="7 3" />
        );
      case 'owl':
        return (
          <>
            <polygon points="27,32 32,20 40,30" fill={p.earInner} />
            <polygon points="73,32 68,20 60,30" fill={p.earInner} />
          </>
        );
      case 'penguin':
        return null;
      default:
        // Bear, Panda
        return (
          <>
            <circle cx="29" cy="29" r="9" fill={avatar.animal === 'panda' ? '#1f2328' : p.fur} stroke="#222" strokeWidth="2" />
            <circle cx="29" cy="29" r="4.5" fill={p.earInner} />
            <circle cx="71" cy="29" r="9" fill={avatar.animal === 'panda' ? '#1f2328' : p.fur} stroke="#222" strokeWidth="2" />
            <circle cx="71" cy="29" r="4.5" fill={p.earInner} />
          </>
        );
    }
  };

  const renderEyesAndMouth = () => {
    const exp = avatar.expression;
    const isPanda = avatar.animal === 'panda';

    return (
      <>
        {isPanda && (
          <>
            <ellipse cx="40" cy="44" rx="7" ry="6" fill="#1f2328" />
            <ellipse cx="60" cy="44" rx="7" ry="6" fill="#1f2328" />
          </>
        )}

        {/* Eyes */}
        {exp === 'happy' || exp === 'cheering' ? (
          <>
            <circle cx="40" cy="44" r="3.4" fill={isPanda ? '#fff' : '#1b1b1b'} />
            <circle cx="60" cy="44" r="3.4" fill={isPanda ? '#fff' : '#1b1b1b'} />
            <circle cx="41.2" cy="42.8" r="1.2" fill="#fff" />
            <circle cx="61.2" cy="42.8" r="1.2" fill="#fff" />
          </>
        ) : exp === 'shocked' ? (
          <>
            <circle cx="40" cy="44" r="4.8" fill="#fff" stroke="#1b1b1b" strokeWidth="1.8" />
            <circle cx="40" cy="44" r="2" fill="#1b1b1b" />
            <circle cx="60" cy="44" r="4.8" fill="#fff" stroke="#1b1b1b" strokeWidth="1.8" />
            <circle cx="60" cy="44" r="2" fill="#1b1b1b" />
          </>
        ) : exp === 'smug' ? (
          <>
            <path d="M35 44 L45 44" stroke={isPanda ? '#fff' : '#1b1b1b'} strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="40" cy="45.5" r="2.2" fill={isPanda ? '#fff' : '#1b1b1b'} />
            <path d="M55 44 L65 44" stroke={isPanda ? '#fff' : '#1b1b1b'} strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="60" cy="45.5" r="2.2" fill={isPanda ? '#fff' : '#1b1b1b'} />
          </>
        ) : exp === 'thinking' ? (
          <>
            <circle cx="40" cy="43" r="3.2" fill={isPanda ? '#fff' : '#1b1b1b'} />
            <circle cx="60" cy="43" r="3.2" fill={isPanda ? '#fff' : '#1b1b1b'} />
            <path d="M35 37 L44 39" stroke="#1b1b1b" strokeWidth="2" strokeLinecap="round" />
            <path d="M56 38 L65 36" stroke="#1b1b1b" strokeWidth="2" strokeLinecap="round" />
          </>
        ) : (
          // nervous
          <>
            <circle cx="40" cy="44" r="3.4" fill={isPanda ? '#fff' : '#1b1b1b'} />
            <circle cx="60" cy="44" r="3.4" fill={isPanda ? '#fff' : '#1b1b1b'} />
            <path d="M68 35 Q72 40 68 43 Q64 40 68 35 Z" fill="#38bdf8" />
          </>
        )}

        {/* Nose / Beak */}
        {avatar.animal === 'owl' || avatar.animal === 'penguin' ? (
          <polygon points="46,48 54,48 50,55" fill="#f59e0b" stroke="#222" strokeWidth="1.2" />
        ) : (
          <ellipse cx="50" cy="50" rx="4" ry="2.8" fill="#1f1f1f" />
        )}

        {/* Mouth */}
        {exp === 'cheering' ? (
          <path d="M42 54 Q50 64 58 54 Z" fill="#c8342b" stroke="#1f1f1f" strokeWidth="1.6" />
        ) : exp === 'shocked' ? (
          <circle cx="50" cy="57" r="3.5" fill="#1f1f1f" />
        ) : exp === 'thinking' ? (
          <path d="M45 56 Q50 55 55 57" fill="none" stroke="#1f1f1f" strokeWidth="2" strokeLinecap="round" />
        ) : exp === 'nervous' ? (
          <path d="M43 57 Q46 54 50 57 Q54 54 57 57" fill="none" stroke="#1f1f1f" strokeWidth="1.8" strokeLinecap="round" />
        ) : exp === 'smug' ? (
          <path d="M44 55 Q52 59 58 53" fill="none" stroke="#1f1f1f" strokeWidth="2.1" strokeLinecap="round" />
        ) : (
          <path d="M43 54 Q50 60 57 54" fill="none" stroke="#1f1f1f" strokeWidth="2.1" strokeLinecap="round" />
        )}
      </>
    );
  };

  const renderClothing = () => {
    switch (avatar.clothing) {
      case 'hoodie':
        return (
          <>
            <path d="M26 73 Q50 64 74 73 L77 95 L23 95 Z" fill={accent} stroke="#222" strokeWidth="2" />
            <line x1="45" y1="73" x2="45" y2="85" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="55" y1="73" x2="55" y2="85" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
          </>
        );
      case 'sweater':
        return (
          <>
            <path d="M26 73 Q50 65 74 73 L76 95 L24 95 Z" fill={accent} stroke="#222" strokeWidth="2" />
            <path d="M28 82 L72 82 M26 89 L74 89" stroke="#fff" strokeWidth="3" strokeDasharray="6 4" />
          </>
        );
      case 'bowtie':
        return (
          <g transform="translate(50, 72)">
            <polygon points="0,0 -11,-6 -11,6" fill={accent} stroke="#222" strokeWidth="1.5" />
            <polygon points="0,0 11,-6 11,6" fill={accent} stroke="#222" strokeWidth="1.5" />
            <circle cx="0" cy="0" r="3" fill="#fff" stroke="#222" strokeWidth="1.2" />
          </g>
        );
      case 'scarf':
        return (
          <>
            <rect x="31" y="65" width="38" height="9" rx="4.5" fill={accent} stroke="#222" strokeWidth="1.8" />
            <rect x="56" y="72" width="10" height="17" rx="3" fill={accent} stroke="#222" strokeWidth="1.8" />
          </>
        );
      case 'cape':
        return (
          <path d="M32 69 L68 69 L82 95 L18 95 Z" fill={accent} stroke="#222" strokeWidth="2" opacity="0.92" />
        );
      default:
        return null;
    }
  };

  const renderAccessory = () => {
    switch (avatar.accessory) {
      case 'crown':
        return (
          <polygon
            points="35,26 39,12 46,20 50,10 54,20 61,12 65,26"
            fill="#f59e0b"
            stroke="#222"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        );
      case 'santa_hat':
        return (
          <>
            <path d="M30 28 Q50 4 72 22 L66 28 Z" fill="#c8342b" stroke="#222" strokeWidth="2" />
            <rect x="28" y="24" width="42" height="7" rx="3.5" fill="#fff" stroke="#222" strokeWidth="1.6" />
            <circle cx="73" cy="21" r="5" fill="#fff" stroke="#222" strokeWidth="1.6" />
          </>
        );
      case 'party_hat':
        return (
          <>
            <polygon points="36,27 50,4 64,27" fill={accent} stroke="#222" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="50" cy="5" r="4" fill="#f59e0b" stroke="#222" strokeWidth="1.4" />
          </>
        );
      case 'glasses':
        return (
          <>
            <rect x="31" y="38" width="16" height="11" rx="4" fill="rgba(255,255,255,0.28)" stroke="#1f2937" strokeWidth="2.4" />
            <rect x="53" y="38" width="16" height="11" rx="4" fill="rgba(255,255,255,0.28)" stroke="#1f2937" strokeWidth="2.4" />
            <line x1="47" y1="43" x2="53" y2="43" stroke="#1f2937" strokeWidth="2.4" />
          </>
        );
      case 'bow':
        return (
          <g transform="translate(65, 25) rotate(18)">
            <polygon points="0,0 -10,-6 -10,6" fill="#ec4899" stroke="#222" strokeWidth="1.5" />
            <polygon points="0,0 10,-6 10,6" fill="#ec4899" stroke="#222" strokeWidth="1.5" />
            <circle cx="0" cy="0" r="3" fill="#fbcfe8" stroke="#222" strokeWidth="1.2" />
          </g>
        );
      case 'headphones':
        return (
          <>
            <path d="M24 44 A26 26 0 0 1 76 44" fill="none" stroke="#1f2937" strokeWidth="4" strokeLinecap="round" />
            <rect x="19" y="38" width="8" height="15" rx="4" fill={accent} stroke="#222" strokeWidth="1.8" />
            <rect x="73" y="38" width="8" height="15" rx="4" fill={accent} stroke="#222" strokeWidth="1.8" />
          </>
        );
      default:
        return null;
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={`${avatar.animal} avatar`}
      style={{ display: 'block', flexShrink: 0 }}
    >
      {/* Subtle circular backdrop */}
      <circle cx="50" cy="52" r="46" fill="#f3ede2" stroke="rgba(0,0,0,0.08)" strokeWidth="2" />

      {/* Cape goes behind body if selected */}
      {avatar.clothing === 'cape' && renderClothing()}

      {/* Body */}
      <ellipse cx="50" cy="82" rx="24" ry="18" fill={p.fur} stroke="#222" strokeWidth="2" />
      <ellipse cx="50" cy="84" rx="14" ry="12" fill={p.belly} />

      {/* Clothing (non-cape) */}
      {avatar.clothing !== 'cape' && renderClothing()}

      {/* Ears / Mane */}
      {renderEars()}

      {/* Head */}
      <ellipse cx="50" cy="47" rx="23" ry="21" fill={p.fur} stroke="#222" strokeWidth="2" />

      {/* Muzzle / Cheek */}
      <ellipse cx="50" cy="53" rx="12" ry="9" fill={p.muzzle} />

      {/* Eyes & Mouth */}
      {renderEyesAndMouth()}

      {/* Accessories */}
      {renderAccessory()}
    </svg>
  );
};
