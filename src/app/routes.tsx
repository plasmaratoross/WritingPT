import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { QuestionsPage } from '../features/questions/QuestionsPage';
import { WritePage } from '../features/writing/WritePage';
import { AppLayout } from './AppLayout';
import { HomePage } from './HomePage';
import { LoadingScreen } from './LoadingScreen';
import { NotFoundPage } from './NotFoundPage';
import {
  HistoryPage,
  ProgressPage,
  ScorePage,
  SettingsPage,
} from './lazyPages';

/** Every screen from the project outline, nested under the shared layout. */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'questions', element: <QuestionsPage /> },
      { path: 'write/:attemptId', element: <WritePage /> },
      {
        path: 'score/:attemptId',
        element: (
          <Suspense fallback={<LoadingScreen eyebrow="Self-scoring" title="Loading attempt…" />}>
            <ScorePage />
          </Suspense>
        ),
      },
      {
        path: 'history',
        element: (
          <Suspense
            fallback={
              <LoadingScreen eyebrow="History" title="History" text="Loading attempts…" />
            }
          >
            <HistoryPage />
          </Suspense>
        ),
      },
      {
        path: 'progress',
        element: (
          <Suspense
            fallback={
              <LoadingScreen eyebrow="Progress" title="Progress" text="Loading progress…" />
            }
          >
            <ProgressPage />
          </Suspense>
        ),
      },
      {
        path: 'settings',
        element: (
          <Suspense
            fallback={
              <LoadingScreen eyebrow="Settings" title="Settings" text="Loading settings…" />
            }
          >
            <SettingsPage />
          </Suspense>
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
