import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import axios from 'axios';
import toast, { Toaster, ToastBar } from 'react-hot-toast';
import Dashboard from './pages/Dashboard';
import AlumniProfile from './pages/AlumniProfile';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import NotFound from './pages/NotFound';

// Simple auth guards
const PrivateRoute = ({ children, roleRequired }) => {
  const token = localStorage.getItem('token');
  const role = localStorage.getItem('role');

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (roleRequired && role !== roleRequired) {
    // If Admin tries to access profile, send to dashboard.
    // If Alumni tries to access dashboard, send to profile.
    return <Navigate to={role === 'admin' ? '/' : '/profile'} replace />;
  }

  return children;
};

// Public landing page for guests; role-scoped home for signed-in users
const RootRoute = () => {
  const token = localStorage.getItem('token');
  const role = localStorage.getItem('role');

  if (!token) {
    return <Landing />;
  }

  if (role !== 'admin') {
    return <Navigate to="/profile" replace />;
  }

  return <Dashboard />;
};

// Custom Toast Component with a 500ms grace period so it doesn't instantly dismiss on render under an existing cursor
const DismissibleToast = ({ toastObj }) => {
  const [canHoverDismiss, setCanHoverDismiss] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setCanHoverDismiss(true);
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      onMouseEnter={() => {
        if (canHoverDismiss) {
          toast.dismiss(toastObj.id);
        }
      }}
      onClick={() => toast.dismiss(toastObj.id)}
      style={{ cursor: 'pointer', transition: 'all 0.15s ease' }}
      title="Hover or click to dismiss"
    >
      <ToastBar toast={toastObj}>
        {({ icon, message }) => (
          <>
            {icon}
            {message}
          </>
        )}
      </ToastBar>
    </div>
  );
};

function App() {
  const navigate = useNavigate();

  // Global Axios 401 Session Interceptor
  useEffect(() => {
    const interceptor = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response && error.response.status === 401) {
          const hadToken = localStorage.getItem('token');
          if (hadToken && !window.location.pathname.includes('/login')) {
            localStorage.removeItem('token');
            localStorage.removeItem('role');
            localStorage.removeItem('user');
            toast.error('Your session has expired. Please sign in again.', { id: 'session-expired' });
            navigate('/login', { replace: true });
          }
        }
        return Promise.reject(error);
      }
    );
    return () => axios.interceptors.response.eject(interceptor);
  }, [navigate]);

  return (
    <div className="min-vh-100 bg-light">
      {/* Global Top-Right Toast Notifications for all alerts across the system */}
      <Toaster 
        position="top-right"
        reverseOrder={false}
        gutter={12}
        containerStyle={{
          top: 24,
          right: 24,
          zIndex: 99999
        }}
        toastOptions={{
          duration: 3000,
          style: {
            background: '#ffffff',
            color: '#0f172a',
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.08)',
            padding: '14px 18px',
            fontSize: '0.92rem',
            fontWeight: '600',
            maxWidth: '420px',
            cursor: 'pointer'
          },
          success: {
            style: {
              borderLeft: '5px solid #10b981'
            },
            iconTheme: {
              primary: '#10b981',
              secondary: '#ffffff'
            }
          },
          error: {
            style: {
              borderLeft: '5px solid #ef4444'
            },
            iconTheme: {
              primary: '#ef4444',
              secondary: '#ffffff'
            }
          }
        }}
      >
        {(t) => <DismissibleToast toastObj={t} />}
      </Toaster>

      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        
        {/* Public Landing Page for guests; Admin Dashboard / Alumni Profile when signed in */}
        <Route path="/" element={<RootRoute />} />
        
        {/* Protected Alumni Route */}
        <Route 
          path="/profile" 
          element={
            <PrivateRoute roleRequired="alumni">
              <AlumniProfile />
            </PrivateRoute>
          } 
        />
        
        {/* Fallback 404 Route */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
}

export default App;
