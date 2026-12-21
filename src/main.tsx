import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/shojumaru/400.css';
import '@fontsource/barlow-condensed/500-italic.css';
import '@fontsource/barlow-condensed/700-italic.css';
import '@fontsource/barlow-condensed/900-italic.css';
import './styles.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
