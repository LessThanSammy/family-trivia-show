import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { HomePage } from './pages/HomePage.js';
import { HostPage } from './pages/HostPage.js';
import { TvPage } from './pages/TvPage.js';
import { PlayerPage } from './pages/PlayerPage.js';
import { SimulatorPage } from './pages/SimulatorPage.js';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/sim" element={<SimulatorPage />} />
        <Route path="/host" element={<HostPage />} />
        <Route path="/host/:roomCode" element={<HostPage />} />
        <Route path="/tv/:roomCode" element={<TvPage />} />
        <Route path="/play" element={<PlayerPage />} />
        <Route path="/play/:roomCode" element={<PlayerPage />} />
      </Routes>
    </BrowserRouter>
  );
};
