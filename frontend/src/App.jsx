import { Routes, Route, Navigate } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import AlumniProfile from './pages/AlumniProfile';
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

function App() {
  return (
    <div className="min-vh-100 bg-light">
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        
        {/* Protected Admin Route */}
        <Route 
          path="/" 
          element={
            <PrivateRoute roleRequired="admin">
              <Dashboard />
            </PrivateRoute>
          } 
        />
        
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
