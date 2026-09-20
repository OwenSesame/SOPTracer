import { Link, useNavigate } from 'react-router-dom';
import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';

const programCertMap = {
  "ADVANCE BAKING": "Bread and Pastry Production NC II",
  "AUTOMOTIVE SERVICING": "Automotive Servicing NC II",
  "BARTENDING": "Bartending NC II",
  "BASIC COMPUTER": "None",
  "BASIC COMPUTER AIDED DESIGN W/ DRAFTING": "Technical Drafting NC II",
  "BASIC ELECTRONICS": "Electronic Products Assembly and Servicing NC II",
  "BOOKKEEPING": "Bookkeeping NC III",
  "BREAD AND PASTRY PRODUCTION": "Bread and Pastry Production NC II",
  "COMPUTER AIDED DESIGN W/ APPLICATION": "Visual Graphics Design NC III",
  "COMPUTER PROGRAMMING": "Programming NC IV",
  "COMPUTER SYSTEM SERVICING": "Computer Systems Servicing NC II",
  "COOKERY": "Cookery NC II",
  "ELECTRICAL INSTALLATION AND MAINTENANCE": "Electrical Installation and Maintenance NC II",
  "EMERGENCY SERVICES": "Emergency Medical Services NC II",
  "EVENTS MANAGEMENT": "Events Management Services NC III",
  "FOOD AND BEVERAGE SERVICES": "Food and Beverage Services NC II",
  "FOOD PROCESSING": "Food Processing NC II",
  "GARMENTS AND FASHION DESIGN": "Dressmaking NC II",
  "HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION": "Housekeeping NC II",
  "MOTOR AND MOTOR CONTROL": "None",
  "MOTORCYCLE AND SMALL ENGINE SERVICING": "Motorcycle/Small Engine Servicing NC II",
  "REFLEXOLOGY": "Massage Therapy NC II",
  "REFRIGERATION AND AIR - CONDITIONING SERVICES": "RAC Servicing NC II",
  "SHIELDED METAL ARC WELDING": "SMAW NC II",
  "WEB PAGE DEVELOPMENT": "Web Development NC III"
};

