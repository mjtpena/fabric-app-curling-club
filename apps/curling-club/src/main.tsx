import { ClipboardCheck, Compass, Info, Layers, SlidersHorizontal, Trophy, Users } from 'lucide-react';
import { mountApp } from '@x10/shared/runtime';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const icons: Record<string, React.ReactNode> = {
  '/': <Compass className="h-4 w-4" />,
  '/draw': <Layers className="h-4 w-4" />,
  '/scoreboard': <ClipboardCheck className="h-4 w-4" />,
  '/rink': <Users className="h-4 w-4" />,
  '/sweep': <SlidersHorizontal className="h-4 w-4" />,
  '/standings': <Trophy className="h-4 w-4" />,
  '/about': <Info className="h-4 w-4" />,
};

mountApp(
  {
    ...config,
    nav: config.nav.map((item) => ({ ...item, icon: icons[item.to] })),
  },
  <App />,
);
