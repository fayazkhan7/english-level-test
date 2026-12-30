import { createBrowserRouter } from 'react-router-dom';
import { appRoutes } from './routes.jsx';

export { appRoutes };

const basename = (import.meta.env.BASE_URL || '/').replace(/\/$/, '') || '/';

export const router = createBrowserRouter(appRoutes, { basename });
