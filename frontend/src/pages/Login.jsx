import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';

const Login = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await axios.post('http://localhost:5000/api/auth/login', {
        username,
        password
      });

      // Save token and role
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('role', res.data.role);
      localStorage.setItem('user', JSON.stringify(res.data.user));

      if (res.data.role === 'admin') {
        navigate('/');
      } else {
        navigate('/profile');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid Credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-light d-flex align-items-center justify-content-center min-vh-100 py-5">
      <div className="container" style={{ maxWidth: '460px' }}>
        {error && (
          <div className="alert alert-danger alert-dismissible fade show shadow-sm mb-4" role="alert">
            {error}
            <button type="button" className="btn-close" onClick={() => setError('')} aria-label="Close"></button>
          </div>
        )}
        <div className="text-center mb-3">
          <div className="d-flex justify-content-center align-items-center gap-3 mb-3">
            <img src="/img/earist.png" alt="earist-logo" style={{ height: '90px', width: 'auto', objectFit: 'contain' }} />
            <img src="/img/sop.png" alt="sop-logo" style={{ height: '90px', width: 'auto', objectFit: 'contain' }} />
          </div>
          <h2 className="fw-bold tracking-tight" style={{ color: '#0f172a' }}>EARIST - SOP Alumni Portal</h2>
          <p className="text-muted small">Sign in to manage track records and credentials.</p>
        </div>

        <div className="card shadow border-0 p-4 p-md-5 bg-white rounded-4">
          <form onSubmit={handleLogin}>
            <div className="mb-3">
              <label className="form-label fw-medium">Username</label>
              <input 
                type="text" 
                className="form-control" 
                required 
                autoComplete="off" 
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            
            <div className="mb-4">
              <label className="form-label fw-medium">Password</label>
              <div className="input-group">
                <input 
                  type={showPassword ? "text" : "password"} 
                  className="form-control" 
                  required 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button 
                  className="btn btn-outline-secondary" 
                  type="button" 
                  style={{ backgroundColor: '#f8fafc' }}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                </button>
              </div>
            </div>
            
            <button type="submit" className="btn btn-primary w-100 btn-lg fs-6 fw-bold shadow-sm mb-3" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>

            <div className="text-center position-relative my-4">
              <hr className="text-muted opacity-25" />
              <span className="position-absolute top-50 start-50 translate-middle bg-white px-3 small text-muted text-uppercase fw-semibold" style={{ fontSize: '0.70rem', letterSpacing: '1px' }}>Are you an alumnus?</span>
            </div>

            <Link to="/register" className="btn btn-outline-secondary w-100 btn-md fs-6 fw-medium shadow-sm d-flex align-items-center justify-content-center gap-2">
              <i className="bi bi-person-plus"></i> Register
            </Link>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Login;
