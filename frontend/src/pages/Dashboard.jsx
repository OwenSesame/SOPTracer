import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, LineElement, PointElement } from 'chart.js';
import { Bar, Pie, Line } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, LineElement, PointElement);

const Dashboard = () => {
  const navigate = useNavigate();
  const [adminUser, setAdminUser] = useState('');
  const [metrics, setMetrics] = useState(null);
  const [registry, setRegistry] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  
  // Impact Engine States
  const [modelDiagnostics, setModelDiagnostics] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [mlError, setMlError] = useState(false);
  
  // Filter States
  const [filterSearch, setFilterSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterForm, setFilterForm] = useState('');
  const [filterStage, setFilterStage] = useState('');
  const [filterProgram, setFilterProgram] = useState('');

  // Analytics Filter States
  const [analyticsProgram, setAnalyticsProgram] = useState('');
  const [analyticsYear, setAnalyticsYear] = useState('');
  const [analyticsSemester, setAnalyticsSemester] = useState('');

  // Modal State
  const [selectedTestimonial, setSelectedTestimonial] = useState(null);

  // Import State
  const fileInputRef = useRef(null);
  const [importLoading, setImportLoading] = useState(false);
  const [lastBatchId, setLastBatchId] = useState(localStorage.getItem('lastBatchId') || null);

  // Announcements State
  const [announcements, setAnnouncements] = useState([]);
  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);
  const [announcementForm, setAnnouncementForm] = useState({ title: '', content: '', imagePath: '', actionLink: '' });
  const [isEditingAnnouncement, setIsEditingAnnouncement] = useState(null);
  const [imageUploading, setImageUploading] = useState(false);
  const imageInputRef = useRef(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    
    if (userStr) {
      const user = JSON.parse(userStr);
      setAdminUser(user.username);
    }

    const fetchData = async () => {
      try {
        const metricsRes = await axios.get('http://localhost:5000/api/admin/metrics', {
          headers: { Authorization: `Bearer ${token}` }
        });
        const registryRes = await axios.get('http://localhost:5000/api/admin/registry', {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        try {
          const modelRes = await axios.get('http://127.0.0.1:8000/analytics/model-diagnostics');
          setModelDiagnostics(modelRes.data);
          
          const impactRes = await axios.get('http://localhost:5000/api/admin/program-impact', {
            headers: { Authorization: `Bearer ${token}` }
          });
          
          const programs = impactRes.data;
          const lbData = [];
          for (let p of programs) {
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
        } catch (mlErr) {
          console.error("ML service error", mlErr);
          setMlError(true);
        }

        setMetrics(metricsRes.data);
        setRegistry(registryRes.data);

        const annRes = await axios.get('http://localhost:5000/api/admin/announcements', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setAnnouncements(annRes.data);

      } catch (err) {
        console.error(err);
        if (err.response && err.response.status === 401) {
          handleLogout();
        }
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  useEffect(() => {
    const fetchFilteredMetrics = async () => {
      const token = localStorage.getItem('token');
      try {
        let url = 'http://localhost:5000/api/admin/metrics?';
        if (analyticsProgram) url += `program=${encodeURIComponent(analyticsProgram)}&`;
        if (analyticsYear) url += `year=${encodeURIComponent(analyticsYear)}&`;
        if (analyticsSemester) url += `semester=${encodeURIComponent(analyticsSemester)}&`;
        
        const metricsRes = await axios.get(url, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setMetrics(metricsRes.data);
      } catch (err) {
        console.error('Failed to fetch filtered metrics', err);
      }
    };
    if (adminUser) { // only run if logged in to avoid running before mount auth completes
       fetchFilteredMetrics();
    }
  }, [analyticsProgram, analyticsYear, analyticsSemester]);

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const handleDeleteAlumni = async (id) => {
    if (!window.confirm('Delete this alumni record permanently?')) return;
    try {
      await axios.delete(`http://localhost:5000/api/admin/alumni/${id}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      setRegistry(registry.filter(a => a._id !== id));
      // Refresh metrics
      const token = localStorage.getItem('token');
      const metricsRes = await axios.get('http://localhost:5000/api/admin/metrics', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMetrics(metricsRes.data);
    } catch (err) {
      alert('Error deleting alumni');
    }
  };

  const handleSaveAnnouncement = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    try {
      if (isEditingAnnouncement) {
        const res = await axios.put(`http://localhost:5000/api/admin/announcements/${isEditingAnnouncement}`, announcementForm, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setAnnouncements(announcements.map(a => a._id === isEditingAnnouncement ? res.data : a));
      } else {
        const res = await axios.post('http://localhost:5000/api/admin/announcements', announcementForm, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setAnnouncements([res.data, ...announcements]);
      }
      setShowAnnouncementModal(false);
      setAnnouncementForm({ title: '', content: '', imagePath: '', actionLink: '' });
      setIsEditingAnnouncement(null);
    } catch (err) {
      alert('Error saving announcement');
    }
  };

  const handleToggleAnnouncement = async (id, currentStatus) => {
    const token = localStorage.getItem('token');
    try {
      const res = await axios.put(`http://localhost:5000/api/admin/announcements/${id}`, { isActive: !currentStatus }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAnnouncements(announcements.map(a => a._id === id ? res.data : a));
    } catch (err) {
      alert('Error toggling announcement');
    }
  };

  const handleDeleteAnnouncement = async (id) => {
    if (!window.confirm('Delete this announcement?')) return;
    const token = localStorage.getItem('token');
    try {
      await axios.delete(`http://localhost:5000/api/admin/announcements/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAnnouncements(announcements.filter(a => a._id !== id));
    } catch (err) {
      alert('Error deleting announcement');
    }
  };

  const resetFilters = () => {
    setFilterSearch('');
    setFilterStatus('');
    setFilterForm('');
    setFilterStage('');
    setFilterProgram('');
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setImageUploading(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const res = await axios.post('http://localhost:5000/api/admin/upload-image', formData, {
        headers: { 
          Authorization: `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'multipart/form-data'
        }
      });
      // Replace localhost URL to ensure it correctly resolves if accessed from other networks
      const fullUrl = `http://localhost:5000${res.data.imageUrl}`;
      setAnnouncementForm(prev => ({ ...prev, imagePath: fullUrl }));
    } catch (err) {
      alert(`Image Upload Failed: ${err.response?.data?.message || err.message}`);
    } finally {
      setImageUploading(false);
      if (imageInputRef.current) {
        imageInputRef.current.value = '';
      }
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setImportLoading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await axios.post('http://localhost:5000/api/admin/import-registry', formData, {
        headers: { 
          Authorization: `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'multipart/form-data'
        }
      });
      alert(`Import Successful!\nImported: ${res.data.imported} records\nSkipped: ${res.data.skipped} records`);
      
      if (res.data.batchId) {
        setLastBatchId(res.data.batchId);
        localStorage.setItem('lastBatchId', res.data.batchId);
      }
      // Refresh registry and metrics
      const token = localStorage.getItem('token');
      const metricsRes = await axios.get('http://localhost:5000/api/admin/metrics', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const registryRes = await axios.get('http://localhost:5000/api/admin/registry', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMetrics(metricsRes.data);
      setRegistry(registryRes.data);
      
    } catch (err) {
      alert(`Import Failed: ${err.response?.data?.message || err.message || 'Please check the format.'}`);
      console.error(err);
    } finally {
      setImportLoading(false);
      e.target.value = ''; // Reset input
    }
  };

  const handleUndoImport = async () => {
    if (!lastBatchId) return;
    if (!window.confirm("Are you sure you want to completely undo the last import? All data from that batch will be permanently deleted.")) return;
    
    setImportLoading(true);
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`http://localhost:5000/api/admin/undo-import/${lastBatchId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      alert('Undo successful! Registry has been restored.');
      setLastBatchId(null);
      localStorage.removeItem('lastBatchId');
      
      // Refresh registry and metrics
      const metricsRes = await axios.get('http://localhost:5000/api/admin/metrics', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const registryRes = await axios.get('http://localhost:5000/api/admin/registry', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMetrics(metricsRes.data);
      setRegistry(registryRes.data);
    } catch (err) {
      alert('Error undoing import.');
      console.error(err);
    } finally {
      setImportLoading(false);
    }
  };

  const filteredRegistry = registry.filter(alumni => {
    if (filterSearch) {
      const s = filterSearch.toLowerCase();
      const matchName = (alumni.firstName + ' ' + alumni.lastName).toLowerCase().includes(s);
      const matchUsername = (alumni.username || '').toLowerCase().includes(s);
      const matchEmail = (alumni.email || '').toLowerCase().includes(s);
      const matchStudentNum = (alumni.studentNumber || '').toLowerCase().includes(s);
      if (!matchName && !matchUsername && !matchEmail && !matchStudentNum) return false;
    }
    if (filterStatus && alumni.employmentStatus !== filterStatus) return false;
    if (filterForm && alumni.employmentForm !== filterForm) return false;
    if (filterStage && alumni.employmentStage !== filterStage) return false;
    if (filterProgram && !alumni.programs.some(p => p.programTaken === filterProgram)) return false;
    return true;
  });

  const exportToCSV = () => {
    if (filteredRegistry.length === 0) {
      alert("No data to export.");
      return;
    }
    
    const headers = ["First Name", "Last Name", "Email", "Student Number", "Employment Status", "Employment Form", "Employment Stage", "Programs Completed", "TESDA Certifications", "Year Graduated"];
    const csvRows = [];
    csvRows.push(headers.join(","));

    filteredRegistry.forEach(alumni => {
      const programsCompleted = alumni.programs?.map(p => p.programTaken).join("; ") || "N/A";
      const tesdaCerts = alumni.programs?.map(p => p.tesdaCertification).filter(c => c && c !== 'None').join("; ") || "N/A";
      const yearsGrad = alumni.programs?.map(p => p.yearGraduated).join("; ") || "N/A";
      
      const row = [
        `"${alumni.firstName || ''}"`,
        `"${alumni.lastName || ''}"`,
        `"${alumni.email || ''}"`,
        `"${alumni.studentNumber || ''}"`,
        `"${alumni.employmentStatus || ''}"`,
        `"${alumni.employmentForm || ''}"`,
        `"${alumni.employmentStage || ''}"`,
        `"${programsCompleted}"`,
        `"${tesdaCerts}"`,
        `"${yearsGrad}"`
      ];
      csvRows.push(row.join(","));
    });

    const csvData = csvRows.join("\n");
    const blob = new Blob([csvData], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.setAttribute("hidden", "");
    a.setAttribute("href", url);
    a.setAttribute("download", `SOPTracer_Export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <>
      <nav className="navbar navbar-expand-lg navbar-dark bg-crimson-header shadow-sm py-3">
        <div className="container-fluid px-4">
          <Link className="navbar-brand fw-bold d-flex align-items-center gap-2" to="/">
            <img src="/img/earist.png" alt="earist-logo" style={{ height: '40px', width: 'auto' }} className="d-inline-block align-top" />
            <img src="/img/sop.png" alt="sop-logo" style={{ height: '40px', width: 'auto' }} className="d-inline-block align-top me-1" />
            EARIST - SOP Alumni Tracker
          </Link>
          <div className="d-flex align-items-center gap-3">
            <span className="navbar-text text-white d-none d-md-inline">Welcome, <strong>{adminUser}</strong></span>
            <button onClick={handleLogout} className="btn btn-outline-light btn-sm fw-bold px-3">Logout</button>
          </div>
        </div>
      </nav>

      <div className="container-fluid p-4">
        <ul className="nav nav-tabs dashboard-tabs border-bottom mb-4" role="tablist">
          <li className="nav-item" role="presentation">
            <button 
              className={`nav-link text-secondary ${activeTab === 'overview' ? 'active' : ''}`} 
              onClick={() => setActiveTab('overview')}
              type="button" 
              role="tab"
            >
              <i className="bi bi-graph-up-arrow me-2"></i>Analytics & Overview
            </button>
          </li>
          <li className="nav-item" role="presentation">
            <button 
              className={`nav-link text-secondary fw-bold ${activeTab === 'impact' ? 'active text-primary' : ''}`} 
              onClick={() => setActiveTab('impact')}
              type="button" 
              role="tab"
            >
              <i className="bi bi-stars me-2"></i>Institutional Impact Diagnostics
            </button>
          </li>
          <li className="nav-item" role="presentation">
            <button 
              className={`nav-link text-secondary ${activeTab === 'records' ? 'active' : ''}`} 
              onClick={() => setActiveTab('records')}
              type="button" 
              role="tab"
            >
              <i className="bi bi-table me-2"></i>Alumni Registry ({filteredRegistry.length})
            </button>
          </li>
          <li className="nav-item" role="presentation">
            <button 
              className={`nav-link text-secondary ${activeTab === 'announcements' ? 'active' : ''}`} 
              onClick={() => setActiveTab('announcements')}
              type="button" 
              role="tab"
            >
              <i className="bi bi-megaphone me-2"></i>Announcements
            </button>
          </li>
        </ul>

        <div className="tab-content" id="dashboardTabsContent">
          {activeTab === 'overview' && (
            <div className="tab-pane fade show active" role="tabpanel">
            <div className="card glass-card animate-fade-up table-card shadow-sm border-0 mb-4 bg-white p-3">
              <div className="row g-2 align-items-end">
                <div className="col-xl-4 col-md-4">
                  <label className="form-label small fw-semibold text-muted mb-1">Filter Program Metrics</label>
                  <select className="form-select form-select-sm filter-select" value={analyticsProgram} onChange={e => setAnalyticsProgram(e.target.value)}>
                    <option value="">-- All Program Tracks --</option>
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
                    <option value="HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION">Household Services/ Housekeeping</option>
                    <option value="MOTOR AND MOTOR CONTROL">Motor and Motor Control</option>
                    <option value="MOTORCYCLE AND SMALL ENGINE SERVICING">Motorcycle Servicing</option>
                    <option value="REFLEXOLOGY">Reflexology</option>
                    <option value="REFRIGERATION AND AIR - CONDITIONING SERVICES">RAC Services</option>
                    <option value="SHIELDED METAL ARC WELDING">SMAW</option>
                    <option value="WEB PAGE DEVELOPMENT">Web page Development</option>
                  </select>
                </div>
                <div className="col-xl-3 col-md-3 col-sm-6">
                  <label className="form-label small fw-semibold text-muted mb-1">Filter Batch Year</label>
                  <select className="form-select form-select-sm filter-select" value={analyticsYear} onChange={e => setAnalyticsYear(e.target.value)}>
                    <option value="">-- All Graduation Years --</option>
                    {metrics?.distinctYears && metrics.distinctYears.map((year, idx) => (
                      <option key={idx} value={year}>{year}</option>
                    ))}
                  </select>
                </div>
                <div className="col-xl-3 col-md-3 col-sm-6">
                  <label className="form-label small fw-semibold text-muted mb-1">Filter Semester</label>
                  <select className="form-select form-select-sm filter-select" value={analyticsSemester} onChange={e => setAnalyticsSemester(e.target.value)}>
                    <option value="">-- All Semesters --</option>
                    {metrics?.distinctSemesters && metrics.distinctSemesters.map((sem, idx) => (
                      <option key={idx} value={sem}>{sem}</option>
                    ))}
                  </select>
                </div>
                <div className="col-xl-2 col-md-2 col-sm-12 d-flex justify-content-end">
                  <button type="button" onClick={() => { setAnalyticsProgram(''); setAnalyticsYear(''); setAnalyticsSemester(''); }} className="btn btn-sm btn-outline-danger w-100 fw-medium">
                    <i className="bi bi-trash3 me-1"></i>Reset Filters
                  </button>
                </div>
              </div>
            </div>

            <div className="row g-3 mb-4">
              <div className="col-md-4">
                <div className="card glass-card animate-fade-up metric-card shadow-sm p-4 position-relative overflow-hidden">
                  <div className="small text-uppercase tracking-wider text-muted fw-semibold">Filtered Registry Focus Count</div>
                  <div className="metric-value mt-2">{loading ? '...' : metrics?.totalAlumni || 0}</div>
                  <i className="bi bi-people position-absolute text-light opacity-25" style={{ fontSize: '4rem', right: '1.5rem', bottom: '0.5rem' }}></i>
                </div>
              </div>
              <div className="col-md-4">
                <div className="card glass-card animate-fade-up metric-card shadow-sm p-4 position-relative overflow-hidden">
                  <div className="small text-uppercase tracking-wider text-muted fw-semibold" style={{ color: '#166534 !important' }}>Employed Graduates</div>
                  <div className="metric-value mt-2 text-success">{loading ? '...' : metrics?.employmentStats?.employed || 0}</div>
                  <i className="bi bi-briefcase position-absolute text-light opacity-25" style={{ fontSize: '4rem', right: '1.5rem', bottom: '0.5rem' }}></i>
                </div>
              </div>
              <div className="col-md-4">
                <div className="card glass-card animate-fade-up metric-card shadow-sm p-4 position-relative overflow-hidden">
                  <div className="small text-uppercase tracking-wider text-muted fw-semibold" style={{ color: '#991b1b !important' }}>Unemployed Graduates</div>
                  <div className="metric-value mt-2 text-danger">{loading ? '...' : metrics?.employmentStats?.unemployed || 0}</div>
                  <i className="bi bi-exclamation-circle position-absolute text-light opacity-25" style={{ fontSize: '4rem', right: '1.5rem', bottom: '0.5rem' }}></i>
                </div>
              </div>
            </div>

            <div className="row g-4 mb-4">
              {/* Placeholders for Charts */}
              <div className="col-xl-8">
                <div className="card glass-card animate-fade-up metric-card shadow-sm p-4">
                  <h6 className="fw-bold mb-3 text-dark"><i className="bi bi-bar-chart-steps me-2"></i>Registration Metrics by SOP Program Tracks</h6>
                  <div style={{ width: '100%', overflowX: 'auto', overflowY: 'hidden', backgroundColor: '#f8fafc', paddingBottom: '10px' }}>
                    {loading || !metrics ? (
                      <div className="d-flex align-items-center justify-content-center" style={{ height: '320px' }}><span className="text-muted">Loading chart...</span></div>
                    ) : (
                      <div style={{ position: 'relative', height: '320px', width: `${Math.max(100, metrics.programDistribution.length * 8)}%`, minWidth: '600px' }}>
                        <Bar 
                          data={{
                            labels: metrics.programDistribution.map(p => p._id || 'Unknown'),
                            datasets: [{
                              label: 'Graduates',
                              data: metrics.programDistribution.map(p => p.count),
                              backgroundColor: 'rgba(54, 162, 235, 0.6)',
                              borderColor: 'rgba(54, 162, 235, 1)',
                              borderWidth: 1
                            }]
                          }}
                          options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: { legend: { display: false } }
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="col-xl-4">
                <div className="card glass-card animate-fade-up metric-card shadow-sm p-4">
                  <h6 className="fw-bold mb-3 text-dark"><i className="bi bi-pie-chart me-2"></i>Employment Ratio</h6>
                  <div style={{ height: '320px', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc' }}>
                    {loading || !metrics ? (
                      <span className="text-muted">Loading chart...</span>
                    ) : (
                      <Pie 
                        data={{
                          labels: ['Employed', 'Unemployed'],
                          datasets: [{
                            data: [metrics.employmentStats.employed, metrics.employmentStats.unemployed],
                            backgroundColor: ['#166534', '#991b1b'],
                            borderWidth: 2,
                            borderColor: '#ffffff'
                          }]
                        }}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
                          plugins: { legend: { position: 'bottom' } }
                        }}
                      />
                    )}
                  </div>
                </div>
              </div>
              <div className="col-xl-7">
                <div className="card glass-card animate-fade-up metric-card shadow-sm p-4">
                  <h6 className="fw-bold mb-3 text-dark"><i className="bi bi-graph-up me-2"></i>Graduation Density Production Timeline Trend</h6>
                  <div style={{ height: '300px', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc' }}>
                    {loading || !metrics ? (
                      <span className="text-muted">Loading chart...</span>
                    ) : (
                      <Line 
                        data={{
                          labels: metrics.timelineStats?.map(t => t._id) || [],
                          datasets: [{
                            label: 'Graduates',
                            data: metrics.timelineStats?.map(t => t.count) || [],
                            borderColor: '#991b1b',
                            backgroundColor: 'rgba(153, 27, 27, 0.1)',
                            fill: true,
                            tension: 0.3
                          }]
                        }}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
                          plugins: { legend: { display: false } },
                          scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
                        }}
                      />
                    )}
                  </div>
                </div>
              </div>
              <div className="col-xl-5">
                <div className="card glass-card animate-fade-up metric-card shadow-sm p-4">
                  <h6 className="fw-bold mb-3 text-dark"><i className="bi bi-award me-2"></i>TESDA Certification Status Distribution</h6>
                  <div style={{ height: '300px', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc' }}>
                    {loading || !metrics ? (
                      <span className="text-muted">Loading chart...</span>
                    ) : (
                      <Bar 
                        data={{
                          labels: ['Certified', 'Uncertified'],
                          datasets: [{
                            label: 'Graduates',
                            data: [metrics.tesdaStats?.certified || 0, metrics.tesdaStats?.uncertified || 0],
                            backgroundColor: ['#2563eb', '#94a3b8'],
                            borderWidth: 0
                          }]
                        }}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
                          plugins: { legend: { display: false } },
                          scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
                        }}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
            </div>
          )}
          
          {activeTab === 'impact' && (
            <div className="tab-pane fade show active" role="tabpanel">
                <div className="row g-4">
                    {/* Machine Learning Confidence Card */}
                    <div className="col-12">
                        <div className="card animate-fade-up shadow-sm border-0" style={{ background: 'linear-gradient(135deg, #1e293b, #0f172a)', color: '#fff' }}>
                            <div className="card-body p-4 d-flex align-items-center justify-content-between">
                                <div>
                                    <h5 className="fw-bold mb-1"><i className="bi bi-cpu me-2 text-info"></i>Algorithm Confidence Diagnostics</h5>
                                    <p className="mb-0 text-light opacity-75 small">Multi-Criteria Program Impact Index (MCPII) validation metrics.</p>
                                </div>
                                <div className="d-flex gap-4 text-center">
                                    <div>
                                        <div className="fs-4 fw-bold text-success">{modelDiagnostics ? `${modelDiagnostics.cross_validated_accuracy}%` : '...'}</div>
                                        <div className="small text-uppercase opacity-75">CV Accuracy (Target &gt;85%)</div>
                                    </div>
                                    <div className="border-end border-light opacity-25"></div>
                                    <div>
                                        <div className="fs-4 fw-bold text-info">{modelDiagnostics ? modelDiagnostics.f1_score : '...'}</div>
                                        <div className="small text-uppercase opacity-75">F1-Score</div>
                                    </div>
                                    <div className="border-end border-light opacity-25"></div>
                                    <div>
                                        <div className="fs-4 fw-bold text-warning"><i className="bi bi-check-circle-fill me-1"></i>Optimized</div>
                                        <div className="small text-uppercase opacity-75">Model Status</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    {/* Program Impact Leaderboard */}
                    <div className="col-12">
                        <h5 className="fw-bold text-dark mb-3">EARIST SOP Impact Leaderboard</h5>
                        <div className="row g-3">
                            {leaderboard.length > 0 ? leaderboard.map((prog, index) => (
                                <div className="col-md-6" key={index}>
                                    <div className={`card shadow-sm border-0 h-100 ${index === 0 ? 'border-start border-4 border-warning' : (prog.mcpii_score < 40 ? 'border-start border-4 border-danger' : 'border-start border-4 border-secondary')}`}>
                                        <div className="card-body p-4">
                                            <div className="d-flex justify-content-between align-items-start mb-3">
                                                <div>
                                                    <span className={`badge mb-2 ${index === 0 ? 'bg-warning text-dark' : 'bg-light text-secondary border'}`}>Rank #{index + 1}</span>
                                                    <h6 className="fw-bold text-dark m-0">{prog.program_name}</h6>
                                                </div>
                                                <div className="text-end">
                                                    <div className="fs-2 fw-bold" style={{ color: index === 0 ? '#b45309' : '#475569', lineHeight: '1' }}>{prog.mcpii_score}</div>
                                                    <small className="text-muted fw-semibold">MCPII Score</small>
                                                </div>
                                            </div>
                                            
                                            <div className="bg-light rounded p-3 mb-3">
                                                <div className="small fw-bold text-dark mb-2"><i className="bi bi-clipboard2-data me-2 text-primary"></i>Explainable Success Drivers:</div>
                                                <ul className="mb-0 small text-muted ps-3">
                                                    {prog.explanations.map((exp, i) => <li key={i} className="mb-1">{exp}</li>)}
                                                </ul>
                                            </div>
                                            
                                            {prog.action_plan && prog.action_plan.length > 0 && (
                                                <div className="bg-danger bg-opacity-10 rounded p-3 border border-danger border-opacity-25">
                                                    <div className="small fw-bold text-danger mb-2"><i className="bi bi-lightbulb-fill me-2"></i>Institutional Action Plan:</div>
                                                    <ul className="mb-0 small text-danger ps-3 fw-medium">
                                                        {prog.action_plan.map((act, i) => <li key={i} className="mb-1">{act}</li>)}
                                                    </ul>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )) : mlError ? (
                                <div className="col-12 text-center py-5 text-danger">
                                    <i className="bi bi-exclamation-triangle-fill fs-2 mb-2"></i>
                                    <p className="fw-medium">Analytics Engine Offline. Please ensure the Python Microservice is running.</p>
                                </div>
                            ) : (
                                <div className="col-12 text-center py-5 text-muted">
                                    <div className="spinner-border text-secondary mb-3" role="status"></div>
                                    <p>Generating Institutional Diagnostics...</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
          )}

          {activeTab === 'records' && (
            <div className="tab-pane fade show active" role="tabpanel">
              <div className="card glass-card animate-fade-up table-card shadow-sm border-0 mb-4 bg-white p-3">
                <form className="row g-2 align-items-end">
                    <div className="col-xl-2 col-md-6">
                        <label className="form-label small fw-semibold text-muted mb-1">Search Identity</label>
                        <div className="input-group input-group-sm">
                            <span className="input-group-text bg-light text-muted"><i className="bi bi-search"></i></span>
                            <input type="text" className="form-control filter-select" placeholder="Name, Email, Username..." value={filterSearch} onChange={e => setFilterSearch(e.target.value)} />
                        </div>
                    </div>
                    <div className="col-xl-2 col-md-3 col-sm-6">
                        <label className="form-label small fw-semibold text-muted mb-1">Status</label>
                        <select className="form-select form-select-sm filter-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
                            <option value="">-- All Status --</option>
                            <option value="Employed">Employed</option>
                            <option value="Unemployed">Unemployed</option>
                        </select>
                    </div>
                    <div className="col-xl-1 col-md-3 col-sm-6">
                        <label className="form-label small fw-semibold text-muted mb-1">Form</label>
                        <select className="form-select form-select-sm filter-select" value={filterForm} onChange={e => setFilterForm(e.target.value)}>
                            <option value="">-- All --</option>
                            <option value="Government">Government</option>
                            <option value="Private">Private</option>
                            <option value="Freelancer">Freelance</option>
                        </select>
                    </div>
                    <div className="col-xl-2 col-md-3 col-sm-6">
                        <label className="form-label small fw-semibold text-muted mb-1">Stage</label>
                        <select className="form-select form-select-sm filter-select" value={filterStage} onChange={e => setFilterStage(e.target.value)}>
                            <option value="">-- All --</option>
                            <option value="Local">Local</option>
                            <option value="Abroad">Abroad</option>
                        </select>
                    </div>
                    <div className="col-xl-2 col-md-6 col-sm-12">
                        <label className="form-label small fw-semibold text-muted mb-1">Program</label>
                        <select className="form-select form-select-sm filter-select" value={filterProgram} onChange={e => setFilterProgram(e.target.value)}>
                            <option value="">-- All Programs --</option>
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
                            <option value="HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION">Household Services/ Housekeeping</option>
                            <option value="MOTOR AND MOTOR CONTROL">Motor and Motor Control</option>
                            <option value="MOTORCYCLE AND SMALL ENGINE SERVICING">Motorcycle Servicing</option>
                            <option value="REFLEXOLOGY">Reflexology</option>
                            <option value="REFRIGERATION AND AIR - CONDITIONING SERVICES">RAC Services</option>
                            <option value="SHIELDED METAL ARC WELDING">SMAW</option>
                            <option value="WEB PAGE DEVELOPMENT">Web page Development</option>
                        </select>
                    </div>
                    <div className="col-xl-3 col-12 d-flex gap-1 justify-content-end">
                        <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept=".xlsx, .xls, .csv" onChange={handleFileUpload} />
                        <button type="button" onClick={() => fileInputRef.current.click()} disabled={importLoading} className="btn btn-sm btn-outline-success flex-fill fw-semibold" title="Import from Excel">
                           {importLoading ? <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> : <><i className="bi bi-file-earmark-excel-fill me-1"></i>Import</>}
                        </button>
                        {lastBatchId && (
                           <button type="button" onClick={handleUndoImport} disabled={importLoading} className="btn btn-sm btn-danger flex-fill fw-semibold" title="Undo Last Import">
                              <i className="bi bi-arrow-counterclockwise me-1"></i>Undo
                           </button>
                        )}
                        <button type="button" onClick={exportToCSV} className="btn btn-sm btn-outline-primary flex-fill fw-semibold" title="Export Filtered Data to CSV">
                           <i className="bi bi-file-earmark-arrow-down-fill me-1"></i>Export
                        </button>
                        <button type="button" onClick={resetFilters} className="btn btn-sm btn-outline-secondary flex-fill" title="Reset Filters"><i className="bi bi-arrow-repeat"></i></button>
                    </div>
                </form>
              </div>

             <div className="card glass-card animate-fade-up table-card shadow-sm border-0 overflow-hidden">
               <div className="table-responsive">
                 <table className="table table-hover align-middle mb-0 text-nowrap">
                   <thead className="table-light text-secondary">
                     <tr>
                        <th className="ps-4">Full Name Profile</th>
                        <th>Email / Student No.</th>
                        <th>Testimonial</th>
                        <th>Program(s) Completed</th>
                        <th>Year(s) & Sem</th>
                        <th>TESDA</th>
                        <th>Status</th>
                        <th>Form</th>
                        <th>Stage</th>
                        <th className="text-center pe-4">Action</th>
                     </tr>
                   </thead>
                   <tbody>
                     {filteredRegistry.length > 0 ? (
                       filteredRegistry.map(alumni => (
                         <tr key={alumni._id}>
                           <td className="ps-4">
                              <div className="d-flex align-items-center gap-3">
                                  <div className="bg-light border text-secondary rounded-circle d-flex align-items-center justify-content-center overflow-hidden flex-shrink-0" style={{ width: '40px', height: '40px' }}>
                                      {alumni.imagePath ? (
                                        <img src={`http://localhost:5000/${alumni.imagePath}`} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                      ) : (
                                        <i className="bi bi-person-fill"></i>
                                      )}
                                  </div>
                                  <div>
                                      <span className="fw-bold text-dark d-block">
                                          {alumni.lastName}, {alumni.firstName} {alumni.middleName || ''}
                                      </span>
                                      <small className="text-muted fw-medium">@{alumni.username}</small>
                                  </div>
                              </div>
                           </td>
                           <td>
                              <span className="d-block small text-dark fw-medium">{alumni.email}</span>
                              <span className="small text-muted"><i className="bi bi-hash me-1"></i>{alumni.studentNumber || 'N/A'}</span>
                           </td>
                           <td>
                              {alumni.testimonial ? (
                                  <button type="button" onClick={() => setSelectedTestimonial({ name: `${alumni.firstName} ${alumni.lastName}`, text: alumni.testimonial })} className="btn btn-sm btn-primary px-2 py-1 rounded" style={{ fontSize: '0.8rem' }}>View Message</button>
                              ) : (
                                  <span className="text-muted small fst-italic">No statement</span>
                              )}
                           </td>
                           <td>
                              <div className="d-flex flex-column gap-2" style={{ maxWidth: '250px' }}>
                                  {alumni.programs && alumni.programs.length > 0 ? (
                                      alumni.programs.map((prog, idx) => (
                                          <div key={idx} style={{ height: '28px' }} className="d-flex align-items-center">
                                              <span className="text-truncate text-dark fw-medium small bg-light border rounded px-2 py-0.5 w-100">{prog.programTaken}</span>
                                          </div>
                                      ))
                                  ) : (
                                      <span className="text-muted small">No tracks logged</span>
                                  )}
                              </div>
                           </td>
                           <td>
                              <div className="d-flex flex-column gap-2">
                                  {alumni.programs && alumni.programs.length > 0 ? (
                                      alumni.programs.map((prog, idx) => (
                                          <div key={idx} style={{ height: '28px' }} className="d-flex align-items-center">
                                              <span className="badge bg-light text-dark border fw-bold px-2 py-1">{prog.yearGraduated} {prog.semester !== 'N/A' && prog.semester ? `(${prog.semester})` : ''}</span>
                                          </div>
                                      ))
                                  ) : (
                                      <div style={{ height: '28px' }} className="d-flex align-items-center"><span className="text-muted small">-</span></div>
                                  )}
                              </div>
                           </td>
                           <td>
                              <div className="d-flex flex-column gap-2">
                                  {alumni.programs && alumni.programs.length > 0 ? (
                                      alumni.programs.map((prog, idx) => (
                                          <div key={idx} style={{ height: '28px' }} className="d-flex align-items-center">
                                              {prog.tesdaCertification && prog.tesdaCertification !== 'None' ? (
                                                  <span className="badge bg-primary text-white rounded-pill px-2 py-1 small">{prog.tesdaCertification}</span>
                                              ) : (
                                                  <span className="text-muted small opacity-50 ps-2">—</span>
                                              )}
                                          </div>
                                      ))
                                  ) : (
                                      <div style={{ height: '28px' }} className="d-flex align-items-center"><span className="text-muted small">None</span></div>
                                  )}
                              </div>
                           </td>
                           <td>
                             <span className={`badge px-3 py-2 rounded-pill ${alumni.employmentStatus === 'Employed' ? 'badge-employed text-success border border-success bg-success bg-opacity-10' : 'badge-unemployed text-danger border border-danger bg-danger bg-opacity-10'}`}>
                               {alumni.employmentStatus}
                             </span>
                           </td>
                           <td>
                              {alumni.employmentStatus === 'Employed' ? (
                                  <span className="fw-semibold text-dark">{alumni.employmentForm || 'Private'}</span>
                              ) : (
                                  <span className="text-muted small opacity-50">—</span>
                              )}
                           </td>
                           <td>
                              {alumni.employmentStatus === 'Employed' ? (
                                  <span className="fw-semibold text-dark">{alumni.employmentStage || 'Local'}</span>
                              ) : (
                                  <span className="text-muted small opacity-50">—</span>
                              )}
                           </td>
                           <td className="text-center pe-4">
                              {alumni.username !== 'admin' && (
                                <button onClick={() => handleDeleteAlumni(alumni._id)} className="btn btn-outline-danger btn-sm p-1 mx-1 border-0 hover-bg-light" title="Delete record"><i className="bi bi-trash"></i></button>
                              )}
                           </td>
                         </tr>
                       ))
                     ) : (
                       <tr>
                         <td colSpan="10" className="text-center py-4 text-muted">No alumni records found matching filters.</td>
                       </tr>
                     )}
                   </tbody>
                 </table>
               </div>
             </div>
            </div>
          )}

          {activeTab === 'announcements' && (
            <div className="tab-pane fade show active" role="tabpanel">
              <div className="d-flex justify-content-between align-items-center mb-4">
                <h4 className="fw-bold m-0 text-dark">Manage Announcements</h4>
                <button 
                  className="btn btn-primary fw-bold px-4 rounded-pill shadow-sm"
                  onClick={() => {
                    setAnnouncementForm({ title: '', content: '', imagePath: '', actionLink: '' });
                    setIsEditingAnnouncement(null);
                    setShowAnnouncementModal(true);
                  }}
                >
                  <i className="bi bi-plus-lg me-2"></i>Post New Announcement
                </button>
              </div>

              <div className="row g-4">
                {announcements.length === 0 ? (
                  <div className="col-12 text-center py-5 text-muted">
                    No announcements found. Click "Post New Announcement" to create one.
                  </div>
                ) : (
                  announcements.map((ann, idx) => (
                    <div key={idx} className="col-lg-4 col-md-6">
                      <div className="card h-100 border-0 shadow-sm glass-card overflow-hidden">
                        {ann.imagePath && (
                          <img src={ann.imagePath} alt={ann.title} className="card-img-top" style={{ height: '160px', objectFit: 'cover' }} />
                        )}
                        <div className="card-body">
                          <div className="d-flex justify-content-between align-items-start mb-2">
                            <h5 className="fw-bold text-dark mb-0">{ann.title}</h5>
                            <span className={`badge ${ann.isActive ? 'bg-success' : 'bg-secondary'}`}>{ann.isActive ? 'Active' : 'Inactive'}</span>
                          </div>
                          <p className="text-muted small mb-3">{new Date(ann.createdAt).toLocaleDateString()}</p>
                          <p className="text-secondary" style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                            {ann.content}
                          </p>
                        </div>
                        <div className="card-footer bg-white border-top-0 d-flex justify-content-between">
                          <button 
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => handleToggleAnnouncement(ann._id, ann.isActive)}
                          >
                            {ann.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <div className="d-flex gap-2">
                            <button 
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => {
                                setIsEditingAnnouncement(ann._id);
                                setAnnouncementForm({ title: ann.title, content: ann.content, imagePath: ann.imagePath || '', actionLink: ann.actionLink || '' });
                                setShowAnnouncementModal(true);
                              }}
                            >
                              <i className="bi bi-pencil"></i>
                            </button>
                            <button 
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => handleDeleteAnnouncement(ann._id)}
                            >
                              <i className="bi bi-trash"></i>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* Testimonial Modal */}
      {selectedTestimonial && (
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg">
              <div className="modal-header border-bottom-0 pb-0">
                <h5 className="fw-bold text-dark m-0">Testimonial from {selectedTestimonial.name}</h5>
                <button type="button" className="btn-close" onClick={() => setSelectedTestimonial(null)}></button>
              </div>
              <div className="modal-body py-4">
                <p className="text-dark fst-italic" style={{ lineHeight: 1.6 }}>"{selectedTestimonial.text}"</p>
              </div>
              <div className="modal-footer border-top-0 pt-0">
                <button type="button" className="btn btn-light text-secondary btn-sm fw-medium px-3" onClick={() => setSelectedTestimonial(null)}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Announcement Form Modal */}
      {showAnnouncementModal && (
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content border-0 shadow-lg rounded-4">
              <div className="modal-header border-bottom-0 pb-0">
                <h5 className="fw-bold text-dark m-0">{isEditingAnnouncement ? 'Edit Announcement' : 'Post New Announcement'}</h5>
                <button type="button" className="btn-close" onClick={() => setShowAnnouncementModal(false)}></button>
              </div>
              <form onSubmit={handleSaveAnnouncement}>
                <div className="modal-body py-4">
                  <div className="mb-3">
                    <label className="form-label fw-bold text-secondary">Title</label>
                    <input type="text" className="form-control" required value={announcementForm.title} onChange={e => setAnnouncementForm({...announcementForm, title: e.target.value})} placeholder="E.g., Batch 2025 Graduation" />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-bold text-secondary">Content</label>
                    <textarea className="form-control" rows="5" required value={announcementForm.content} onChange={e => setAnnouncementForm({...announcementForm, content: e.target.value})} placeholder="Write the announcement details here..."></textarea>
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-bold text-secondary">Image (URL or Upload)</label>
                    <div className="input-group mb-2">
                        <input type="url" className="form-control" value={announcementForm.imagePath} onChange={e => setAnnouncementForm({...announcementForm, imagePath: e.target.value})} placeholder="https://example.com/image.png or upload a local file" />
                        <input type="file" ref={imageInputRef} style={{ display: 'none' }} accept="image/jpeg, image/png, image/webp" onChange={handleImageUpload} />
                        <button type="button" onClick={() => imageInputRef.current.click()} disabled={imageUploading} className="btn btn-outline-secondary">
                           {imageUploading ? <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> : <><i className="bi bi-upload me-2"></i>Upload File</>}
                        </button>
                    </div>
                    <div className="form-text">You can either paste an external link or upload a local .jpg/.png file. Uploading is recommended for offline setups.</div>
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-bold text-secondary">Action Link URL (Optional)</label>
                    <input type="url" className="form-control" value={announcementForm.actionLink} onChange={e => setAnnouncementForm({...announcementForm, actionLink: e.target.value})} placeholder="https://example.com/details" />
                    <div className="form-text">If provided, users can click a button to visit this link.</div>
                  </div>
                </div>
                <div className="modal-footer border-top-0 pt-0">
                  <button type="button" className="btn btn-light text-secondary fw-medium px-4" onClick={() => setShowAnnouncementModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary fw-bold px-4">{isEditingAnnouncement ? 'Save Changes' : 'Post Announcement'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Dashboard;
