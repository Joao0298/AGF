import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';

import { selectAuth, checkAuthStatus } from './features/auth/authSlice';
import { AppDispatch } from './store';

import AuthLayout from './layouts/AuthLayout';
import DashboardLayout from './layouts/DashboardLayout';
import BetaLandingPage from './pages/BetaLandingPage';

const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage'));
const DREPage = lazy(() => import('./pages/dre/DREPage'));
const CashFlowPage = lazy(() => import('./pages/cashflow/CashFlowPage'));
const SettingsPage = lazy(() => import('./pages/settings/SettingsPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

const publicBeta = import.meta.env.VITE_PUBLIC_BETA === 'true';

function App() {
  const dispatch = useDispatch<AppDispatch>();
  const location = useLocation();
  const { isAuthenticated, loading } = useSelector(selectAuth);

  useEffect(() => {
    if (publicBeta || location.pathname === '/') return;
    dispatch(checkAuthStatus());
  }, [dispatch, location.pathname]);

  if (publicBeta || location.pathname === '/') {
    return <BetaLandingPage />;
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-primary-600 border-t-transparent" />
          <p className="mt-4 text-gray-600">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <Suspense fallback={<div className="flex h-screen items-center justify-center text-slate-600">Carregando módulo...</div>}>
      <Routes>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={!isAuthenticated ? <LoginPage /> : <Navigate to="/dashboard" replace />} />
          <Route path="/register" element={!isAuthenticated ? <RegisterPage /> : <Navigate to="/dashboard" replace />} />
        </Route>
        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={isAuthenticated ? <DashboardPage /> : <Navigate to="/login" replace />} />
          <Route path="/dre" element={isAuthenticated ? <DREPage /> : <Navigate to="/login" replace />} />
          <Route path="/cashflow" element={isAuthenticated ? <CashFlowPage /> : <Navigate to="/login" replace />} />
          <Route path="/settings" element={isAuthenticated ? <SettingsPage /> : <Navigate to="/login" replace />} />
        </Route>
        <Route path="/" element={<BetaLandingPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

export default App;
