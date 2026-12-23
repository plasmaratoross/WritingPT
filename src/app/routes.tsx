import type { RouteObject } from 'react-router-dom';
import { HistoryPage } from '../features/history/HistoryPage';
import { ProgressPage } from '../features/progress/ProgressPage';
import { QuestionsPage } from '../features/questions/QuestionsPage';
import { ScorePage } from '../features/scoring/ScorePage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { WritePage } from '../features/writing/WritePage';
import { AppLayout } from './AppLayout';
import { HomePage } from './HomePage';
import { NotFoundPage } from './NotFoundPage';

/** Every screen from the project outline, nested under the shared layout. */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'questions', element: <QuestionsPage /> },
      { path: 'write/:attemptId', element: <WritePage /> },
      { path: 'score/:attemptId', element: <ScorePage /> },
      { path: 'history', element: <HistoryPage /> },
      { path: 'progress', element: <ProgressPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
