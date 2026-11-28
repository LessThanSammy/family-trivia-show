import React from 'react';
import {
  ACCESSORIES,
  ANIMALS,
  CLOTHING_OPTIONS,
  type AvatarConfig,
} from '../../shared/types.js';
import { AnimalAvatar } from './AnimalAvatar.js';

const ACCENT_COLORS = ['#c8342b', '#1d6396', '#d97706', '#15803d', '#db2777', '#0f766e'];

interface Props {
  value: AvatarConfig;
  onChange: (next: AvatarConfig) => void;
  takenAnimals: Record<string, string>; // animal -> teamName
}

export const AvatarBuilder: React.FC<Props> = ({ value, onChange, takenAnimals }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Live Preview */}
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
        <AnimalAvatar avatar={value} size={92} />
        <div>
          <div style={{ fontWeight: 800, fontSize: '1.05rem', textTransform: 'capitalize' }}>
            Team {value.animal}
          </div>
          <div style={{ fontSize: '0.86rem', color: '#56645c', marginTop: 2 }}>
            Pick a unique animal mascot, then dress it up!
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            {ACCENT_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Color ${color}`}
                onClick={() => onChange({ ...value, accentColor: color })}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  background: color,
                  border: value.accentColor === color ? '3px solid #111' : '2px solid #fff',
                  cursor: 'pointer',
                  boxShadow: '0 2px 5px rgba(0,0,0,0.2)',
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Animal Selector (with Uniqueness Lock) */}
      <div>
        <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: 8 }}>
          1. Choose Animal (1 per team)
        </div>
        <div className="avatar-option-grid">
          {ANIMALS.map((a) => {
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
                />
                <span>{a.label}</span>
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
              {acc.label}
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
