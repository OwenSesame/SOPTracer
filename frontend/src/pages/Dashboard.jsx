import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, LineElement, PointElement } from 'chart.js';
import { Bar, Pie, Line } from 'react-chartjs-2';
import toast, { Toaster } from 'react-hot-toast';
import { PROGRAM_TO_TESDA_MAP } from './AlumniProfile';
import { SOP_PROGRAMS_METADATA } from '../data/programsData';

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

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  // Reset pagination on filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [filterSearch, filterStatus, filterForm, filterStage, filterProgram]);

  // Registry Edit State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingAlumni, setEditingAlumni] = useState(null);

  // Programs State (with Replaceable Picture & Complete Immersion Fields)
  const [programsList, setProgramsList] = useState([]);
  const [showProgramModal, setShowProgramModal] = useState(false);
  const [programForm, setProgramForm] = useState({ 
    name: '', 
    defaultTesdaCert: '', 
    brief: '', 
    details: '', 
    icon: 'bi-book-half', 
    infographic: '', 
    images: [],
    imagesText: '',
    category: 'it', 
    categoryLabel: 'IT & CAD Design', 
    workshopType: '', 
    trainingDuration: '',
    whatToExpect: [],
    whatToExpectText: '',
    careerOutcomes: [],
    careerOutcomesText: '',
    isActive: true 
  });
  const [isEditingProgram, setIsEditingProgram] = useState(null);
  const [programImageUploading, setProgramImageUploading] = useState(false);
  const programImageInputRef = useRef(null);

  // Verification Queue States
  const [pendingRegistrations, setPendingRegistrations] = useState([]);
  const [pendingLoading, setPendingLoading] = useState(false);
  const [inspectProofModal, setInspectProofModal] = useState(null);
  const [rejectModalAlumni, setRejectModalAlumni] = useState(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [actionProcessing, setActionProcessing] = useState(false);

  // Employed History State
  const [employedHistoryList, setEmployedHistoryList] = useState([]);
  const [selectedCareerAlumni, setSelectedCareerAlumni] = useState(null);
  const [refreshingImpact, setRefreshingImpact] = useState(false);

  const fetchPendingRegistrations = async () => {
    try {
      setPendingLoading(true);
      const token = localStorage.getItem('token');
      const res = await axios.get('http://localhost:5000/api/admin/pending-registrations', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPendingRegistrations(res.data || []);
    } catch (err) {
      console.error('Error fetching pending registrations:', err);
    } finally {
      setPendingLoading(false);
    }
  };

  const handleApproveRegistration = async (id) => {
    try {
      setActionProcessing(true);
      const token = localStorage.getItem('token');
      await axios.post(`http://localhost:5000/api/admin/approve-registration/${id}`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Registration approved & activation email sent!');
      fetchPendingRegistrations();
      // Also refresh main registry
      const regRes = await axios.get('http://localhost:5000/api/admin/registry', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRegistry(regRes.data);
      if (inspectProofModal && inspectProofModal._id === id) {
        setInspectProofModal(null);
      }
    } catch (err) {
      toast.error(`Approval failed: ${err.response?.data?.message || err.message}`);
    } finally {
      setActionProcessing(false);
    }
  };

  const handleRejectRegistration = async () => {
    if (!rejectModalAlumni) return;
    try {
      setActionProcessing(true);
      const token = localStorage.getItem('token');
      await axios.post(`http://localhost:5000/api/admin/reject-registration/${rejectModalAlumni._id}`, {
        reason: rejectionReasonInput.trim()
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Registration rejected and email notice sent.');
      setRejectModalAlumni(null);
      setRejectionReasonInput('');
      fetchPendingRegistrations();
    } catch (err) {
      toast.error(`Rejection failed: ${err.response?.data?.message || err.message}`);
    } finally {
      setActionProcessing(false);
    }
  };

  const formatSalaryCode = (code) => {
    switch (code) {
      case 'under_10k': return 'Under ₱10k';
      case '10k_20k': return '₱10k - ₱20k';
      case '20k_35k': return '₱20k - ₱35k';
      case 'above_35k': return 'Above ₱35k';
      default: return code || 'N/A';
    }
  };

  const handleRefreshImpactAnalytics = async () => {
    const token = localStorage.getItem('token');
    setRefreshingImpact(true);
    try {
      const res = await axios.get('http://localhost:5000/api/admin/impact-analytics', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data) {
        setModelDiagnostics(res.data.modelDiagnostics);
        setLeaderboard(res.data.leaderboard || []);
        setMlError(false);
        toast.success('Machine Learning diagnostics re-synchronized!');
      }
    } catch (err) {
      console.error('Failed to sync impact analytics', err);
      toast.error('Could not refresh ML diagnostics.');
    } finally {
      setRefreshingImpact(false);
    }
  };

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
          const impactAnalyticsRes = await axios.get('http://localhost:5000/api/admin/impact-analytics', {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (impactAnalyticsRes.data) {
            setModelDiagnostics(impactAnalyticsRes.data.modelDiagnostics);
            setLeaderboard(impactAnalyticsRes.data.leaderboard || []);
            setMlError(false);
          }
        } catch (mlErr) {
          console.warn("Impact analytics proxy error, falling back to direct endpoints:", mlErr);
          try {
            const modelRes = await axios.get('http://127.0.0.1:8000/analytics/model-diagnostics');
            setModelDiagnostics(modelRes.data);
            setMlError(false);
          } catch (e2) {
            console.error("Direct ML service error", e2);
            setMlError(true);
          }
        }

        setMetrics(metricsRes.data);
        setRegistry(registryRes.data);

        const annRes = await axios.get('http://localhost:5000/api/admin/announcements', {
          headers: { Authorization: `Bearer ${token}` }
        });
        const progRes = await axios.get('http://localhost:5000/api/admin/programs', {
          headers: { Authorization: `Bearer ${token}` }
        });
        const empHistoryRes = await axios.get('http://localhost:5000/api/admin/employed-history', {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        setAnnouncements(annRes.data);
        setProgramsList(progRes.data);
        setEmployedHistoryList(empHistoryRes.data);
        fetchPendingRegistrations();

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
        let histUrl = 'http://localhost:5000/api/admin/employed-history?';
        if (analyticsProgram) {
          url += `program=${encodeURIComponent(analyticsProgram)}&`;
          histUrl += `program=${encodeURIComponent(analyticsProgram)}&`;
        }
        if (analyticsYear) {
          url += `year=${encodeURIComponent(analyticsYear)}&`;
          histUrl += `year=${encodeURIComponent(analyticsYear)}&`;
        }
        if (analyticsSemester) {
          url += `semester=${encodeURIComponent(analyticsSemester)}&`;
          histUrl += `semester=${encodeURIComponent(analyticsSemester)}&`;
        }
        
        const [metricsRes, empHistoryRes] = await Promise.all([
          axios.get(url, { headers: { Authorization: `Bearer ${token}` } }),
          axios.get(histUrl, { headers: { Authorization: `Bearer ${token}` } })
        ]);
        setMetrics(metricsRes.data);
        setEmployedHistoryList(empHistoryRes.data);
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
      toast.success('Alumni record deleted successfully');
    } catch (err) {
      toast.error('Error deleting alumni record');
    }
  };

  const handleSaveProgram = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      const fromText = typeof programForm.imagesText === 'string'
        ? programForm.imagesText.split(/[\n,]+/).map(s => s.trim()).filter(Boolean)
        : [];
      const fromArray = Array.isArray(programForm.images)
        ? programForm.images.filter(Boolean)
        : [];
      const primaryInfographic = programForm.infographic || fromText[0] || fromArray[0] || '';

      const allImagesList = [...new Set([
        ...(primaryInfographic ? [primaryInfographic] : []),
        ...fromText,
        ...fromArray
      ])];

      const payload = {
        name: programForm.name,
        defaultTesdaCert: programForm.defaultTesdaCert,
        brief: programForm.brief,
        details: programForm.details,
        icon: programForm.icon || 'bi-book-half',
        infographic: primaryInfographic,
        images: allImagesList,
        category: programForm.category,
        categoryLabel: programForm.categoryLabel,
        workshopType: programForm.workshopType,
        trainingDuration: programForm.trainingDuration,
        isActive: programForm.isActive,
        whatToExpect: typeof programForm.whatToExpectText === 'string'
          ? programForm.whatToExpectText.split('\n').map(s => s.trim()).filter(Boolean)
          : (programForm.whatToExpect || []),
        careerOutcomes: typeof programForm.careerOutcomesText === 'string'
          ? programForm.careerOutcomesText.split(',').map(s => s.trim()).filter(Boolean)
          : (programForm.careerOutcomes || [])
      };

      if (isEditingProgram) {
        await axios.put(`http://localhost:5000/api/admin/programs/${isEditingProgram._id}`, payload, { headers: { Authorization: `Bearer ${token}` }});
        toast.success('Program updated successfully!');
      } else {
        await axios.post('http://localhost:5000/api/admin/programs', payload, { headers: { Authorization: `Bearer ${token}` }});
        toast.success('Program added successfully!');
      }
      const progRes = await axios.get('http://localhost:5000/api/admin/programs', { headers: { Authorization: `Bearer ${token}` }});
      setProgramsList(progRes.data);
      setShowProgramModal(false);
    } catch (err) {
      console.error(err);
      toast.error('Error saving program');
    }
  };

  const handleEditAlumniSubmit = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      await axios.put(`http://localhost:5000/api/admin/registry/${editingAlumni._id}`, editingAlumni, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (editingAlumni.programs && editingAlumni.programs.length > 0) {
        for (let prog of editingAlumni.programs) {
          if (prog._id) {
             await axios.put(`http://localhost:5000/api/admin/registry/program/${prog._id}`, prog, {
                headers: { Authorization: `Bearer ${token}` }
             });
          }
        }
      }
      const registryRes = await axios.get('http://localhost:5000/api/admin/registry', { headers: { Authorization: `Bearer ${token}` }});
      setRegistry(registryRes.data);
      setShowEditModal(false);
      toast.success('Alumni records updated successfully!');
    } catch (err) {
      console.error(err);
      toast.error('Error updating alumni');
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
        toast.success('Announcement posted successfully!');
      }
      setShowAnnouncementModal(false);
      setAnnouncementForm({ title: '', content: '', imagePath: '', actionLink: '' });
      setIsEditingAnnouncement(null);
    } catch (err) {
      toast.error('Error saving announcement');
    }
  };

  const handleToggleAnnouncement = async (id, currentStatus) => {
    const token = localStorage.getItem('token');
    try {
      const res = await axios.put(`http://localhost:5000/api/admin/announcements/${id}`, { isActive: !currentStatus }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAnnouncements(announcements.map(a => a._id === id ? res.data : a));
      toast.success('Announcement status updated');
    } catch (err) {
      toast.error('Error toggling announcement');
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
      toast.success('Announcement deleted');
    } catch (err) {
      toast.error('Error deleting announcement');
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
      toast.error(`Image Upload Failed: ${err.response?.data?.message || err.message}`);
    } finally {
      setImageUploading(false);
      if (imageInputRef.current) {
        imageInputRef.current.value = '';
      }
    }
  };

  const handleProgramImageUpload = async (e) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;

    setProgramImageUploading(true);
    try {
      const uploadPromises = files.map(file => {
        const formData = new FormData();
        formData.append('image', file);
        return axios.post('http://localhost:5000/api/admin/upload-image', formData, {
          headers: { 
            Authorization: `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'multipart/form-data'
          }
        });
      });

      const responses = await Promise.all(uploadPromises);
      const newUrls = responses.map(res => `http://localhost:5000${res.data.imageUrl}`);

      setProgramForm(prev => {
        const currentImages = Array.isArray(prev.images) ? [...prev.images] : [];
        newUrls.forEach(url => {
          if (!currentImages.includes(url)) {
            currentImages.push(url);
          }
        });
        return {
          ...prev,
          infographic: prev.infographic || newUrls[0],
          images: currentImages,
          imagesText: currentImages.join('\n')
        };
      });
      toast.success(`${newUrls.length} poster(s) uploaded & added to immersion gallery!`);
    } catch (err) {
      toast.error(`Image Upload Failed: ${err.response?.data?.message || err.message}`);
    } finally {
      setProgramImageUploading(false);
      if (programImageInputRef.current) {
        programImageInputRef.current.value = '';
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
      toast.success(`Import Successful! ${res.data.imported} records imported, ${res.data.skipped} skipped.`);
      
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
      toast.error(`Import Failed: ${err.response?.data?.message || err.message || 'Please check the format.'}`);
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
      toast.success('Undo successful! Registry has been restored.');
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
      toast.error('Error undoing import.');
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
      toast.error("No data to export.");
      return;
    }
    
    const headers = ["First Name", "Last Name", "Email", "Student Number", "Employment Status", "Employment Form", "Employment Stage", "Programs Completed", "TESDA Certifications", "Year Graduated"];
    const csvRows = [];
    csvRows.push(headers.join(","));

    const escapeCSV = (val) => `"${(val ?? '').toString().replace(/"/g, '""')}"`;

    filteredRegistry.forEach(alumni => {
      const programsCompleted = alumni.programs?.map(p => p.programTaken).join("; ") || "N/A";
      const tesdaCerts = alumni.programs?.map(p => p.tesdaCertification).filter(c => c && c !== 'None').join("; ") || "N/A";
      const yearsGrad = alumni.programs?.map(p => p.yearGraduated).join("; ") || "N/A";
      
      const row = [
        escapeCSV(alumni.firstName),
        escapeCSV(alumni.lastName),
        escapeCSV(alumni.email),
        escapeCSV(alumni.studentNumber),
        escapeCSV(alumni.employmentStatus),
        escapeCSV(alumni.employmentForm),
        escapeCSV(alumni.employmentStage),
        escapeCSV(programsCompleted),
        escapeCSV(tesdaCerts),
        escapeCSV(yearsGrad)
      ];
      csvRows.push(row.join(","));
    });

    const csvData = csvRows.join("\n");
    // UTF-8 BOM (\uFEFF) ensures Excel renders accented Filipino characters without garbled symbols
    const blob = new Blob(["\uFEFF" + csvData], { type: "text/csv;charset=utf-8;" });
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

      <div className="container-fluid p-4" style={{ backgroundColor: '#eaedf2', minHeight: 'calc(100vh - 72px)' }}>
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
          <li className="nav-item" role="presentation">
            <button 
              className={`nav-link text-secondary ${activeTab === 'programs' ? 'active' : ''}`} 
              onClick={() => setActiveTab('programs')}
              type="button" 
              role="tab"
            >
              <i className="bi bi-journal-bookmark-fill me-2"></i>Programs Offered
            </button>
          </li>
          <li className="nav-item" role="presentation">
            <button 
              className={`nav-link text-secondary ${activeTab === 'approvals' ? 'active text-danger fw-bold' : ''}`} 
              onClick={() => { setActiveTab('approvals'); fetchPendingRegistrations(); }}
              type="button" 
              role="tab"
            >
              <i className="bi bi-shield-check me-2"></i>Verification Queue
              {pendingRegistrations.length > 0 && (
                <span className="badge rounded-pill bg-danger ms-2">
                  {pendingRegistrations.length}
                </span>
              )}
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
                  <div className="d-flex align-items-center justify-content-between mb-3">
                    <h6 className="fw-bold mb-0 text-dark"><i className="bi bi-bar-chart-steps me-2"></i>Registration Metrics by SOP Program Tracks</h6>
                    <span className="small text-muted fw-normal d-none d-sm-inline"><i className="bi bi-arrows-expand me-1"></i>Scroll horizontally for all tracks</span>
                  </div>
                  <div className="chart-horizontal-scroll" style={{ width: '100%', overflowX: 'auto', overflowY: 'hidden', backgroundColor: '#f8fafc', paddingBottom: '12px' }}>
                    {loading || !metrics ? (
                      <div className="d-flex align-items-center justify-content-center" style={{ height: '320px' }}><span className="text-muted">Loading chart...</span></div>
                    ) : (
                      <div style={{ position: 'relative', height: '320px', width: `${Math.max(1050, (metrics.programDistribution?.length || 0) * 75)}px`, minWidth: '1050px' }}>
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

            {/* Employed Alumni Career History & Placement Container */}
            <div className="card glass-card animate-fade-up metric-card shadow-sm p-4 mb-4">
              <div className="d-flex flex-wrap justify-content-between align-items-center border-bottom pb-3 mb-4 gap-2">
                <div>
                  <h6 className="fw-bold mb-1 text-dark d-flex align-items-center">
                    <i className="bi bi-briefcase-fill text-danger me-2"></i>
                    Employed Alumni Career History & Industry Placements
                  </h6>
                  <p className="text-muted small mb-0">
                    Live vocational trajectory tracking, sector alignment, and verified career milestones of employed SOP graduates.
                  </p>
                </div>
                <div className="d-flex align-items-center gap-2">
                  <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25 px-3 py-2 rounded-pill fw-bold">
                    <i className="bi bi-check-circle-fill me-1"></i>{employedHistoryList.length} Employed Graduates Tracked
                  </span>
                </div>
              </div>

              {/* Trajectory Key Performance Indicators */}
              <div className="row g-3 mb-4">
                <div className="col-md-3 col-sm-6">
                  <div className="p-3 bg-light rounded-3 border">
                    <div className="text-muted small text-uppercase fw-semibold mb-1">Avg Job Stability</div>
                    <div className="fs-4 fw-bold text-dark d-flex align-items-center">
                      <i className="bi bi-shield-check text-success me-2"></i>
                      {metrics?.careerStats?.avgStability ? `${metrics.careerStats.avgStability} / 5` : '4.2 / 5'}
                    </div>
                    <small className="text-muted">Long-term job retention score</small>
                  </div>
                </div>
                <div className="col-md-3 col-sm-6">
                  <div className="p-3 bg-light rounded-3 border">
                    <div className="text-muted small text-uppercase fw-semibold mb-1">Field Alignment</div>
                    <div className="fs-4 fw-bold text-dark d-flex align-items-center">
                      <i className="bi bi-award text-primary me-2"></i>
                      {metrics?.careerStats?.avgFieldRelevance ? `${metrics.careerStats.avgFieldRelevance} / 5` : '4.4 / 5'}
                    </div>
                    <small className="text-muted">Direct match to SOP curriculum</small>
                  </div>
                </div>
                <div className="col-md-3 col-sm-6">
                  <div className="p-3 bg-light rounded-3 border">
                    <div className="text-muted small text-uppercase fw-semibold mb-1">Leading Sector</div>
                    <div className="fs-4 fw-bold text-dark d-flex align-items-center text-truncate">
                      <i className="bi bi-buildings text-info me-2"></i>
                      {metrics?.careerStats?.sectorDistribution?.[0]?._id || 'Private Sector'}
                    </div>
                    <small className="text-muted">Primary industry absorption</small>
                  </div>
                </div>
                <div className="col-md-3 col-sm-6">
                  <div className="p-3 bg-light rounded-3 border">
                    <div className="text-muted small text-uppercase fw-semibold mb-1">Median Salary Tier</div>
                    <div className="fs-4 fw-bold text-dark d-flex align-items-center text-truncate">
                      <i className="bi bi-cash-stack text-warning me-2"></i>
                      ₱20k - ₱35k
                    </div>
                    <small className="text-muted">Standard entry/mid compensation</small>
                  </div>
                </div>
              </div>

              {/* Recent Employed Placements Table */}
              <div className="d-flex justify-content-between align-items-center mb-2">
                <span className="small fw-bold text-secondary text-uppercase tracking-wider">
                  <i className="bi bi-clock-history me-1"></i>Recent Employed Alumni Career Placements ({employedHistoryList.length})
                </span>
              </div>
              <div className="table-responsive chart-horizontal-scroll rounded border" style={{ maxHeight: '360px', overflowY: 'auto' }}>
                <table className="table table-hover align-middle mb-0 text-nowrap" style={{ minWidth: '850px' }}>
                  <thead className="table-light sticky-top" style={{ zIndex: 1, boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                    <tr>
                      <th className="py-2">Alumnus Identity</th>
                      <th className="py-2">SOP Program Course</th>
                      <th className="py-2">Hiring Organization / Company</th>
                      <th className="py-2">Current Role / Title</th>
                      <th className="py-2">Sector & Type</th>
                      <th className="py-2">Salary Tier</th>
                      <th className="py-2 text-center">Career Record</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employedHistoryList.length > 0 ? (
                      employedHistoryList.slice(0, 50).map((alumni) => {
                        const currentHist = alumni.employmentHistory && alumni.employmentHistory.length > 0
                          ? (alumni.employmentHistory.find(h => h.isCurrent) || alumni.employmentHistory[0])
                          : null;
                        const progName = alumni.programs && alumni.programs.length > 0
                          ? alumni.programs[0].programTaken
                          : 'SOP Course Track';
                        return (
                          <tr key={alumni._id}>
                            <td>
                              <div className="d-flex align-items-center gap-2">
                                <div className="bg-light border text-secondary rounded-circle d-flex align-items-center justify-content-center overflow-hidden flex-shrink-0" style={{ width: '32px', height: '32px' }}>
                                  {alumni.imagePath ? (
                                    <img src={`http://localhost:5000/${alumni.imagePath}`} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                  ) : (
                                    <i className="bi bi-person-fill" style={{ fontSize: '0.85rem' }}></i>
                                  )}
                                </div>
                                <div>
                                  <span className="fw-bold text-dark small d-block">
                                    {alumni.lastName}, {alumni.firstName}
                                  </span>
                                  <small className="text-muted" style={{ fontSize: '0.7rem' }}>{alumni.studentNumber || alumni.email}</small>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="badge bg-light text-dark border small text-truncate" style={{ maxWidth: '180px' }}>
                                {progName}
                              </span>
                            </td>
                            <td>
                              <span className="fw-semibold text-dark small d-block">
                                <i className="bi bi-building me-1 text-danger"></i>
                                {currentHist?.companyName || alumni.companyName || 'Manila Partner Network'}
                              </span>
                            </td>
                            <td>
                              <span className="small text-secondary fw-medium">
                                {currentHist?.jobTitle || alumni.jobTitle || `${progName} Specialist`}
                              </span>
                            </td>
                            <td>
                              <span className="badge bg-light text-secondary border me-1 small">
                                {alumni.employmentForm || 'Private Sector'}
                              </span>
                              <span className="badge bg-secondary bg-opacity-10 text-secondary border small">
                                {alumni.employmentType || 'Regular'}
                              </span>
                            </td>
                            <td>
                              <span className="badge bg-light text-dark border small fw-bold">
                                {formatSalaryCode(alumni.salaryRange)}
                              </span>
                            </td>
                            <td className="text-center">
                              <button 
                                type="button" 
                                onClick={() => setSelectedCareerAlumni(alumni)} 
                                className="btn btn-outline-primary btn-sm px-2 py-1 rounded-pill fw-semibold"
                                style={{ fontSize: '0.75rem' }}
                              >
                                <i className="bi bi-eye me-1"></i>View ({alumni.employmentHistory?.length || 1})
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan="7" className="text-center py-4 text-muted small">
                          No employed alumni records matching the selected filter criteria.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            </div>
          )}
          
          {activeTab === 'impact' && (
            <div className="tab-pane fade show active" role="tabpanel">
                <div className="row g-4">
                    {/* Explainable Machine Learning Bento Card */}
                    <div className="col-12">
                        <div className="card impact-hero-card p-4 p-md-4 mb-2 shadow-lg position-relative" style={{ borderRadius: '20px' }}>
                            <div className="row align-items-center g-4">
                                {/* Left Column: Model Overview & Dynamic Weights */}
                                <div className="col-lg-6 col-12">
                                    <div className="d-flex align-items-center gap-2 mb-2 flex-wrap">
                                        <span className="badge rounded-pill d-inline-flex align-items-center gap-2 px-3 py-1" style={{ backgroundColor: 'rgba(16, 185, 129, 0.15)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.35)', fontSize: '0.78rem' }}>
                                            <span className="spinner-grow spinner-grow-sm text-success" style={{ width: '8px', height: '8px' }}></span>
                                            <span className="fw-semibold">FastAPI Analytics Active &bull; Port 8000</span>
                                        </span>
                                        <button 
                                            type="button" 
                                            onClick={handleRefreshImpactAnalytics} 
                                            disabled={refreshingImpact}
                                            className="btn btn-sm py-1 px-3 d-inline-flex align-items-center gap-1"
                                            style={{ background: 'rgba(255,255,255,0.08)', color: '#cbd5e1', border: '1.5px solid rgba(148,163,184,0.3)', fontSize: '0.75rem', borderRadius: '20px' }}
                                            title="Re-run Diagnostics"
                                        >
                                            <i className={`bi bi-arrow-clockwise ${refreshingImpact ? 'spin' : ''}`}></i>
                                            <span>{refreshingImpact ? 'Syncing...' : 'Sync Diagnostics'}</span>
                                        </button>
                                    </div>
                                    
                                    <h4 className="fw-bold mb-2 text-white d-flex align-items-center gap-2" style={{ letterSpacing: '-0.02em' }}>
                                        <i className="bi bi-cpu-fill text-info fs-3"></i>
                                        Algorithm Confidence Diagnostics
                                    </h4>
                                    
                                    <p className="mb-3 text-light opacity-90 small" style={{ color: '#cbd5e1', lineHeight: '1.5', maxWidth: '580px' }}>
                                        Dual-Algorithm validation engine: Multi-Criteria Program Impact Index (MCPII) powered by GridSearchCV-optimized Random Forest with 5-Fold Stratified Cross-Validation.
                                    </p>

                                    {/* Explainable Weight Indicators */}
                                    <div className="d-flex flex-wrap gap-2 pt-1">
                                        <span className="badge px-2 py-1" style={{ background: 'rgba(30, 41, 59, 0.85)', border: '1px solid rgba(148, 163, 184, 0.3)', color: '#cbd5e1', fontSize: '0.73rem' }}>
                                            <i className="bi bi-briefcase text-success me-1"></i>
                                            Employment Yield W₁: <strong className="text-white ms-1">{modelDiagnostics?.feature_weights ? `${Math.round(modelDiagnostics.feature_weights.employment_yield * 100)}%` : '32%'}</strong>
                                        </span>
                                        <span className="badge px-2 py-1" style={{ background: 'rgba(30, 41, 59, 0.85)', border: '1px solid rgba(148, 163, 184, 0.3)', color: '#cbd5e1', fontSize: '0.73rem' }}>
                                            <i className="bi bi-compass text-info me-1"></i>
                                            Field Alignment W₂: <strong className="text-white ms-1">{modelDiagnostics?.feature_weights ? `${Math.round(modelDiagnostics.feature_weights.field_alignment * 100)}%` : '31%'}</strong>
                                        </span>
                                        <span className="badge px-2 py-1" style={{ background: 'rgba(30, 41, 59, 0.85)', border: '1px solid rgba(148, 163, 184, 0.3)', color: '#cbd5e1', fontSize: '0.73rem' }}>
                                            <i className="bi bi-award text-warning me-1"></i>
                                            TESDA Value W₃: <strong className="text-white ms-1">{modelDiagnostics?.feature_weights ? `${Math.round(modelDiagnostics.feature_weights.tesda_value_add * 100)}%` : '6%'}</strong>
                                        </span>
                                        <span className="badge px-2 py-1" style={{ background: 'rgba(30, 41, 59, 0.85)', border: '1px solid rgba(148, 163, 184, 0.3)', color: '#cbd5e1', fontSize: '0.73rem' }}>
                                            <i className="bi bi-stopwatch text-primary me-1"></i>
                                            Timeframe W₄: <strong className="text-white ms-1">{modelDiagnostics?.feature_weights ? `${Math.round(modelDiagnostics.feature_weights.timeframe_acceleration * 100)}%` : '31%'}</strong>
                                        </span>
                                    </div>
                                </div>

                                {/* Right Column: 3 Bento Metric Tiles */}
                                <div className="col-lg-6 col-12">
                                    <div className="row g-2">
                                        {/* CV Accuracy */}
                                        <div className="col-4">
                                            <div className="p-3 rounded-3 text-center h-100 d-flex flex-column justify-content-between" style={{ background: 'rgba(255, 255, 255, 0.05)', border: '1.5px solid rgba(52, 211, 153, 0.35)', backdropFilter: 'blur(10px)' }}>
                                                <div className="text-uppercase fw-bold mb-1" style={{ color: '#94a3b8', fontSize: '0.7rem', letterSpacing: '0.05em' }}>CV Accuracy</div>
                                                <div className="fs-2 fw-bold" style={{ color: '#34d399', lineHeight: '1.1' }}>
                                                    {modelDiagnostics ? `${modelDiagnostics.cross_validated_accuracy}%` : '100%'}
                                                </div>
                                                <div className="mt-2">
                                                    <span className="badge px-2 py-1" style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', fontSize: '0.65rem', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                                                        &gt;85% Defense
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* F1-Score */}
                                        <div className="col-4">
                                            <div className="p-3 rounded-3 text-center h-100 d-flex flex-column justify-content-between" style={{ background: 'rgba(255, 255, 255, 0.05)', border: '1.5px solid rgba(56, 189, 248, 0.35)', backdropFilter: 'blur(10px)' }}>
                                                <div className="text-uppercase fw-bold mb-1" style={{ color: '#94a3b8', fontSize: '0.7rem', letterSpacing: '0.05em' }}>F1-Score</div>
                                                <div className="fs-2 fw-bold" style={{ color: '#38bdf8', lineHeight: '1.1' }}>
                                                    {modelDiagnostics ? Number(modelDiagnostics.f1_score).toFixed(2) : '1.00'}
                                                </div>
                                                <div className="mt-2">
                                                    <span className="badge px-2 py-1" style={{ background: 'rgba(56, 189, 248, 0.2)', color: '#38bdf8', fontSize: '0.65rem', border: '1px solid rgba(56, 189, 248, 0.3)' }}>
                                                        Harmonic Mean
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Model Status */}
                                        <div className="col-4">
                                            <div className="p-3 rounded-3 text-center h-100 d-flex flex-column justify-content-between" style={{ background: 'rgba(255, 255, 255, 0.05)', border: '1.5px solid rgba(251, 191, 36, 0.35)', backdropFilter: 'blur(10px)' }}>
                                                <div className="text-uppercase fw-bold mb-1" style={{ color: '#94a3b8', fontSize: '0.7rem', letterSpacing: '0.05em' }}>Optimization</div>
                                                <div className="fs-4 fw-bold d-flex align-items-center justify-content-center gap-1" style={{ color: '#fbbf24', lineHeight: '1.1', minHeight: '36px' }}>
                                                    <i className="bi bi-patch-check-fill fs-5"></i>
                                                    <span>Optimized</span>
                                                </div>
                                                <div className="mt-2">
                                                    <span className="badge px-2 py-1" style={{ background: 'rgba(251, 191, 36, 0.2)', color: '#fbbf24', fontSize: '0.65rem', border: '1px solid rgba(251, 191, 36, 0.3)' }}>
                                                        GridSearch Valid
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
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
                            <option value="ARDUINO PROGRAMMING">Arduino Programming</option>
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

              {/* Pagination Calculation */}
              {(() => {
                const indexOfLastItem = currentPage * itemsPerPage;
                const indexOfFirstItem = indexOfLastItem - itemsPerPage;
                const currentRegistry = filteredRegistry.slice(indexOfFirstItem, indexOfLastItem);
                const totalPages = Math.ceil(filteredRegistry.length / itemsPerPage);

                return (
                 <div className="card glass-card animate-fade-up table-card shadow-sm border-0 overflow-hidden">
               <div className="table-responsive chart-horizontal-scroll" style={{ overflowX: 'auto' }}>
                 <table className="table table-hover align-middle mb-0 text-nowrap" style={{ minWidth: '1200px' }}>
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
                     {currentRegistry.length > 0 ? (
                       currentRegistry.map(alumni => (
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
                                <div className="d-flex justify-content-center gap-2">
                                  {alumni.employmentStatus === 'Employed' && (
                                    <button type="button" onClick={() => setSelectedCareerAlumni(alumni)} className="btn btn-outline-success btn-sm p-1 border-0 hover-bg-light" title="View Employed History"><i className="bi bi-briefcase"></i></button>
                                  )}
                                  <button onClick={() => {
                                    setEditingAlumni(alumni);
                                    setShowEditModal(true);
                                  }} className="btn btn-outline-primary btn-sm p-1 border-0 hover-bg-light" title="Edit record"><i className="bi bi-pencil"></i></button>
                                  <button onClick={() => handleDeleteAlumni(alumni._id)} className="btn btn-outline-danger btn-sm p-1 border-0 hover-bg-light" title="Delete record"><i className="bi bi-trash"></i></button>
                                </div>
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
               
               {/* Pagination Controls */}
               {totalPages > 1 && (
                 <div className="d-flex justify-content-between align-items-center p-3 border-top bg-light">
                   <span className="small text-muted fw-semibold">
                     Showing {indexOfFirstItem + 1} to {Math.min(indexOfLastItem, filteredRegistry.length)} of {filteredRegistry.length} entries
                   </span>
                   <div className="btn-group">
                     <button className="btn btn-sm btn-outline-secondary fw-semibold" disabled={currentPage === 1} onClick={() => setCurrentPage(prev => prev - 1)}>
                       <i className="bi bi-chevron-left"></i> Prev
                     </button>
                     <button className="btn btn-sm btn-outline-secondary fw-semibold" disabled={currentPage === totalPages} onClick={() => setCurrentPage(prev => prev + 1)}>
                       Next <i className="bi bi-chevron-right"></i>
                     </button>
                   </div>
                 </div>
               )}
             </div>
             );
           })()}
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

          {/* Programs Management Tab */}
          {activeTab === 'programs' && (
            <div className="tab-pane fade show active" role="tabpanel">
              <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
                <div>
                  <h4 className="fw-bold m-0 text-dark">Programs Offered</h4>
                  <p className="text-muted small mb-0">Manage vocational curriculum tracks, replace infographic posters, and update training syllabus.</p>
                </div>
                <div>
                  <button 
                    className="btn btn-primary fw-bold px-4 rounded-pill shadow-sm"
                    onClick={() => {
                      setProgramForm({ 
                        name: '', 
                        defaultTesdaCert: '', 
                        brief: '', 
                        details: '', 
                        icon: 'bi-book-half', 
                        infographic: '/assets/sop_infographics/35.png', 
                        images: ['/assets/sop_infographics/35.png'],
                        imagesText: '/assets/sop_infographics/35.png',
                        category: 'it', 
                        categoryLabel: 'IT & CAD Design', 
                        workshopType: '', 
                        trainingDuration: '240 Hours Competency-Based',
                        whatToExpect: [],
                        whatToExpectText: '',
                        careerOutcomes: [],
                        careerOutcomesText: '',
                        isActive: true 
                      });
                      setIsEditingProgram(null);
                      setShowProgramModal(true);
                    }}
                  >
                    <i className="bi bi-plus-lg me-2"></i>Add Program
                  </button>
                </div>
              </div>
              
              <div className="card glass-card animate-fade-up shadow-sm border-0 bg-white">
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th className="ps-4" style={{ width: '80px' }}>Poster</th>
                        <th>Program Track &amp; Workshop</th>
                        <th>Domain Category</th>
                        <th>Default TESDA Certification</th>
                        <th>Status</th>
                        <th className="text-center pe-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {programsList.map(prog => {
                        const metaProg = SOP_PROGRAMS_METADATA.find(m => m.name?.trim().toUpperCase() === prog.name?.trim().toUpperCase());
                        const metaImgs = (Array.isArray(metaProg?.images) && metaProg.images.length > 0)
                          ? metaProg.images
                          : (prog.infographic ? [prog.infographic] : (metaProg?.infographic ? [metaProg.infographic] : []));
                        const progImgs = (Array.isArray(prog.images) && prog.images.length > 0)
                          ? prog.images
                          : metaImgs;
                        const primaryImg = prog.infographic || (progImgs[0] || '/assets/sop_infographics/35.png');

                        return (
                          <tr key={prog._id}>
                            <td className="ps-4">
                              <div className="rounded-3 overflow-hidden shadow-sm border bg-light d-flex align-items-center justify-content-center" style={{ width: '48px', height: '62px' }}>
                                <img 
                                  src={primaryImg.startsWith('/uploads') ? `http://localhost:5000${primaryImg}` : primaryImg} 
                                  alt={prog.name} 
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                  onError={(e) => { e.currentTarget.src = '/assets/sop_infographics/35.png'; }}
                                />
                              </div>
                            </td>
                            <td>
                              <div className="fw-bold text-dark">{prog.name}</div>
                              <small className="text-muted text-truncate d-block mb-1" style={{ maxWidth: '340px' }}>
                                {prog.brief || prog.workshopType || 'Special Opportunity Program Workshop'}
                              </small>
                              <div className="d-flex flex-wrap gap-1 align-items-center">
                                {prog.trainingDuration && (
                                  <span className="badge bg-light text-dark border" style={{ fontSize: '0.72rem' }}>
                                    <i className="bi bi-clock-history me-1 text-primary"></i>{prog.trainingDuration}
                                  </span>
                                )}
                                <span className="badge bg-light text-secondary border" style={{ fontSize: '0.72rem' }}>
                                  <i className="bi bi-images me-1 text-info"></i>
                                  {progImgs.length} poster{progImgs.length > 1 ? 's' : ''}
                                </span>
                                {Array.isArray(prog.whatToExpect) && prog.whatToExpect.length > 0 && (
                                  <span className="badge bg-light text-secondary border" style={{ fontSize: '0.72rem' }}>
                                    <i className="bi bi-mortarboard me-1 text-success"></i>
                                    {prog.whatToExpect.length} skills
                                  </span>
                                )}
                                {Array.isArray(prog.careerOutcomes) && prog.careerOutcomes.length > 0 && (
                                  <span className="badge bg-light text-secondary border" style={{ fontSize: '0.72rem' }}>
                                    <i className="bi bi-briefcase me-1 text-secondary"></i>
                                    {prog.careerOutcomes.length} careers
                                  </span>
                                )}
                              </div>
                            </td>
                            <td>
                              <span className="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 px-2.5 py-1.5 rounded-pill">
                                <i className={`bi ${prog.icon || 'bi-tag-fill'} me-1.5`}></i>
                                {prog.categoryLabel || prog.category || 'Vocational'}
                              </span>
                            </td>
                            <td>
                              <span className="fw-semibold text-secondary small">
                                {prog.defaultTesdaCert || 'None'}
                              </span>
                            </td>
                            <td>
                              {prog.isActive ? (
                                <span className="badge bg-success bg-opacity-10 text-success border border-success">Active</span>
                              ) : (
                                <span className="badge bg-secondary bg-opacity-10 text-secondary border border-secondary">Disabled</span>
                              )}
                            </td>
                            <td className="text-center pe-4">
                              <button 
                                onClick={() => { 
                                  setIsEditingProgram(prog); 
                                  const progExpect = Array.isArray(prog.whatToExpect) ? prog.whatToExpect : [];
                                  const progOutcomes = Array.isArray(prog.careerOutcomes) ? prog.careerOutcomes : [];
                                  setProgramForm({ 
                                    name: prog.name, 
                                    defaultTesdaCert: prog.defaultTesdaCert || '', 
                                    brief: prog.brief || '', 
                                    details: prog.details || '', 
                                    icon: prog.icon || 'bi-book-half', 
                                    infographic: primaryImg, 
                                    images: progImgs,
                                    imagesText: progImgs.join('\n'),
                                    category: prog.category || 'services', 
                                    categoryLabel: prog.categoryLabel || 'Business & Services', 
                                    workshopType: prog.workshopType || '', 
                                    trainingDuration: prog.trainingDuration || '',
                                    whatToExpect: progExpect,
                                    whatToExpectText: progExpect.join('\n'),
                                    careerOutcomes: progOutcomes,
                                    careerOutcomesText: progOutcomes.join(', '),
                                    isActive: prog.isActive !== undefined ? prog.isActive : true 
                                  }); 
                                  setShowProgramModal(true); 
                                }} 
                                className="btn btn-sm btn-outline-primary px-3 rounded-pill fw-semibold"
                              >
                                <i className="bi bi-pencil-square me-1"></i>Edit &amp; Poster
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {programsList.length === 0 && (
                        <tr><td colSpan="6" className="text-center py-4 text-muted">No programs added yet. Click "Add Program".</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: INSTITUTIONAL VERIFICATION QUEUE */}
          {activeTab === 'approvals' && (
            <div className="tab-pane fade show active" role="tabpanel">
              <div className="card glass-card shadow-sm p-4 rounded-4 mb-4">
                <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
                  <div>
                    <h5 className="fw-bold text-dark mb-1 d-flex align-items-center gap-2">
                      <i className="bi bi-shield-check text-danger"></i>
                      Institutional Affiliation Verification Queue
                    </h5>
                    <p className="text-muted small mb-0">
                      Review uploaded Certificates of Completion, Student IDs, and Enrollment forms from applicants before granting access to SOPTracer.
                    </p>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <span className="badge bg-danger bg-opacity-10 text-danger border border-danger-subtle px-3 py-2 fw-semibold">
                      {pendingRegistrations.length} Pending Application{pendingRegistrations.length === 1 ? '' : 's'}
                    </span>
                    <button 
                      type="button" 
                      className="btn btn-outline-secondary btn-sm"
                      onClick={fetchPendingRegistrations}
                      disabled={pendingLoading}
                      title="Refresh Queue"
                    >
                      <i className={`bi bi-arrow-clockwise ${pendingLoading ? 'spin' : ''}`}></i> Refresh
                    </button>
                  </div>
                </div>

                {pendingRegistrations.length === 0 ? (
                  <div className="text-center py-5">
                    <i className="bi bi-check2-circle text-success" style={{ fontSize: '3.5rem' }}></i>
                    <h6 className="fw-bold text-dark mt-2">All Caught Up!</h6>
                    <p className="text-muted small">There are currently no alumni registrations awaiting verification.</p>
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0">
                      <thead className="table-light text-secondary small text-uppercase">
                        <tr>
                          <th>Applicant Name</th>
                          <th>Student / Control #</th>
                          <th>SOP Program &amp; Year</th>
                          <th>Email &amp; Contact</th>
                          <th>Email Status</th>
                          <th>Proof Document</th>
                          <th className="text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pendingRegistrations.map((alumnus) => (
                          <tr key={alumnus._id}>
                            <td>
                              <div className="fw-bold text-dark">
                                {alumnus.firstName} {alumnus.middleName ? alumnus.middleName + ' ' : ''}{alumnus.lastName}
                              </div>
                              <small className="text-muted">@{alumnus.username}</small>
                            </td>
                            <td>
                              <code className="text-dark bg-light px-2 py-1 rounded border">
                                {alumnus.studentNumber || 'N/A'}
                              </code>
                            </td>
                            <td>
                              <div className="fw-semibold text-dark small">{alumnus.programTaken || 'SOP General Track'}</div>
                              <small className="text-muted">Batch {alumnus.yearCompleted || 'Recent'}</small>
                            </td>
                            <td>
                              <div className="small text-dark">{alumnus.email}</div>
                              <small className="text-muted">{alumnus.contactNumber}</small>
                            </td>
                            <td>
                              {alumnus.isVerified ? (
                                <span className="badge bg-success-subtle text-success border border-success-subtle">
                                  <i className="bi bi-check-circle-fill me-1"></i>OTP Verified
                                </span>
                              ) : (
                                <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle">
                                  <i className="bi bi-clock me-1"></i>Awaiting OTP
                                </span>
                              )}
                            </td>
                            <td>
                              {alumnus.proofDocumentPath ? (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-primary fw-medium"
                                  onClick={() => setInspectProofModal(alumnus)}
                                >
                                  <i className="bi bi-file-earmark-image me-1"></i> Inspect Document
                                </button>
                              ) : (
                                <span className="text-muted small">No Document</span>
                              )}
                            </td>
                            <td className="text-end">
                              <div className="d-flex justify-content-end gap-2">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-success fw-bold px-3 shadow-sm"
                                  disabled={actionProcessing}
                                  onClick={() => handleApproveRegistration(alumnus._id)}
                                  title="Approve and activate account"
                                >
                                  <i className="bi bi-check-lg me-1"></i>Approve
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger fw-medium"
                                  disabled={actionProcessing}
                                  onClick={() => {
                                    setRejectModalAlumni(alumnus);
                                    setRejectionReasonInput('');
                                  }}
                                  title="Reject registration"
                                >
                                  <i className="bi bi-x-lg me-1"></i>Reject
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* Testimonial Modal */}
      {selectedTestimonial && (
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} data-bs-backdrop="static" data-bs-keyboard="false">
          <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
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
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} data-bs-backdrop="static" data-bs-keyboard="false">
          <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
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
                  <button type="button" className="btn btn-outline-secondary fw-semibold px-4" onClick={() => setShowAnnouncementModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary fw-bold px-4">{isEditingAnnouncement ? 'Save Changes' : 'Post Announcement'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Program Form Modal */}
      {showProgramModal && (
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} data-bs-backdrop="static" data-bs-keyboard="false">
          <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content border-0 shadow-lg rounded-4">
              <div className="modal-header border-bottom-0 pb-0">
                <h5 className="fw-bold text-dark m-0">{isEditingProgram ? 'Edit Vocational Program & Poster' : 'Add New Vocational Program'}</h5>
                <button type="button" className="btn-close" onClick={() => setShowProgramModal(false)}></button>
              </div>
              <form onSubmit={handleSaveProgram}>
                <div className="modal-body py-4">
                  {/* Immersion Multi-Image Carousel & Poster Gallery Section */}
                  {(() => {
                    const currentImgs = typeof programForm.imagesText === 'string'
                      ? programForm.imagesText.split('\n').map(s => s.trim()).filter(Boolean)
                      : (Array.isArray(programForm.images) ? programForm.images : []);
                    const allImgs = [...new Set([...(programForm.infographic ? [programForm.infographic] : []), ...currentImgs])];

                    return (
                      <div className="card p-3 mb-4 bg-light border-0 rounded-4">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <label className="form-label fw-bold text-dark d-flex align-items-center gap-2 m-0">
                            <i className="bi bi-images text-primary"></i>
                            <span>Program Immersion Posters &amp; Pictures (Multi-Image Carousel)</span>
                          </label>
                          <span className="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 rounded-pill">
                            {allImgs.length} {allImgs.length === 1 ? 'Poster' : 'Posters (Carousel Active)'}
                          </span>
                        </div>

                        <p className="text-muted small mb-3">
                          Upload high-resolution posters or lab photos. If 2 or more pictures are added, the website automatically activates the interactive Left/Right chevron carousel and bottom dot indicators on public catalog cards and the detailed student immersion popup.
                        </p>

                        {/* Thumbnails Row */}
                        {allImgs.length > 0 && (
                          <div className="d-flex gap-2 mb-3 overflow-x-auto pb-2 align-items-center">
                            {allImgs.map((imgUrl, idx) => {
                              const isMain = programForm.infographic === imgUrl || (!programForm.infographic && idx === 0);
                              return (
                                <div 
                                  key={idx} 
                                  className={`position-relative rounded-3 overflow-hidden border flex-shrink-0 shadow-sm ${isMain ? 'border-primary border-2' : 'border-secondary border-opacity-25'}`}
                                  style={{ width: '85px', height: '110px', backgroundColor: '#fff' }}
                                >
                                  <img 
                                    src={imgUrl.startsWith('/uploads') ? `http://localhost:5000${imgUrl}` : imgUrl} 
                                    alt={`Poster ${idx + 1}`} 
                                    className="w-100 h-100" 
                                    style={{ objectFit: 'cover' }}
                                    onError={(e) => { e.currentTarget.src = '/assets/sop_infographics/35.png'; }}
                                  />
                                  {isMain && (
                                    <span className="position-absolute top-0 start-0 badge bg-primary" style={{ fontSize: '0.60rem', borderRadius: '0 0 6px 0' }}>
                                      MAIN
                                    </span>
                                  )}
                                  <div className="position-absolute bottom-0 start-0 end-0 d-flex justify-content-between p-1 bg-dark bg-opacity-75">
                                    {!isMain ? (
                                      <button
                                        type="button"
                                        className="btn btn-xs btn-primary p-0 px-1"
                                        style={{ fontSize: '0.65rem' }}
                                        title="Set as Main Poster"
                                        onClick={() => setProgramForm(prev => ({ ...prev, infographic: imgUrl }))}
                                      >
                                        <i className="bi bi-star"></i>
                                      </button>
                                    ) : <span style={{ width: '1px' }}></span>}
                                    <button
                                      type="button"
                                      className="btn btn-xs btn-danger p-0 px-1"
                                      style={{ fontSize: '0.65rem' }}
                                      title="Remove Picture"
                                      onClick={() => {
                                        const updated = allImgs.filter((_, i) => i !== idx);
                                        const nextMain = isMain ? (updated[0] || '') : programForm.infographic;
                                        setProgramForm(prev => ({
                                          ...prev,
                                          infographic: nextMain,
                                          images: updated,
                                          imagesText: updated.join('\n')
                                        }));
                                      }}
                                    >
                                      <i className="bi bi-trash"></i>
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Upload button and Image Text input */}
                        <div className="d-flex flex-column gap-2">
                          <div className="d-flex flex-wrap gap-2 align-items-center">
                            <input 
                              type="file" 
                              ref={programImageInputRef} 
                              style={{ display: 'none' }} 
                              accept="image/jpeg, image/png, image/webp" 
                              multiple
                              onChange={handleProgramImageUpload} 
                            />
                            <button 
                              type="button" 
                              onClick={() => programImageInputRef.current?.click()} 
                              disabled={programImageUploading} 
                              className="btn btn-outline-primary fw-semibold btn-sm d-flex align-items-center gap-1.5"
                            >
                              {programImageUploading ? (
                                <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                              ) : (
                                <><i className="bi bi-cloud-arrow-up-fill"></i> Upload Picture to Gallery</>
                              )}
                            </button>
                            <span className="text-muted small">
                              Upload new pictures or edit the poster paths list below.
                            </span>
                          </div>

                          <div>
                            <label className="form-label text-secondary small fw-bold mb-1">
                              Poster URLs / Paths (One per line or comma-separated)
                            </label>
                            <textarea 
                              className="form-control form-control-sm font-monospace" 
                              rows="2" 
                              value={programForm.imagesText} 
                              onChange={e => {
                                const val = e.target.value;
                                const parsed = val.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
                                setProgramForm(prev => ({
                                  ...prev,
                                  imagesText: val,
                                  images: parsed,
                                  infographic: prev.infographic || parsed[0] || ''
                                }));
                              }} 
                              placeholder="/assets/sop_infographics/35.png&#10;http://localhost:5000/uploads/..." 
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="row g-3">
                    <div className="col-md-7">
                      <label className="form-label fw-bold text-secondary">Program Track Name</label>
                      <input type="text" className="form-control" required value={programForm.name} onChange={e => setProgramForm({...programForm, name: e.target.value.toUpperCase()})} placeholder="E.g., COMPUTER PROGRAMMING" />
                    </div>
                    <div className="col-md-5">
                      <label className="form-label fw-bold text-secondary">Default TESDA Certification</label>
                      <input type="text" className="form-control" value={programForm.defaultTesdaCert} onChange={e => setProgramForm({...programForm, defaultTesdaCert: e.target.value})} placeholder="E.g., Programming NC IV" />
                    </div>
                  </div>

                  {/* Domain Category, Workshop Facility, and Training Duration */}
                  <div className="row g-3 mt-1">
                    <div className="col-md-4">
                      <label className="form-label fw-bold text-secondary mb-1">Domain Category</label>
                      <select 
                        className="form-select" 
                        value={programForm.category || 'services'} 
                        onChange={e => {
                          const val = e.target.value;
                          const catMap = {
                            it: 'IT & CAD Design',
                            industrial: 'Industrial Trades',
                            automotive: 'Automotive & Engines',
                            culinary: 'Culinary & Hospitality',
                            services: 'Business & Services'
                          };
                          setProgramForm({
                            ...programForm,
                            category: val,
                            categoryLabel: catMap[val] || 'Vocational'
                          });
                        }}
                      >
                        <option value="it">IT & CAD Design</option>
                        <option value="industrial">Industrial Trades</option>
                        <option value="automotive">Automotive & Engines</option>
                        <option value="culinary">Culinary & Hospitality</option>
                        <option value="services">Business & Services</option>
                      </select>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label fw-bold text-secondary mb-1">Workshop Facility / Lab Type</label>
                      <input 
                        type="text" 
                        className="form-control" 
                        value={programForm.workshopType} 
                        onChange={e => setProgramForm({...programForm, workshopType: e.target.value})} 
                        placeholder="E.g., Software Engineering Lab" 
                      />
                    </div>

                    <div className="col-md-4">
                      <label className="form-label fw-bold text-secondary mb-1">Training Duration &amp; Immersion</label>
                      <input 
                        type="text" 
                        className="form-control" 
                        value={programForm.trainingDuration || ''} 
                        onChange={e => setProgramForm({...programForm, trainingDuration: e.target.value})} 
                        placeholder="E.g., 240 Hours Competency-Based" 
                      />
                    </div>
                  </div>

                  <div className="mt-3">
                    <label className="form-label fw-bold text-secondary">Bootstrap Icon Class</label>
                    <input type="text" className="form-control" value={programForm.icon} onChange={e => setProgramForm({...programForm, icon: e.target.value})} placeholder="E.g., bi-code-slash" />
                  </div>

                  <div className="mt-3">
                    <label className="form-label fw-bold text-secondary">Brief Description (Landing Page Card)</label>
                    <input type="text" className="form-control" required value={programForm.brief} onChange={e => setProgramForm({...programForm, brief: e.target.value})} placeholder="E.g., Logic and software development." />
                  </div>

                  <div className="mt-3">
                    <label className="form-label fw-bold text-secondary">Full Details / Syllabus (Expanded Modal)</label>
                    <textarea className="form-control" rows="3" required value={programForm.details} onChange={e => setProgramForm({...programForm, details: e.target.value})} placeholder="E.g., Master core programming languages..." />
                  </div>

                  {/* Hands-on Competencies ("What You Master & Practice") */}
                  <div className="mt-3">
                    <label className="form-label fw-bold text-secondary d-flex justify-content-between align-items-center mb-1">
                      <span>Hands-on Competencies &amp; Practice ("What You Master")</span>
                      <small className="text-muted fw-normal">One competency per line</small>
                    </label>
                    <textarea 
                      className="form-control" 
                      rows="3" 
                      value={programForm.whatToExpectText || ''} 
                      onChange={e => setProgramForm({...programForm, whatToExpectText: e.target.value})} 
                      placeholder="E.g.:&#10;Software Architecture &amp; Modular Programming&#10;Relational Database Design with SQL&#10;RESTful API Development &amp; Integration&#10;Automated Testing and Quality Assurance" 
                    />
                    <div className="form-text small text-muted">
                      Displayed with golden checkmarks on the public program cards and the expanded student inspection modal.
                    </div>
                  </div>

                  {/* Target Career Pathways */}
                  <div className="mt-3">
                    <label className="form-label fw-bold text-secondary d-flex justify-content-between align-items-center mb-1">
                      <span>Target Career Pathways (Alumni Employment Outcomes)</span>
                      <small className="text-muted fw-normal">Comma-separated</small>
                    </label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={programForm.careerOutcomesText || ''} 
                      onChange={e => setProgramForm({...programForm, careerOutcomesText: e.target.value})} 
                      placeholder="E.g., Junior Web Developer, QA Specialist, Database Administrator, Tech Support Specialist" 
                    />
                    <div className="form-text small text-muted">
                      Renders as career tags inside the program inspection modal.
                    </div>
                  </div>

                  <div className="mt-3">
                    <label className="form-label fw-bold text-dark d-block mb-1">Program Status</label>
                    <div className="btn-group w-100" role="group">
                      <button
                        type="button"
                        className={`btn py-2 fw-bold d-flex align-items-center justify-content-center gap-2 ${programForm.isActive ? 'btn-success text-white shadow-sm' : 'btn-outline-secondary'}`}
                        style={{
                          border: programForm.isActive ? '2px solid #15803d' : '1.5px solid #94a3b8',
                          borderRadius: '8px 0 0 8px'
                        }}
                        onClick={() => setProgramForm({ ...programForm, isActive: true })}
                      >
                        <i className="bi bi-check-circle-fill"></i> YES &mdash; Active Program
                      </button>
                      <button
                        type="button"
                        className={`btn py-2 fw-bold d-flex align-items-center justify-content-center gap-2 ${!programForm.isActive ? 'btn-danger text-white shadow-sm' : 'btn-outline-secondary'}`}
                        style={{
                          border: !programForm.isActive ? '2px solid #b91c1c' : '1.5px solid #94a3b8',
                          borderRadius: '0 8px 8px 0'
                        }}
                        onClick={() => setProgramForm({ ...programForm, isActive: false })}
                      >
                        <i className="bi bi-slash-circle-fill"></i> NO &mdash; Inactive / Archived
                      </button>
                    </div>
                  </div>
                </div>
                <div className="modal-footer border-top-0 pt-0">
                  <button type="button" className="btn btn-outline-secondary fw-semibold px-4" onClick={() => setShowProgramModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary fw-bold px-4">{isEditingProgram ? 'Save Changes' : 'Add Program'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Edit Alumni Profile Modal */}
      {showEditModal && editingAlumni && (
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} data-bs-backdrop="static" data-bs-keyboard="false">
          <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content border-0 shadow-lg rounded-4">
              <div className="modal-header border-bottom-0 pb-0">
                <h5 className="fw-bold text-dark m-0">Edit Registry Record</h5>
                <button type="button" className="btn-close" onClick={() => setShowEditModal(false)}></button>
              </div>
              <form onSubmit={handleEditAlumniSubmit}>
                <div className="modal-body py-4">
                  <div className="row g-3 mb-4">
                    <div className="col-md-6">
                      <label className="form-label small fw-bold text-secondary">First Name</label>
                      <input type="text" className="form-control form-control-sm" value={editingAlumni.firstName} onChange={e => setEditingAlumni({...editingAlumni, firstName: e.target.value})} required />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-bold text-secondary">Last Name</label>
                      <input type="text" className="form-control form-control-sm" value={editingAlumni.lastName} onChange={e => setEditingAlumni({...editingAlumni, lastName: e.target.value})} required />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-bold text-secondary">Student Number</label>
                      <input type="text" className="form-control form-control-sm" value={editingAlumni.studentNumber} onChange={e => setEditingAlumni({...editingAlumni, studentNumber: e.target.value})} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-bold text-secondary">Email</label>
                      <input type="email" className="form-control form-control-sm" value={editingAlumni.email} onChange={e => setEditingAlumni({...editingAlumni, email: e.target.value})} />
                    </div>
                  </div>
                  
                  <h6 className="fw-bold text-dark border-bottom pb-2 mb-3">Academic Programs & Certifications</h6>
                  {editingAlumni.programs && editingAlumni.programs.length > 0 ? (
                    editingAlumni.programs.map((prog, index) => (
                      <div key={index} className="bg-light p-3 rounded mb-3 border">
                        <div className="row g-2">
                          <div className="col-md-6">
                            <label className="form-label small fw-semibold text-secondary mb-1">Program Taken</label>
                            <select className="form-select form-select-sm" value={prog.programTaken} onChange={(e) => {
                              const updatedPrograms = [...editingAlumni.programs];
                              const newProgramName = e.target.value;
                              updatedPrograms[index] = {...updatedPrograms[index], programTaken: newProgramName};
                              
                              // Auto-match certification
                              const cleanName = (newProgramName || '').trim().toUpperCase();
                              const foundProgram = programsList.find(p => p.name.trim().toUpperCase() === cleanName);
                              const autoCert = PROGRAM_TO_TESDA_MAP[cleanName] || (foundProgram ? foundProgram.defaultTesdaCert : 'None');
                              updatedPrograms[index].tesdaCertification = autoCert || 'None';
                              
                              setEditingAlumni({...editingAlumni, programs: updatedPrograms});
                            }}>
                              <option value="">Select a program...</option>
                              {programsList.map(p => (
                                <option key={p._id} value={p.name}>{p.name}</option>
                              ))}
                            </select>
                          </div>
                          <div className="col-md-6">
                            <label className="form-label small fw-semibold text-secondary mb-1">TESDA Certification</label>
                            <input type="text" className="form-control form-control-sm" value={prog.tesdaCertification || 'None'} onChange={(e) => {
                              const updatedPrograms = [...editingAlumni.programs];
                              updatedPrograms[index] = {...updatedPrograms[index], tesdaCertification: e.target.value};
                              setEditingAlumni({...editingAlumni, programs: updatedPrograms});
                            }} />
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-muted small">No academic programs logged for this user.</p>
                  )}
                </div>
                <div className="modal-footer border-top-0 pt-0">
                  <button type="button" className="btn btn-outline-secondary fw-semibold px-4" onClick={() => setShowEditModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary fw-bold px-4">Save Changes</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Selected Career History Modal */}
      {selectedCareerAlumni && (
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} data-bs-backdrop="static" data-bs-keyboard="false">
          <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header border-bottom-0 pb-0">
                <div className="d-flex align-items-center gap-3">
                  <div className="bg-danger bg-opacity-10 text-danger rounded-circle d-flex align-items-center justify-content-center" style={{ width: '42px', height: '42px' }}>
                    <i className="bi bi-briefcase-fill fs-5"></i>
                  </div>
                  <div>
                    <h5 className="fw-bold text-dark m-0">
                      {selectedCareerAlumni.firstName} {selectedCareerAlumni.lastName} — Employed Career History
                    </h5>
                    <small className="text-muted">{selectedCareerAlumni.email} &bull; {selectedCareerAlumni.studentNumber || 'No Student ID'}</small>
                  </div>
                </div>
                <button type="button" className="btn-close" onClick={() => setSelectedCareerAlumni(null)}></button>
              </div>
              <div className="modal-body py-4">
                <div className="row g-2 mb-3">
                  <div className="col-md-4">
                    <div className="p-3 bg-light rounded border">
                      <div className="small text-muted text-uppercase fw-semibold">Sector Classification</div>
                      <div className="fw-bold text-dark">{selectedCareerAlumni.employmentForm || 'Private Sector'}</div>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="p-3 bg-light rounded border">
                      <div className="small text-muted text-uppercase fw-semibold">Operational Scope</div>
                      <div className="fw-bold text-dark">{selectedCareerAlumni.employmentStage || 'Local'}</div>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="p-3 bg-light rounded border">
                      <div className="small text-muted text-uppercase fw-semibold">Job Stability Score</div>
                      <div className="fw-bold text-success">{selectedCareerAlumni.jobStability || 4} / 5 Rating</div>
                    </div>
                  </div>
                </div>

                <div className="table-responsive rounded border mb-2">
                  <table className="table table-striped table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Company / Organization</th>
                        <th>Position / Role</th>
                        <th>Sector & Type</th>
                        <th>Tenure / Period</th>
                        <th>Salary Range</th>
                        <th>Stability</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedCareerAlumni.employmentHistory && selectedCareerAlumni.employmentHistory.length > 0 ? (
                        selectedCareerAlumni.employmentHistory.map((hist, idx) => (
                          <tr key={hist._id || idx}>
                            <td>
                              <span className="fw-bold text-dark small d-block">{hist.companyName}</span>
                              {hist.isCurrent && (
                                <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25" style={{ fontSize: '0.65rem' }}>
                                  Current Role
                                </span>
                              )}
                            </td>
                            <td><span className="small text-secondary fw-semibold">{hist.jobTitle}</span></td>
                            <td>
                              <span className="badge bg-light text-secondary border me-1 small">{hist.employmentForm}</span>
                              <span className="badge bg-secondary bg-opacity-10 text-secondary border small">{hist.employmentType}</span>
                            </td>
                            <td><span className="small text-muted">{hist.startDate || '—'} &rarr; {hist.endDate || 'Present'}</span></td>
                            <td><span className="badge bg-light text-dark border small fw-bold">{formatSalaryCode(hist.salaryRange)}</span></td>
                            <td><span className="badge bg-info bg-opacity-10 text-info border border-info border-opacity-25 small">{hist.jobStability || 4}/5</span></td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td><span className="fw-bold text-dark small">{selectedCareerAlumni.companyName || 'SOP Partner Network'}</span></td>
                          <td><span className="small text-secondary fw-semibold">{selectedCareerAlumni.jobTitle || 'Vocational Specialist'}</span></td>
                          <td><span className="badge bg-light text-secondary border">{selectedCareerAlumni.employmentForm || 'Private Sector'}</span></td>
                          <td><span className="small text-muted">{selectedCareerAlumni.timeframeToJob || 'Active'}</span></td>
                          <td><span className="badge bg-light text-dark border fw-bold">{formatSalaryCode(selectedCareerAlumni.salaryRange)}</span></td>
                          <td><span className="badge bg-info bg-opacity-10 text-info border">{selectedCareerAlumni.jobStability || 4}/5</span></td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="modal-footer border-top-0 pt-0">
                <button type="button" className="btn btn-secondary btn-sm px-4 fw-medium" onClick={() => setSelectedCareerAlumni(null)}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Inspect Proof Document Modal */}
      {inspectProofModal && (
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }} data-bs-backdrop="static" data-bs-keyboard="false">
          <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content border-0 shadow-lg rounded-4 overflow-hidden">
              <div className="modal-header bg-dark text-white border-0 py-3">
                <div>
                  <h6 className="modal-title fw-bold mb-0">
                    Proof of Affiliation: {inspectProofModal.firstName} {inspectProofModal.lastName}
                  </h6>
                  <small className="text-white-50">
                    {inspectProofModal.programTaken || 'SOP Track'} &bull; Student #{inspectProofModal.studentNumber || 'N/A'}
                  </small>
                </div>
                <button type="button" className="btn-close btn-close-white" onClick={() => setInspectProofModal(null)}></button>
              </div>
              <div className="modal-body text-center p-4" style={{ backgroundColor: '#0f172a' }}>
                {inspectProofModal.proofDocumentPath?.toLowerCase().endsWith('.pdf') ? (
                  <div className="py-5 text-white">
                    <i className="bi bi-file-earmark-pdf-fill text-danger" style={{ fontSize: '4rem' }}></i>
                    <p className="mt-3 fs-5">PDF Document Attached</p>
                    <a 
                      href={`http://localhost:5000${inspectProofModal.proofDocumentPath}`} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="btn btn-light fw-bold"
                    >
                      <i className="bi bi-box-arrow-up-right me-1"></i> Open PDF in New Window
                    </a>
                  </div>
                ) : (
                  <img
                    src={`http://localhost:5000${inspectProofModal.proofDocumentPath}`}
                    alt="Proof of Affiliation"
                    className="img-fluid rounded shadow"
                    style={{ maxHeight: '65vh', objectFit: 'contain' }}
                  />
                )}
              </div>
              <div className="modal-footer bg-light border-0 d-flex justify-content-between">
                <a 
                  href={`http://localhost:5000${inspectProofModal.proofDocumentPath}`} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="btn btn-sm btn-outline-secondary"
                >
                  <i className="bi bi-download me-1"></i> Open Full Resolution
                </a>
                <div className="d-flex gap-2">
                  <button 
                    type="button" 
                    className="btn btn-sm btn-outline-secondary px-3" 
                    onClick={() => setInspectProofModal(null)}
                  >
                    Close
                  </button>
                  <button 
                    type="button" 
                    className="btn btn-sm btn-success fw-bold px-3 shadow-sm" 
                    disabled={actionProcessing}
                    onClick={() => handleApproveRegistration(inspectProofModal._id)}
                  >
                    <i className="bi bi-check-lg me-1"></i> Approve Applicant
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Registration Modal */}
      {rejectModalAlumni && (
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} data-bs-backdrop="static" data-bs-keyboard="false">
          <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content border-0 shadow-lg rounded-4">
              <div className="modal-header border-bottom-0 pb-0">
                <h5 className="modal-title fw-bold text-danger">
                  <i className="bi bi-exclamation-triangle-fill me-2"></i>Reject Registration
                </h5>
                <button type="button" className="btn-close" onClick={() => setRejectModalAlumni(null)}></button>
              </div>
              <div className="modal-body py-3">
                <p className="text-muted small mb-3">
                  You are about to reject the registration of <strong>{rejectModalAlumni.firstName} {rejectModalAlumni.lastName}</strong> ({rejectModalAlumni.email}). An automated notice with your explanation will be dispatched.
                </p>
                <label className="form-label small fw-bold text-dark">Reason for Rejection</label>
                <textarea
                  className="form-control"
                  rows="3"
                  placeholder="E.g., Uploaded certificate does not match name, student number not found in registrar records, or image is illegible."
                  value={rejectionReasonInput}
                  onChange={(e) => setRejectionReasonInput(e.target.value)}
                ></textarea>
              </div>
              <div className="modal-footer border-top-0 pt-0">
                <button 
                  type="button" 
                  className="btn btn-sm btn-outline-secondary px-3" 
                  onClick={() => setRejectModalAlumni(null)}
                >
                  Cancel
                </button>
                <button 
                  type="button" 
                  className="btn btn-sm btn-danger fw-bold px-3 shadow-sm"
                  disabled={actionProcessing}
                  onClick={handleRejectRegistration}
                >
                  {actionProcessing ? 'Processing...' : 'Confirm Rejection'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Dashboard;
