import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { UiPreferencesProvider } from './context/UiPreferencesContext';
import { LandingPage } from './pages/LandingPage';
import { CitizenLoginPage } from './pages/CitizenLoginPage';
import { MunicipalLoginPage } from './pages/MunicipalLoginPage';
import { CitizenDashboard } from './pages/CitizenDashboard';
import { MunicipalDashboard } from './pages/MunicipalDashboard';
import type { UserRole } from './types';

function ProtectedRoute({
  role,
  children,
}: {
  role: UserRole;
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#060D17] flex items-center justify-center text-xs text-slate-400">
        Loading CivicSense Platform...
      </div>
    );
  }
  if (!user) {
    return <Navigate to={role === 'municipal' ? '/login/municipal' : '/login/citizen'} replace />;
  }
  if (user.role !== role) {
    return <Navigate to={user.role === 'municipal' ? '/municipal' : '/citizen'} replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login/citizen" element={<CitizenLoginPage />} />
      <Route path="/login/municipal" element={<MunicipalLoginPage />} />
      <Route
        path="/citizen"
        element={
          <ProtectedRoute role="citizen">
            <CitizenDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/municipal"
        element={
          <ProtectedRoute role="municipal">
            <MunicipalDashboard />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <UiPreferencesProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </UiPreferencesProvider>
  );
}
