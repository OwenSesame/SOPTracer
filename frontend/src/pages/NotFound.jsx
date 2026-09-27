import { Link } from 'react-router-dom';

const NotFound = () => {
  return (
    <div className="min-vh-100 d-flex flex-column align-items-center justify-content-center" style={{ backgroundColor: '#f1f5f9' }}>
      <div className="text-center p-5 shadow-lg bg-white animate-fade-up" style={{ borderRadius: '15px', maxWidth: '500px', width: '90%' }}>
        <h1 className="fw-bold mb-3" style={{ fontSize: '6rem', color: '#991b1b', fontFamily: '"Outfit", sans-serif' }}>
          404
        </h1>
        <h2 className="fw-bold mb-4 text-dark" style={{ fontFamily: '"Playfair Display", serif' }}>
          Page Not Found
        </h2>
        <p className="text-muted mb-4" style={{ fontSize: '1.1rem' }}>
          The page you are looking for might have been removed, had its name changed, or is temporarily unavailable.
        </p>
        <Link 
          to="/" 
          className="btn btn-lg w-100 fw-bold transition-all"
          style={{ backgroundColor: '#991b1b', color: '#fff', letterSpacing: '1px' }}
        >
          Return to Safety <i className="bi bi-house-door-fill ms-2"></i>
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
