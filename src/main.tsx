import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './index.css';
import { App } from './App';
import { hydrate } from './store/data';
import { applyTheme, usePrefs } from './store/prefs';
import { requestPersistence } from './lib/db';
import { initMotionClass } from './lib/motion';

const p = usePrefs.getState();
applyTheme(p, { animate: false });
initMotionClass();
void hydrate();
void requestPersistence();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
