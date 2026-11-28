import React from 'react';
import {
  ACCESSORIES,
  CLOTHING_OPTIONS,
  getAnimalsForTheme,
  getSeasonalHatInfo,
  type AvatarConfig,
} from '../../shared/types.js';
import { AnimalAvatar } from './AnimalAvatar.js';

interface Props {
  value: AvatarConfig;
  onChange: (next: AvatarConfig) => void;
  themeId: string;
  availableColors: string[];
  takenAnimals: Record<string, string>;
  takenColors: Record<string, string>;
}

export const AvatarBuilder: React.FC<Props> = ({
  value,
  onChange,
  themeId,
  availableColors,
  takenAnimals,
  takenColors,
}) => {
  const animals = getAnimalsForTheme(themeId);
  const seasonalHat = getSeasonalHatInfo(themeId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Live Preview + Unique Theme Colors */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          background: '#f7f1e7',
          padding: 14,
          borderRadius: 16,
        }}
      >
        <AnimalAvatar avatar={value} size={92} themeId={themeId} />
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 800, fontSize: '1.05rem', textTransform: 'capitalize' }}>
            Team {value.animal}
          </div>
          <div style={{ fontSize: '0.84rem', color: '#56645c', marginTop: 2 }}>
            Pick a unique animal &amp; unique theme color!
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            {availableColors.map((color) => {
              const takenBy = takenColors[color.toLowerCase()];
              const selected = value.accentColor.toLowerCase() === color.toLowerCase();
              return (
                <button
                  key={color}
                  type="button"
                  disabled={Boolean(takenBy)}
                  title={takenBy ? `Color taken by ${takenBy}` : `Pick ${color}`}
                  aria-label={`Color ${color}${takenBy ? ' (taken)' : ''}`}
                  onClick={() => onChange({ ...value, accentColor: color })}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: color,
                    border: selected ? '3px solid #111' : '2px solid #fff',
                    cursor: takenBy ? 'not-allowed' : 'pointer',
                    opacity: takenBy ? 0.28 : 1,
                    boxShadow: '0 2px 5px rgba(0,0,0,0.22)',
                    position: 'relative',
                  }}
                >
                  {takenBy && (
                    <span
                      style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#111',
                        fontWeight: 900,
                        fontSize: '0.78rem',
                      }}
                    >
                      ✕
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Animal Selector (Seasonal + Uniqueness Lock) */}
      <div>
        <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: 8 }}>
          1. Choose Animal (1 per team)
        </div>
        <div className="avatar-option-grid">
          {animals.map((a) => {
            const takenBy = takenAnimals[a.id];
            const isSelected = value.animal === a.id;
            return (
              <button
                key={a.id}
                type="button"
                disabled={Boolean(takenBy)}
                className={`avatar-choice ${isSelected ? 'selected' : ''}`}
                onClick={() => onChange({ ...value, animal: a.id })}
              >
                <AnimalAvatar
                  avatar={{
                    animal: a.id,
                    accessory: 'none',
                    clothing: 'none',
                    expression: 'happy',
                    accentColor: value.accentColor,
                  }}
                  size={44}
                  themeId={themeId}
                />
                <span>{a.label}</span>
                {a.themeOnly && !takenBy && (
                  <span style={{ fontSize: '0.64rem', color: '#b45309' }}>Seasonal</span>
                )}
                {takenBy && (
                  <span style={{ fontSize: '0.68rem', color: '#b91c1c' }}>Taken</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Accessories */}
      <div>
        <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: 8 }}>
          2. Accessory
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {ACCESSORIES.map((acc) => (
            <button
              key={acc.id}
              type="button"
              className={`btn btn-sm ${value.accessory === acc.id ? 'btn-primary' : 'btn-light'}`}
              onClick={() => onChange({ ...value, accessory: acc.id })}
            >
              {acc.id === 'seasonal_hat' ? seasonalHat.label : acc.label}
            </button>
          ))}
        </div>
      </div>

      {/* Clothing */}
      <div>
        <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: 8 }}>
          3. Clothing
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {CLOTHING_OPTIONS.map((cloth) => (
            <button
              key={cloth.id}
              type="button"
              className={`btn btn-sm ${value.clothing === cloth.id ? 'btn-primary' : 'btn-light'}`}
              onClick={() => onChange({ ...value, clothing: cloth.id })}
            >
              {cloth.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
