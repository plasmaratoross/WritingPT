import { createHashRouter } from 'react-router-dom';
import { routes } from './routes';

/** Hash routing keeps every screen reachable from a static host. */
export const router = createHashRouter(routes);
