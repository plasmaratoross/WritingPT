import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { ErrorBoundary } from './app/ErrorBoundary';
import { ThemeProvider } from './app/ThemeProvider';
import { router } from './app/router';
import { openDatabase } from './data/db';
import './app/styles.css';

void openDatabase().catch((error: unknown) => {
  console.error('Could not open the Writing Lab database.', error);
});

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root was not found in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <ThemeProvider>
      <ErrorBoundary>
        <RouterProvider router={router} />
      </ErrorBoundary>
    </ThemeProvider>
  </StrictMode>,
);
