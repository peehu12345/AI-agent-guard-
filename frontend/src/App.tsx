import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Activity } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/layout/Layout';
import Login from './pages/Login';
import SignUp from './pages/SignUp';
import Overview from './pages/Overview';
import LiveActivity from './pages/LiveActivity';
import Sandbox from './pages/Sandbox';
import Conflicts from './pages/Conflicts';
import HumanReview from './pages/HumanReview';
import Transactions from './pages/Transactions';
import Decisions from './pages/Decisions';
import AuditTrail from './pages/AuditTrail';
import Policies from './pages/Policies';
import Settings from './pages/Settings';

const AppRoutes: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-3 text-slate-400">
        <Activity className="w-8 h-8 text-indigo-500 animate-spin" />
        <span className="text-xs font-medium tracking-wider uppercase">Loading AgentGuard...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Overview />} />
        <Route path="/activity" element={<LiveActivity />} />
        <Route path="/sandbox" element={<Sandbox />} />
        <Route path="/conflicts" element={<Conflicts />} />
        <Route path="/reviews" element={<HumanReview />} />
        <Route path="/transactions" element={<Transactions />} />
        <Route path="/decisions" element={<Decisions />} />
        <Route path="/audit" element={<AuditTrail />} />
        <Route path="/policies" element={<Policies />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/signup" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
};
export default App;
