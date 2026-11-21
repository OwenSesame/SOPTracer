import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from 'react';
import axios from 'axios';
import toast, { Toaster, ToastBar } from 'react-hot-toast';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import ClaimAccount from './pages/ClaimAccount';
import NotFound from './pages/NotFound';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const AlumniProfile = lazy(() => import('./pages/AlumniProfile'));

// Simple auth guards
const PrivateRoute = ({ children, roleRequired, redirectTo }) => {
  const token = localStorage.getItem('token');
  const role = localStorage.getItem('role');

  if (!token) {
    const defaultRedirect = roleRequired === 'admin' ? '/admin/login' : '/login';
    return <Navigate to={redirectTo || defaultRedirect} replace />;
  }

  if (roleRequired && role !== roleRequired) {
    // If Admin tries to access profile, send to /admin.
    // If Alumni tries to access /admin, send to /profile.
    return <Navigate to={role === 'admin' ? '/admin' : '/profile'} replace />;
  }

  return children;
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
  const location = useLocation();

  // Dynamic Document Title per route
  useEffect(() => {
    const path = location.pathname;
    if (path === '/') {
      document.title = 'SOPTracer | EARIST Special Opportunity Program';
    } else if (path === '/admin') {
      document.title = 'Admin Console | SOPTracer';
    } else if (path === '/admin/login') {
      document.title = 'Executive Login | SOPTracer Admin';
    } else if (path === '/login') {
      document.title = 'Sign In | SOPTracer Alumni Portal';
    } else if (path === '/profile') {
      document.title = 'Alumni Profile & Tracer | SOPTracer';
    } else if (path === '/register') {
      document.title = 'Alumni Registration | SOPTracer';
    } else if (path === '/claim-account') {
      document.title = 'Claim Alumni Account | SOPTracer';
    } else {
      document.title = 'Page Not Found | SOPTracer';
    }
  }, [location.pathname]);

  // Global Axios 401 Session Interceptor
  useEffect(() => {
    const interceptor = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response && error.response.status === 401) {
          const hadToken = localStorage.getItem('token');
          const currentRole = localStorage.getItem('role');
          if (hadToken && !window.location.pathname.includes('/login')) {
            localStorage.removeItem('token');
            localStorage.removeItem('role');
            localStorage.removeItem('user');
            toast.error('Your session has expired. Please sign in again.', { id: 'session-expired' });
            if (currentRole === 'admin' || window.location.pathname.startsWith('/admin')) {
              navigate('/admin/login', { replace: true });
            } else {
              navigate('/login', { replace: true });
            }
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
        {/* Public Institutional Landing Page (soptrace.ragetech.dev) */}
        <Route path="/" element={<Landing />} />

        {/* Public Authentication Routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/admin/login" element={<Login isAdminMode={true} />} />
        <Route path="/register" element={<Register />} />
        <Route path="/claim-account" element={<ClaimAccount />} />
        
        {/* Protected Administrator Console Route */}
        <Route 
          path="/admin" 
          element={
            <PrivateRoute roleRequired="admin" redirectTo="/admin/login">
                <Suspense fallback={<p role="status" className="p-4">Loading admin dashboard…</p>}>
                  <Dashboard />
                </Suspense>
            </PrivateRoute>
          } 
        />

        {/* Protected Alumni Route */}
        <Route 
          path="/profile" 
          element={
            <PrivateRoute roleRequired="alumni" redirectTo="/login">
                <Suspense fallback={<p role="status" className="p-4">Loading alumni profile…</p>}>
                  <AlumniProfile />
                </Suspense>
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
