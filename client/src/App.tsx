import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { ToastContainer } from './components/ui/ToastContainer';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ApplicationsPage } from './pages/ApplicationsPage';
import { AssistantPage } from './pages/AssistantPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { JobDescriptionsPage } from './pages/JobDescriptionsPage';
import { RemindersPage } from './pages/RemindersPage';
import { ResumesPage } from './pages/ResumesPage';

function ProtectedShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
        Loading RoleLogix...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return <AppLayout>{children}</AppLayout>;
}

function AppRoutes() {
  const { user, isLoading } = useAuth();

  return (
    <Routes>
      <Route
        path="/auth"
        element={
          !isLoading && user ? <Navigate to="/" replace /> : <AuthPage />
        }
      />
      <Route
        path="/"
        element={
          <ProtectedShell>
            <DashboardPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/applications"
        element={
          <ProtectedShell>
            <ApplicationsPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/resumes"
        element={
          <ProtectedShell>
            <ResumesPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/job-descriptions"
        element={
          <ProtectedShell>
            <JobDescriptionsPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/reminders"
        element={
          <ProtectedShell>
            <RemindersPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/assistant"
        element={
          <ProtectedShell>
            <AssistantPage />
          </ProtectedShell>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <AppRoutes />
            <ToastContainer />
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
