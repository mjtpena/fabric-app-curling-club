import { Navigate, Route, Routes } from 'react-router-dom';

import { AboutPage } from './pages/AboutPage';
import { DrawPage } from './pages/DrawPage';
import { HomePage } from './pages/HomePage';
import { RinkPage } from './pages/RinkPage';
import { ScoreboardPage } from './pages/ScoreboardPage';
import { StandingsPage } from './pages/StandingsPage';
import { SweepPage } from './pages/SweepPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/draw" element={<DrawPage />} />
      <Route path="/scoreboard" element={<ScoreboardPage />} />
      <Route path="/rink" element={<RinkPage />} />
      <Route path="/sweep" element={<SweepPage />} />
      <Route path="/standings" element={<StandingsPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