const AlumniProfile = () => {
  const navigate = useNavigate();

  // Pre-populate from localStorage for instant display
  const cachedUser = (() => {
    try { return JSON.parse(localStorage.getItem('user')) || null; } catch { return null; }
  })();

  const [profile, setProfile] = useState(cachedUser);
  const [programs, setPrograms] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const fileInputRef = React.useRef(null);
  
  // Tab State
  const [activeTab, setActiveTab] = useState('profile');
  const [leaderboard, setLeaderboard] = useState([]);
  const [mlError, setMlError] = useState(false);

  // Modal States
  const [showEmpModal, setShowEmpModal] = useState(false);
  const [showTestModal, setShowTestModal] = useState(false);
  const [showProgModal, setShowProgModal] = useState(false);

  // Form States - pre-seeded from cached user for instant readiness
  const [empFormData, setEmpFormData] = useState({
    employment_status: cachedUser?.employmentStatus || 'Unemployed',
    employment_form: cachedUser?.employmentForm || 'Private',
    employment_stage: cachedUser?.employmentStage || 'Local',
    timeframeToJob: cachedUser?.timeframeToJob || 'N/A',
    salaryRange: cachedUser?.salaryRange || 'N/A',
    jobStability: cachedUser?.jobStability || 3,
    employmentType: cachedUser?.employmentType || 'N/A',
    fieldRelevance: cachedUser?.fieldRelevance || 3
  });
  const [testimonialData, setTestimonialData] = useState(cachedUser?.testimonial || '');
  const [progFormData, setProgFormData] = useState({ 
    program_name: '', year_graduated: '', tesda_certification: '',
    timeSpentSOP: 'N/A', isCompleted: true, attainedSkills: '', assessmentResult: 'N/A', trainingSatisfaction: 3
  });


  useEffect(() => {
    const token = localStorage.getItem('token');

    // Fetch profile + programs (fast, always works)
    const fetchProfile = async () => {
      try {
        const res = await axios.get('http://localhost:5000/api/alumni/profile', {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        setProfile(res.data.profile);
        localStorage.setItem('user', JSON.stringify(res.data.profile));
        setPrograms(res.data.programs);
        
        setEmpFormData({
          employment_status: res.data.profile.employmentStatus || 'Unemployed',
          employment_form: res.data.profile.employmentForm || 'Private',
          employment_stage: res.data.profile.employmentStage || 'Local'
        });
        setTestimonialData(res.data.profile.testimonial || '');
      } catch (err) {
        console.error(err);
        if (err.response && err.response.status === 401) {
          handleLogout();
        }
      } finally {
        setLoading(false);
      }
    };

    // Fetch analytics separately (depends on Python service, may be slower)
    const fetchAnalytics = async () => {
      setAnalyticsLoading(true);
      try {
        const analyticsRes = await axios.get('http://localhost:5000/api/alumni/analytics', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setAnalytics(analyticsRes.data);
      } catch (err) {
        console.error('Analytics service unavailable:', err.message);
        setAnalytics(null);
        setMlError(true);
      } finally {
        setAnalyticsLoading(false);
      }
    };
    
    // Fetch Alumni Leaderboard (MCPII ranking)
    const fetchLeaderboard = async () => {
      setLeaderboardLoading(true);
      try {
        const impactRes = await axios.get('http://localhost:5000/api/alumni/leaderboard', {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        const programsData = impactRes.data;
        const lbData = [];
        
        // Fetch Explainability from Python for each program
        for (let p of programsData) {
           const expRes = await axios.post('http://127.0.0.1:8000/analytics/program-explainability', {
               program_name: p.program_name,
               employment_rate: p.employment_rate || 0,
               field_alignment: p.field_alignment || 0,
               tesda_rate: p.tesda_rate || 0,
               avg_timeframe: p.avg_timeframe || 0
           });
           lbData.push({ ...p, ...expRes.data });
        }
        lbData.sort((a, b) => b.mcpii_score - a.mcpii_score);
        setLeaderboard(lbData);
      } catch (err) {
        console.error("Leaderboard fetch error", err);
        setMlError(true);
      } finally {
        setLeaderboardLoading(false);
      }
    };

    fetchProfile();
    fetchAnalytics();
    fetchLeaderboard();
  }, []);

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('avatar', file);

    try {
      const res = await axios.post('http://localhost:5000/api/alumni/profile/avatar', formData, {
        headers: { 
          Authorization: `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'multipart/form-data'
        }
      });
      setProfile(res.data);
    } catch (err) {
      alert('Error uploading profile picture');
    }
  };

  const handleUpdateEmployment = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.put('http://localhost:5000/api/alumni/profile', empFormData, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      setProfile(res.data);
      setShowEmpModal(false);
    } catch (err) {
      alert('Error updating employment status');
    }
  };

  const handleUpdateTestimonial = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.put('http://localhost:5000/api/alumni/profile', { testimonial: testimonialData }, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      setProfile(res.data);
      setShowTestModal(false);
    } catch (err) {
      alert('Error updating testimonial');
    }
  };

  const handleProgramChange = (e) => {
    const selectedProgram = e.target.value;
    const mappedCert = programCertMap[selectedProgram] || '';
    setProgFormData({
      ...progFormData,
      program_name: selectedProgram,
      tesda_certification: mappedCert
    });
  };

  // Helper: refresh analytics in the background (never throws)
  const refreshAnalytics = async () => {
    setAnalyticsLoading(true);
    try {
      const analyticsRes = await axios.get('http://localhost:5000/api/alumni/analytics', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      setAnalytics(analyticsRes.data);
    } catch (err) {
      console.error('Analytics service unavailable:', err.message);
      setAnalytics(null);
      setMlError(true);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const handleAddProgram = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post('http://localhost:5000/api/alumni/programs', progFormData, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      setPrograms(prev => [...prev, res.data]);
      setShowProgModal(false);
      setProgFormData({ 
        program_name: '', year_graduated: '', tesda_certification: '',
        timeSpentSOP: 'N/A', isCompleted: true, attainedSkills: '', assessmentResult: 'N/A', trainingSatisfaction: 3
      });
    } catch (err) {
      alert('Error adding program');
      return; // Don't refresh analytics if the add itself failed
    }
    // Refresh analytics AFTER success — completely decoupled
    refreshAnalytics();
  };

  const handleDeleteProgram = async (id) => {
    if (!window.confirm('Remove this program log entry permanently?')) return;
    try {
      await axios.delete(`http://localhost:5000/api/alumni/programs/${id}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      setPrograms(prev => prev.filter(p => p._id !== id));
    } catch (err) {
      alert('Error deleting program');
      return; // Don't refresh analytics if the delete itself failed
    }
    // Refresh analytics AFTER success — completely decoupled
    refreshAnalytics();
  };

  if (loading && !profile) {
    return <div className="d-flex justify-content-center align-items-center min-vh-100">
      <div className="spinner-border text-primary" role="status"><span className="visually-hidden">Loading...</span></div>
    </div>;
  }

  return (
    <div style={{ fontFamily: "'Inter', sans-serif", backgroundColor: '#f8fafc', minHeight: '100vh' }}>
      <nav className="navbar navbar-expand-lg navbar-dark bg-crimson-header shadow-sm py-3 mb-4">
        <div className="container">
          <Link className="navbar-brand d-flex align-items-center gap-2 fw-semibold" to="/">
            <img src="/img/earist.png" alt="logo" style={{ height: '35px', width: 'auto' }} />
            <img src="/img/sop.png" alt="logo" style={{ height: '35px', width: 'auto' }} />
            Alumni Dashboard
          </Link>
          <div className="d-flex align-items-center gap-3">
            <span className="navbar-text text-white d-none d-md-inline">Welcome, <strong>{profile?.firstName} {profile?.lastName}</strong></span>
            <button onClick={handleLogout} className="btn btn-outline-light btn-sm fw-bold px-3">Logout</button>
          </div>
        </div>
      </nav>

      <div className="container mb-5">
        
        {/* Tab Navigation */}
        <div className="d-flex justify-content-center mb-4">
          <div className="btn-group shadow-sm bg-white rounded-pill p-1">
            <button 
              className={`btn btn-sm rounded-pill fw-bold px-4 py-2 ${activeTab === 'profile' ? 'btn-danger shadow' : 'btn-light text-muted border-0'}`}
              onClick={() => setActiveTab('profile')}
            >
              <i className="bi bi-person-badge me-2"></i>My Profile
            </button>
            <button 
              className={`btn btn-sm rounded-pill fw-bold px-4 py-2 ${activeTab === 'leaderboard' ? 'btn-danger shadow' : 'btn-light text-muted border-0'}`}
              onClick={() => setActiveTab('leaderboard')}
            >
              <i className="bi bi-trophy-fill me-2"></i>SOP Leaderboard
            </button>
          </div>
        </div>
        
        {activeTab === 'profile' ? (
        <div className="row g-4">
          <div className="col-lg-4">
            <div className="card shadow-sm p-4 bg-white mb-4 text-center text-md-start">
              <div className="d-flex flex-column flex-md-row align-items-center gap-4 mb-3">
                <div 
                  className="rounded-circle bg-light border shadow-sm d-flex align-items-center justify-content-center flex-shrink-0 position-relative overflow-hidden" 
                  style={{ width: '120px', height: '120px', cursor: 'pointer' }}
                  onClick={() => fileInputRef.current.click()}
                  title="Click to upload profile picture"
                >
                  {profile?.imagePath ? (
                    <img src={`http://localhost:5000/${profile.imagePath}`} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <i className="bi bi-person-fill" style={{ fontSize: '4.5rem', color: '#cbd5e1' }}></i>
                  )}
                  <div className="position-absolute bottom-0 w-100 text-center text-white pb-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)', fontSize: '0.7rem', fontWeight: 'bold' }}>
                    EDIT
                  </div>
                </div>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  style={{ display: 'none' }} 
                  accept="image/jpeg, image/png, image/jpg" 
                  onChange={handleAvatarUpload} 
                />
              </div>
              <h5 className="fw-bold text-dark mb-1">{profile?.firstName} {profile?.lastName}</h5>
              <p className="text-muted small mb-3">@{profile?.username}</p>
              <div className="text-start border-top pt-3 mt-2">
                {profile?.studentNumber && profile.studentNumber !== 'N/A' && (
                  <div className="mb-2 small"><strong>Student Number:</strong> <span className="badge bg-secondary ms-2">{profile.studentNumber}</span></div>
                )}
                <div className="mb-2 small"><strong>Email:</strong> <span className="text-muted">{profile?.email}</span></div>
                <div className="mb-2 small"><strong>Contact:</strong> <span className="text-muted">{profile?.contactNumber}</span></div>
                <div className="mb-3 small"><strong>Birth Date:</strong> <span className="text-muted">{profile?.birthday ? new Date(profile.birthday).toLocaleDateString() : ''}</span></div>
              </div>
            </div>

            <div className="card shadow-sm p-4 bg-white mb-4">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h6 className="fw-bold text-dark m-0"><i className="bi bi-star text-danger me-2"></i>Testimonial</h6>
                <button onClick={() => setShowTestModal(true)} className={`btn btn-edit-pill ${profile?.testimonial ? 'btn-outline-danger' : 'btn-success'}`} style={{ fontSize: '0.8rem', padding: '0.35rem 0.85rem', borderRadius: '50rem', fontWeight: '600' }}>
                  <i className={`bi ${profile?.testimonial ? 'bi-pencil-square' : 'bi-plus-circle'} me-1`}></i>{profile?.testimonial ? 'Edit' : 'Add'}
                </button>
              </div>
              <div className="text-start border-top pt-3 mt-2">
                {profile?.testimonial ? (
                   <p className="text-dark small fst-italic mb-0 bg-light p-2 rounded" style={{ lineHeight: 1.4 }}>
                       "{profile.testimonial}"
                   </p>
                ) : (
                  <p className="text-muted small mb-0 fst-italic text-center py-2 bg-light rounded border border-dashed">
                    No testimonial shared yet. Click add to display yours!
                  </p>
                )}
              </div>
            </div>

            <div className="card shadow-sm p-4 bg-white mb-4">
              <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
                <h6 className="fw-bold text-dark m-0"><i className="bi bi-briefcase text-danger me-2"></i>Employment Status</h6>
                <button onClick={() => setShowEmpModal(true)} className="btn btn-outline-danger btn-edit-pill" style={{ fontSize: '0.8rem', padding: '0.35rem 0.85rem', borderRadius: '50rem', fontWeight: '600' }}>
                  <i className="bi bi-pencil-square me-1"></i>Edit
                </button>
              </div>
              <div className="mb-2 small"><strong>Status:</strong> <span className={`badge ${profile?.employmentStatus === 'Employed' ? 'bg-success' : 'bg-secondary'}`}>{profile?.employmentStatus || 'Unemployed'}</span></div>
              <div className="mb-2 small"><strong>Sector Type:</strong> <span className="text-muted">{profile?.employmentForm || 'N/A'}</span></div>
              <div className="mb-0 small"><strong>Scope Arena:</strong> <span className="text-muted">{profile?.employmentStage || 'N/A'}</span></div>
            </div>
            
             <div className="card shadow-sm p-4 bg-white mb-4 border-0" style={{ borderRadius: '16px' }}>
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h6 className="fw-bold text-dark m-0 d-flex align-items-center">
                  <div className="bg-danger text-white rounded-circle d-flex align-items-center justify-content-center me-2 shadow-sm" style={{ width: '28px', height: '28px' }}>
                    <i className="bi bi-lightbulb-fill" style={{ fontSize: '0.85rem' }}></i>
                  </div>
                  Career Recommendations
                </h6>
              </div>
              <p className="text-muted mb-4 small">AI-driven job matches based on Cosine Similarity analysis of your SOP training background.</p>
              <div className="d-flex flex-column gap-3">
                {analyticsLoading ? (
                  <div className="text-center py-4 border border-dashed rounded-3" style={{ backgroundColor: '#f8fafc' }}>
                    <div className="spinner-border spinner-border-sm text-danger mb-2" role="status"></div>
                    <div className="small text-muted fw-medium">Generating career suggestions…</div>
                  </div>
                ) : analytics && analytics.recommendations && analytics.recommendations.length > 0 ? (
                  analytics.recommendations.map((rec, idx) => (
                    <div key={idx} className="border p-3 rounded-3 bg-white shadow-sm position-relative overflow-hidden" style={{ transition: 'transform 0.2s' }} onMouseOver={e => e.currentTarget.style.transform = 'translateY(-2px)'} onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}>
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <span className="fw-bold text-dark" style={{fontSize: '0.95rem'}}>{rec.title}</span>
                        <span className="badge rounded-pill" style={{ backgroundColor: rec.matchScore >= 80 ? '#10b981' : rec.matchScore >= 50 ? '#f59e0b' : '#64748b' }}>{rec.matchScore}% Match</span>
                      </div>
                      <div className="text-muted small fst-italic mb-2" style={{fontSize: '0.8rem'}}>{rec.reason || "Matched based on shared vocational skillset."}</div>
                      <div className="progress" style={{ height: '6px', backgroundColor: '#f1f5f9' }}>
                        <div className="progress-bar" role="progressbar" style={{ width: `${rec.matchScore}%`, backgroundColor: rec.matchScore >= 80 ? '#10b981' : rec.matchScore >= 50 ? '#f59e0b' : '#64748b', borderRadius: '4px' }}></div>
                      </div>
                    </div>
                  ))
                ) : mlError ? (
                  <div className="text-center py-4 text-danger small border border-danger border-dashed rounded-3 bg-danger bg-opacity-10">
                    <i className="bi bi-exclamation-triangle-fill d-block mb-2 fs-4"></i>
                    Analytics Engine Offline
                  </div>
                ) : (
                  <div className="text-center py-4 text-muted small border border-dashed rounded-3" style={{ backgroundColor: '#f8fafc' }}>
                    <i className="bi bi-search d-block mb-2" style={{ fontSize: '1.5rem', opacity: 0.5 }}></i>
                    Add programs to generate career path recommendations.
                  </div>
                )}
              </div>
            </div>
            
            {profile?.employmentStatus !== 'Employed' && (
             <div className="card shadow-sm p-4 bg-white mb-4 border-0" style={{ borderRadius: '16px', background: 'linear-gradient(145deg, #ffffff, #f8fafc)' }}>
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h6 className="fw-bold text-dark m-0 d-flex align-items-center">
                  <div className="bg-primary text-white rounded-circle d-flex align-items-center justify-content-center me-2 shadow-sm" style={{ width: '28px', height: '28px' }}>
                    <i className="bi bi-graph-up-arrow" style={{ fontSize: '0.85rem' }}></i>
                  </div>
                  Employability Rate
                </h6>
              </div>
              <p className="text-muted mb-4 small">Based on Random Forest ML analysis of your TESDA certifications and graduation cohort.</p>
              
              <div className="text-center">
                {analyticsLoading ? (
                  <div className="py-4 border border-dashed rounded-3" style={{ backgroundColor: '#f8fafc' }}>
                    <div className="spinner-border spinner-border-sm text-primary mb-2" role="status"></div>
                    <div className="small text-muted fw-medium">Running MCPII Model...</div>
                  </div>
                ) : mlError ? (
                  <div className="py-4 border border-danger border-dashed rounded-3 bg-danger bg-opacity-10 text-danger">
                    <i className="bi bi-exclamation-triangle-fill mb-2 fs-3 d-block"></i>
                    <div className="small fw-medium">Analytics Engine Offline</div>
                  </div>
                ) : analytics && analytics.employabilityRate !== undefined ? (
                  <div className="p-4 rounded-4 shadow-sm position-relative overflow-hidden" style={{ backgroundColor: analytics.employabilityRate >= 75 ? '#f0fdf4' : analytics.employabilityRate >= 50 ? '#fffbeb' : '#fef2f2', border: `1px solid ${analytics.employabilityRate >= 75 ? '#bbf7d0' : analytics.employabilityRate >= 50 ? '#fef08a' : '#fecaca'}` }}>
                    <div className="d-flex flex-column align-items-center mb-4">
                      <div className="position-relative d-flex align-items-center justify-content-center mb-3" style={{ width: '120px', height: '120px' }}>
                        <svg className="w-100 h-100 position-absolute" viewBox="0 0 36 36">
                          <path
                            className="text-white"
                            style={{ fill: 'none', stroke: '#e2e8f0', strokeWidth: '3' }}
                            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          />
                          <path
                            style={{ fill: 'none', stroke: analytics.employabilityRate >= 75 ? '#16a34a' : analytics.employabilityRate >= 50 ? '#d97706' : '#dc2626', strokeWidth: '3', strokeDasharray: `${analytics.employabilityRate}, 100`, strokeLinecap: 'round', transition: 'stroke-dasharray 1s ease-out' }}
                            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          />
                        </svg>
                        <h2 className={`fw-bolder m-0 position-absolute ${analytics.employabilityRate >= 75 ? 'text-success' : analytics.employabilityRate >= 50 ? 'text-warning' : 'text-danger'}`} style={{ fontSize: '1.75rem' }}>
                          {analytics.employabilityRate}%
                        </h2>
                      </div>
                      <h5 className={`fw-bold mb-1 ${analytics.employabilityRate >= 75 ? 'text-success' : analytics.employabilityRate >= 50 ? 'text-warning' : 'text-danger'}`}>
                        {analytics.employabilityRate >= 75 ? 'Highly Hirable' : analytics.employabilityRate >= 50 ? 'Market Ready' : 'Needs Upskilling'}
                      </h5>
                      <span className="small text-muted fw-medium">MCPII Algorithm Score</span>
                    </div>

                    {/* Actionable Recommendations */}
                    {analytics.hirabilityRecommendations && analytics.hirabilityRecommendations.length > 0 && (
                        <div className="text-start mt-2">
                            <h6 className="fw-bold text-dark small mb-2"><i className="bi bi-lightbulb-fill text-warning me-2"></i>Steps to Boost Hirability:</h6>
                            <div className="d-flex flex-column gap-2">
                                {analytics.hirabilityRecommendations.map((rec, i) => (
                                    <div key={i} className="bg-white rounded p-2 shadow-sm border">
                                        <div className="d-flex justify-content-between align-items-center mb-1">
                                            <span className="small fw-bold text-dark">{rec.action}</span>
                                            <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25">{rec.boost}</span>
                                        </div>
                                        <div className="small text-muted" style={{fontSize: '0.75rem'}}>{rec.reason}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                  </div>
                ) : (
                  <div className="py-4 text-muted small border border-dashed rounded-3" style={{ backgroundColor: '#f8fafc' }}>
                    <i className="bi bi-clock-history d-block mb-2" style={{ fontSize: '1.5rem', opacity: 0.5 }}></i>
                    Insufficient data for prediction.
                  </div>
                )}
              </div>
            </div>
            )}
          </div>

          <div className="col-lg-8">
            <div className="card shadow-sm p-4 bg-white">
              <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
                <h5 className="fw-bold text-dark m-0"><i className="bi bi-award text-danger me-2"></i>Registered Programs</h5>
                <button onClick={() => setShowProgModal(true)} className="btn btn-primary btn-sm fw-semibold rounded-3 px-3">
                  <i className="bi bi-plus-circle me-1"></i>Add SOP Program
                </button>
              </div>
              <div className="table-responsive">
                <table className="table table-striped table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Program Course Track</th>
                      <th>TESDA Certification</th>
                      <th>Year Graduated</th>
                      <th className="text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {programs.length > 0 ? (
                      programs.map(program => (
                        <tr key={program._id}>
                          <td className="fw-semibold text-dark small">{program.programTaken}</td>
                          <td>
                            {program.tesdaCertification && program.tesdaCertification !== 'None' ? (
                              <span className="badge bg-primary">{program.tesdaCertification}</span>
                            ) : (
                              <span className="text-muted small">None</span>
                            )}
                          </td>
                          <td><strong className="text-secondary small">{program.yearGraduated}</strong></td>
                          <td className="text-center">
                            <button onClick={() => handleDeleteProgram(program._id)} className="btn btn-link link-danger btn-sm p-0 text-decoration-none fw-semibold">
                              <i className="bi bi-trash me-1"></i>Remove
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="4" className="text-center text-muted small py-3">No programs registered yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
        ) : (
          <div className="card shadow-sm border-0 p-4 bg-white" style={{ borderRadius: '15px' }}>
            <h4 className="fw-bold text-dark mb-4"><i className="bi bi-bar-chart-fill text-danger me-2"></i>SOP Program Leaderboard</h4>
            <p className="text-muted small mb-4">
              Programs are ranked based on the Multi-Criteria Program Impact Index (MCPII). 
              Click on any program to see specific hiring data, unique advantages, and how you can maximize your employability!
            </p>
            {leaderboardLoading ? (
               <div className="text-center py-5"><div className="spinner-border text-danger" role="status"><span className="visually-hidden">Loading...</span></div></div>
            ) : (
              <div className="accordion accordion-flush" id="leaderboardAccordion">
                {leaderboard.map((item, idx) => (
                  <div className="accordion-item border mb-3 rounded shadow-sm overflow-hidden" key={idx} style={{ borderColor: '#f1f5f9' }}>
                    <h2 className="accordion-header" id={`heading${idx}`}>
                      <button className="accordion-button collapsed py-3" type="button" data-bs-toggle="collapse" data-bs-target={`#collapse${idx}`} aria-expanded="false" aria-controls={`collapse${idx}`}>
                        <div className="d-flex justify-content-between align-items-center w-100 pe-3">
                          <div className="d-flex align-items-center gap-3">
                            <span className={`badge rounded-circle p-2 ${idx < 3 ? 'bg-warning text-dark shadow-sm' : 'bg-light text-secondary border'}`} style={{ width: '35px', height: '35px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem' }}>
                              #{idx + 1}
                            </span>
                            <span className="fw-bold text-dark">{item.program_name}</span>
                          </div>
                          <div className="text-end d-none d-md-block">
                            <span className={`badge ${item.mcpii_score >= 65 ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'} px-3 py-2 rounded-pill shadow-sm`}>
                              MCPII: {item.mcpii_score.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </button>
                    </h2>
                    <div id={`collapse${idx}`} className="accordion-collapse collapse" aria-labelledby={`heading${idx}`} data-bs-parent="#leaderboardAccordion">
                      <div className="accordion-body bg-light border-top p-4">
                        <div className="row g-4">
                          {/* Stats Column */}
                          <div className="col-md-4">
                             <div className="bg-white p-3 rounded shadow-sm border h-100">
                               <h6 className="fw-bold text-secondary mb-3 small text-uppercase">Program Stats</h6>
                               <div className="d-flex justify-content-between mb-2 small">
                                 <span className="text-muted">Total Takers</span>
                                 <span className="fw-bold">{item.total_takers}</span>
                               </div>
                               <div className="d-flex justify-content-between mb-2 small">
                                 <span className="text-muted">Employed Alumni</span>
                                 <span className="fw-bold text-success">{item.employed_count}</span>
                               </div>
                               <div className="d-flex justify-content-between mb-2 small">
                                 <span className="text-muted">Employment Rate</span>
                                 <span className="fw-bold">{(item.employment_rate * 100).toFixed(1)}%</span>
                               </div>
                             </div>
                          </div>
                          {/* Details Column */}
                          <div className="col-md-8">
                             <div className="bg-white p-3 rounded shadow-sm border h-100">
                               <h6 className="fw-bold text-secondary mb-3 small text-uppercase">AI Insights & Advice</h6>
                               
                               {idx >= leaderboard.length - 3 ? (
                                  <div className="alert alert-info border-0 py-2 small mb-3">
                                    <i className="bi bi-info-circle-fill me-2"></i>
                                    <strong>Opportunity:</strong> While direct employment numbers are building, this niche program offers unique skills. Pairing this with a TESDA NC II certification creates a highly specialized and competitive resume that stands out!
                                  </div>
                               ) : null}
                               
                               <div className="row">
                                 <div className="col-sm-6 mb-3 mb-sm-0">
                                   <div className="text-success small fw-semibold mb-2"><i className="bi bi-check-circle-fill me-1"></i> Advantages</div>
                                   <p className="small text-muted mb-1">{item.explanations && item.explanations[0] ? item.explanations[0] : 'Excellent foundational performance.'}</p>
                                 </div>
                                 <div className="col-sm-6">
                                   <div className="text-danger small fw-semibold mb-2"><i className="bi bi-exclamation-circle-fill me-1"></i> Areas to Improve</div>
                                   <p className="small text-muted mb-1">{item.explanations && item.explanations[1] ? item.explanations[1] : 'No major weaknesses detected.'}</p>
                                 </div>
                               </div>
                               
                               <div className="mt-3 pt-3 border-top">
                                  {item.action_plan && item.action_plan.map((action, actionIdx) => (
                                    <span key={actionIdx} className="badge bg-primary-subtle text-primary small p-2 rounded-pill w-100 text-start d-block mb-2" style={{ whiteSpace: 'normal' }}>
                                      <i className="bi bi-lightbulb-fill me-2"></i>
                                      {action}
                                    </span>
                                  ))}
                               </div>
                             </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* --- MODALS --- */}
      {showEmpModal && (
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg">
              <div className="modal-header border-bottom-0 pb-0">
                <h5 className="fw-bold text-dark m-0">Update Employment Details</h5>
                <button type="button" className="btn-close" onClick={() => setShowEmpModal(false)}></button>
              </div>
              <form onSubmit={handleUpdateEmployment}>
                <div className="modal-body py-4">
                  <div className="mb-3">
                    <label className="form-label small fw-medium">Current Work Condition</label>
                    <select className="form-select text-dark" value={empFormData.employment_status} onChange={(e) => setEmpFormData({...empFormData, employment_status: e.target.value})} required>
                      <option value="Employed">Employed</option>
                      <option value="Unemployed">Unemployed</option>
                    </select>
                  </div>
                  {empFormData.employment_status === 'Employed' && (
                    <>
                      <div className="mb-3">
                        <label className="form-label small fw-medium">Form of Employment</label>
                        <select className="form-select text-dark" value={empFormData.employment_form} onChange={(e) => setEmpFormData({...empFormData, employment_form: e.target.value})}>
                          <option value="Government">Government</option>
                          <option value="Private">Private</option>
                          <option value="Freelancer">Freelancer</option>
                        </select>
                      </div>
                      <div className="mb-3">
                        <label className="form-label small fw-medium">Operational Arena Scope</label>
                        <select className="form-select text-dark" value={empFormData.employment_stage} onChange={(e) => setEmpFormData({...empFormData, employment_stage: e.target.value})}>
                          <option value="Local">Local</option>
                          <option value="Abroad">Abroad</option>
                        </select>
                      </div>
                      
                      <hr className="text-muted opacity-25 mt-4" />
                      <h6 className="fw-bold small text-primary mb-3">Graduates Tracer Questionnaire (Track B)</h6>
                      
                      <div className="mb-3">
                        <label className="form-label small fw-medium">Timeframe to Job</label>
                        <select className="form-select text-dark" value={empFormData.timeframeToJob} onChange={(e) => setEmpFormData({...empFormData, timeframeToJob: e.target.value})}>
                          <option value="<1_month">Less than 1 month</option>
                          <option value="1-3_months">1 to 3 months</option>
                          <option value="3-6_months">3 to 6 months</option>
                          <option value="6-12_months">6 to 12 months</option>
                          <option value="12+_months">More than 12 months</option>
                          <option value="N/A">N/A</option>
                        </select>
                      </div>
                      <div className="mb-3">
                        <label className="form-label small fw-medium">Salary Range</label>
                        <select className="form-select text-dark" value={empFormData.salaryRange} onChange={(e) => setEmpFormData({...empFormData, salaryRange: e.target.value})}>
                          <option value="under_10k">Under ₱10,000</option>
                          <option value="10k_20k">₱10,000 - ₱20,000</option>
                          <option value="20k_35k">₱20,000 - ₱35,000</option>
                          <option value="above_35k">Above ₱35,000</option>
                          <option value="N/A">N/A</option>
                        </select>
                      </div>
                      <div className="mb-3">
                        <label className="form-label small fw-medium">Employment Type</label>
                        <select className="form-select text-dark" value={empFormData.employmentType} onChange={(e) => setEmpFormData({...empFormData, employmentType: e.target.value})}>
                          <option value="Regular">Regular</option>
                          <option value="Contractual">Contractual</option>
                          <option value="Casual">Casual</option>
                          <option value="Self-Employed">Self-Employed</option>
                          <option value="N/A">N/A</option>
                        </select>
                      </div>
                      <div className="mb-3">
                        <label className="form-label small fw-medium d-flex justify-content-between">
                          <span>Job Stability Rating</span>
                          <span className="badge bg-primary">{empFormData.jobStability}/5</span>
                        </label>
                        <input type="range" className="form-range" min="1" max="5" value={empFormData.jobStability} onChange={(e) => setEmpFormData({...empFormData, jobStability: parseInt(e.target.value)})} />
                      </div>
                      <div className="mb-3">
                        <label className="form-label small fw-medium d-flex justify-content-between">
                          <span>Field Relevance Rating</span>
                          <span className="badge bg-primary">{empFormData.fieldRelevance}/5</span>
                        </label>
                        <input type="range" className="form-range" min="1" max="5" value={empFormData.fieldRelevance} onChange={(e) => setEmpFormData({...empFormData, fieldRelevance: parseInt(e.target.value)})} />
                      </div>
                    </>
                  )}
                </div>
                <div className="modal-footer border-top-0 pt-0">
                  <button type="button" className="btn btn-light text-secondary btn-sm fw-medium px-3" onClick={() => setShowEmpModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-success btn-sm fw-bold px-3 shadow-sm">Save Changes</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {showTestModal && (
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg">
              <div className="modal-header border-bottom-0 pb-0">
                <h5 className="fw-bold text-dark m-0">Alumni Testimonial</h5>
                <button type="button" className="btn-close" onClick={() => setShowTestModal(false)}></button>
              </div>
              <form onSubmit={handleUpdateTestimonial}>
                <div className="modal-body py-4">
                  <div className="mb-3">
                    <label className="form-label small fw-medium">Share your experience</label>
                    <textarea className="form-control" rows="4" value={testimonialData} onChange={(e) => setTestimonialData(e.target.value)} placeholder="Write something inspiring..." required></textarea>
                  </div>
                </div>
                <div className="modal-footer border-top-0 pt-0">
                  <button type="button" className="btn btn-light text-secondary btn-sm fw-medium px-3" onClick={() => setShowTestModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-success btn-sm fw-bold px-3 shadow-sm">Save Testimonial</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {showProgModal && (
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg">
              <div className="modal-header border-bottom-0 pb-0">
                <h5 className="fw-bold text-dark m-0">Add SOP Program</h5>
                <button type="button" className="btn-close" onClick={() => setShowProgModal(false)}></button>
              </div>
              <form onSubmit={handleAddProgram}>
                <div className="modal-body py-4">
                  <div className="mb-3">
                    <label className="form-label small fw-medium">Program Track</label>
                    <select className="form-select" value={progFormData.program_name} onChange={handleProgramChange} required>
                      <option value="">Select a program...</option>
                      <option value="ADVANCE BAKING">Advance Baking</option>
                      <option value="AUTOMOTIVE SERVICING">Automotive Servicing</option>
                      <option value="BARTENDING">Bartending</option>
                      <option value="BASIC COMPUTER">Basic Computer</option>
                      <option value="BASIC COMPUTER AIDED DESIGN W/ DRAFTING">Basic Computer Aided Design w/ Drafting</option>
                      <option value="BASIC ELECTRONICS">Basic Electronics</option>
                      <option value="BOOKKEEPING">Bookkeeping</option>
                      <option value="BREAD AND PASTRY PRODUCTION">Bread and Pastry Production</option>
                      <option value="COMPUTER AIDED DESIGN W/ APPLICATION">Computer Aided Design w/ Application</option>
                      <option value="COMPUTER PROGRAMMING">Computer Programming</option>
                      <option value="COMPUTER SYSTEM SERVICING">Computer System Servicing</option>
                      <option value="COOKERY">Cookery</option>
                      <option value="ELECTRICAL INSTALLATION AND MAINTENANCE">Electrical Installation and Maintenance</option>
                      <option value="EMERGENCY SERVICES">Emergency Services</option>
                      <option value="EVENTS MANAGEMENT">Events Management</option>
                      <option value="FOOD AND BEVERAGE SERVICES">Food And Beverages Services</option>
                      <option value="FOOD PROCESSING">Food Processing</option>
                      <option value="GARMENTS AND FASHION DESIGN">Garments and Fashion Design</option>
                      <option value="HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION">Household Services/ Housekeeping with hotel Operation</option>
                      <option value="MOTOR AND MOTOR CONTROL">Motor and Motor Control</option>
                      <option value="MOTORCYCLE AND SMALL ENGINE SERVICING">Motorcycle and small engine servicing</option>
                      <option value="REFLEXOLOGY">Reflexology</option>
                      <option value="REFRIGERATION AND AIR - CONDITIONING SERVICES">Refrigeration and Air - Conditioning Services</option>
                      <option value="SHIELDED METAL ARC WELDING">Shielded metal arc welding</option>
                      <option value="WEB PAGE DEVELOPMENT">Web page Development</option>
                    </select>
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-medium">Year Graduated</label>
                    <input type="number" className="form-control" value={progFormData.year_graduated} onChange={(e) => setProgFormData({...progFormData, year_graduated: e.target.value})} min="2000" max="2099" required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-medium">TESDA Certification</label>
                    <select className="form-select" value={progFormData.tesda_certification} onChange={(e) => setProgFormData({...progFormData, tesda_certification: e.target.value})} required>
                      <option value="">Select certification...</option>
                      <option value="None">None</option>
                      <option value="Automotive Servicing NC II">Automotive Servicing NC II</option>
                      <option value="Bartending NC II">Bartending NC II</option>
                      <option value="Bookkeeping NC III">Bookkeeping NC III</option>
                      <option value="Bread and Pastry Production NC II">Bread and Pastry Production NC II</option>
                      <option value="Computer Systems Servicing NC II">Computer Systems Servicing NC II</option>
                      <option value="Cookery NC II">Cookery NC II</option>
                      <option value="Dressmaking NC II">Dressmaking NC II</option>
                      <option value="Electrical Installation and Maintenance NC II">Electrical Installation and Maintenance NC II</option>
                      <option value="Electronic Products Assembly and Servicing NC II">Electronic Products Assembly and Servicing NC II</option>
                      <option value="Emergency Medical Services NC II">Emergency Medical Services NC II</option>
                      <option value="Events Management Services NC III">Events Management Services NC III</option>
                      <option value="Food Processing NC II">Food Processing NC II</option>
                      <option value="Food and Beverage Services NC II">Food and Beverage Services NC II</option>
                      <option value="Housekeeping NC II">Housekeeping NC II</option>
                      <option value="Massage Therapy NC II">Massage Therapy NC II</option>
                      <option value="Motorcycle/Small Engine Servicing NC II">Motorcycle/Small Engine Servicing NC II</option>
                      <option value="Programming NC IV">Programming NC IV</option>
                      <option value="RAC Servicing NC II">RAC Servicing NC II</option>
                      <option value="SMAW NC II">SMAW NC II</option>
                      <option value="Technical Drafting NC II">Technical Drafting NC II</option>
                      <option value="Visual Graphics Design NC III">Visual Graphics Design NC III</option>
                      <option value="Web Development NC III">Web Development NC III</option>
                    </select>
                  </div>
                  
                  <hr className="text-muted opacity-25 mt-4" />
                  <h6 className="fw-bold small text-primary mb-3">Present Takers Questionnaire (Track A)</h6>
                  
                  <div className="mb-3">
                    <label className="form-label small fw-medium">Time Spent on SOP</label>
                    <select className="form-select text-dark" value={progFormData.timeSpentSOP} onChange={(e) => setProgFormData({...progFormData, timeSpentSOP: e.target.value})}>
                      <option value="<1 month">Less than 1 month</option>
                      <option value="1-3 months">1 to 3 months</option>
                      <option value="3-6 months">3 to 6 months</option>
                      <option value="6+ months">More than 6 months</option>
                      <option value="N/A">N/A</option>
                    </select>
                  </div>
                  <div className="mb-3 form-check">
                    <input type="checkbox" className="form-check-input" id="isCompletedCheck" checked={progFormData.isCompleted} onChange={(e) => setProgFormData({...progFormData, isCompleted: e.target.checked})} />
                    <label className="form-check-label small fw-medium" htmlFor="isCompletedCheck">Program Completed?</label>
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-medium">Attained Skills (comma separated)</label>
                    <input type="text" className="form-control" placeholder="e.g. Cooking, Management" value={progFormData.attainedSkills} onChange={(e) => setProgFormData({...progFormData, attainedSkills: e.target.value})} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-medium">Assessment Result</label>
                    <select className="form-select text-dark" value={progFormData.assessmentResult} onChange={(e) => setProgFormData({...progFormData, assessmentResult: e.target.value})}>
                      <option value="Competent">Competent</option>
                      <option value="Pending">Pending</option>
                      <option value="Not Yet Assessed">Not Yet Assessed</option>
                      <option value="N/A">N/A</option>
                    </select>
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-medium d-flex justify-content-between">
                      <span>Training Satisfaction Rating</span>
                      <span className="badge bg-primary">{progFormData.trainingSatisfaction}/5</span>
                    </label>
                    <input type="range" className="form-range" min="1" max="5" value={progFormData.trainingSatisfaction} onChange={(e) => setProgFormData({...progFormData, trainingSatisfaction: parseInt(e.target.value)})} />
                  </div>

                </div>
                <div className="modal-footer border-top-0 pt-0">
                  <button type="button" className="btn btn-light text-secondary btn-sm fw-medium px-3" onClick={() => setShowProgModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary btn-sm fw-bold px-3 shadow-sm">Save Program</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default AlumniProfile;
