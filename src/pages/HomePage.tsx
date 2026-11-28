import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MonitorPlay, Smartphone, Sparkles, Tv, Users } from 'lucide-react';
import { ThemeStage } from '../components/ThemeStage.js';
import { DEFAULT_THEME_ID, STARTER_THEMES } from '../../shared/themes.js';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [joinCode, setJoinCode] = useState('');
  const theme = STARTER_THEMES[DEFAULT_THEME_ID];

  const handleGoPlay = (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    navigate(code ? `/play/${code}` : '/play');
  };

  return (
    <ThemeStage theme={theme}>
      <main className="home-wrap">
        <header className="home-hero">
          <div style={{ fontSize: '3.2rem', lineHeight: 1 }}>{theme.logoEmoji}</div>
          <h1>Family Trivia Show</h1>
          <p>
            Multi-device game night built for Stella &amp; family — cast the big screen to the TV,
            run the show from your Host screen, and let teams buzz in from their phones with custom
            animal avatars.
          </p>
        </header>

        <section className="launcher-grid">
          <article className="card launcher-card">
            <div>
              <div className="launcher-icon">
                <MonitorPlay size={26} />
              </div>
              <h2 style={{ margin: '12px 0 6px', fontSize: '1.3rem' }}>Local Simulator</h2>
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.94rem', lineHeight: 1.5 }}>
                Test the TV, Host Controller, and 2 Team Phones side-by-side in one browser window
                on your MacBook.
              </p>
            </div>
            <Link to="/sim" className="btn btn-primary" id="btn-launch-sim">
              Open Simulator
            </Link>
          </article>

          <article className="card launcher-card">
            <div>
              <div className="launcher-icon">
                <Sparkles size={26} />
              </div>
              <h2 style={{ margin: '12px 0 6px', fontSize: '1.3rem' }}>Host Controller</h2>
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.94rem', lineHeight: 1.5 }}>
                Start a new trivia room, pick your holiday theme, control timers, and see private
                host notes &amp; answers.
              </p>
            </div>
            <Link to="/host" className="btn btn-secondary" id="btn-launch-host">
              Host a Game
            </Link>
          </article>

          <article className="card launcher-card">
            <div>
              <div className="launcher-icon">
                <Smartphone size={26} />
              </div>
              <h2 style={{ margin: '12px 0 6px', fontSize: '1.3rem' }}>Join on Phone</h2>
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.94rem', lineHeight: 1.5 }}>
                Enter the 4-letter Room Code to customize your team’s animal avatar and buzz in.
              </p>
            </div>
            <form onSubmit={handleGoPlay} style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                placeholder="CODE"
                maxLength={4}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                style={{ textTransform: 'uppercase', letterSpacing: '0.14em', textAlign: 'center' }}
              />
              <button type="submit" className="btn btn-primary" id="btn-join-phone">
                Join
              </button>
            </form>
          </article>

          <article className="card launcher-card">
            <div>
              <div className="launcher-icon">
                <Tv size={26} />
              </div>
              <h2 style={{ margin: '12px 0 6px', fontSize: '1.3rem' }}>TV Display</h2>
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.94rem', lineHeight: 1.5 }}>
                Cast this zero-spoiler big screen to the living room TV for questions, live answer
                speeds, and scoreboards.
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              <Users size={16} />
              <span>Open from the Host screen once your room is live</span>
            </div>
          </article>
        </section>
      </main>
    </ThemeStage>
  );
};
