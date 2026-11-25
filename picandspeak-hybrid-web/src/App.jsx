import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import LoginPage from './pages/LoginPage';
import SignUpPage from './pages/SignUpPage';
import ConversationListPage from './pages/ConversationListPage';
import ConversationDetailPage from './pages/ConversationDetailPage';
import { hasSession } from './api/authService';
import { attachSaveQueueOnlineListener } from './api/saveQueue';
import { initConnectivity } from './utils/connectivity';

function PrivateRoute({ children }) {
  const [allowed, setAllowed] = useState(undefined);

  useEffect(() => {
    let cancelled = false;
    hasSession().then((ok) => {
      if (!cancelled) setAllowed(ok);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (allowed === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
      </div>
    );
  }

  return allowed ? children : <Navigate to="/login" replace />;
}

function App() {
  useEffect(() => {
    void initConnectivity();
    attachSaveQueueOnlineListener((completed) => {
      if (import.meta.env.DEV) {
        console.log('Flushed save queue items:', completed.length);
      }
    });
  }, []);

  return (
    <Router>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route
          path="/conversations"
          element={
            <PrivateRoute>
              <ConversationListPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/conversations/:conversationId"
          element={
            <PrivateRoute>
              <ConversationDetailPage />
            </PrivateRoute>
          }
        />
        <Route path="/" element={<Navigate to="/conversations" />} />
      </Routes>
    </Router>
  );
}

export default App;
