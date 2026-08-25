import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { SocketProvider } from './contexts/SocketContext';
import { Navbar } from './components/common/Navbar';
import { SimulationControlBar } from './components/common/SimulationControlBar';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { CitizenDashboard } from './pages/CitizenDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { DriverDashboard } from './pages/DriverDashboard';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { VehiclesPage } from './pages/VehiclesPage';
import { ProfilePage } from './pages/ProfilePage';
import { ProtectedRoute } from './components/common/ProtectedRoute';

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <SocketProvider>
        <Router>
          <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans antialiased pb-20">
            <Navbar />
            <main className="flex-grow">
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<LoginPage />} />
                
                {/* 1. CITIZEN ROUTES */}
                <Route path="/citizen" element={
                  <ProtectedRoute allowedRoles={['CITIZEN', 'ADMIN']}>
                    <CitizenDashboard />
                  </ProtectedRoute>
                } />

                {/* 2. DRIVER ROUTES */}
                <Route path="/driver" element={
                  <ProtectedRoute allowedRoles={['DRIVER', 'ADMIN']}>
                    <DriverDashboard />
                  </ProtectedRoute>
                } />

                {/* 3. ADMIN MUNICIPAL COMMAND ROUTES */}
                <Route path="/admin" element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                } />
                <Route path="/analytics" element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AnalyticsPage />
                  </ProtectedRoute>
                } />
                <Route path="/vehicles" element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <VehiclesPage />
                  </ProtectedRoute>
                } />

                {/* 4. SHARED AUTHENTICATED PROFILE ROUTE */}
                <Route path="/profile" element={
                  <ProtectedRoute allowedRoles={['CITIZEN', 'ADMIN', 'DRIVER']}>
                    <ProfilePage />
                  </ProtectedRoute>
                } />

                {/* Catch-all Wildcard Route */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <SimulationControlBar />
          </div>
        </Router>
      </SocketProvider>
    </AuthProvider>
  );
};

export default App;
