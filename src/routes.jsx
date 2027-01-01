import { Navigate } from 'react-router-dom';
import { LoginRoute, RequireAuth } from './auth/RouteGuards.jsx';
import { Layout } from './components/layout/Layout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import TestSetup from './pages/TestSetup.jsx';
import ExamPage from './pages/Exam.jsx';
import Results from './pages/Results.jsx';
import MyResults from './pages/MyResults.jsx';
import Recommendations from './pages/Recommendations.jsx';
import About from './pages/About.jsx';
import CefrLevels from './pages/CefrLevels.jsx';
import IeltsGuide from './pages/IeltsGuide.jsx';
import SettingsPage from './pages/Settings.jsx';
import LearningMaterials from './pages/LearningMaterials.jsx';
import AdminMaterials from './pages/AdminMaterials.jsx';

export const appRoutes = [
  { path: '/login', element: <LoginRoute /> },
  {
    element: <RequireAuth />,
    children: [
      { path: '/exam', element: <ExamPage /> },
      {
        path: '/',
        element: <Layout />,
        children: [
          { index: true, element: <Dashboard /> },
          { path: 'test', element: <TestSetup /> },
          { path: 'results', element: <MyResults /> },
          { path: 'results/:id', element: <Results /> },
          { path: 'materials', element: <LearningMaterials /> },
          { path: 'admin', element: <AdminMaterials /> },
          { path: 'recommendations', element: <Recommendations /> },
          { path: 'cefr', element: <CefrLevels /> },
          { path: 'ielts', element: <IeltsGuide /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: 'about', element: <About /> },
          { path: 'history', element: <Navigate to="/results" replace /> },
          { path: '*', element: <Navigate to="/" replace /> },
        ],
      },
    ],
  },
];
