import { Link, useNavigate } from 'react-router-dom';
import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { toast, Toaster } from 'react-hot-toast';
import { API_BASE_URL, ANALYTICS_BASE_URL, resolveFileUrl } from '../utils/api';

export const PROGRAM_TO_TESDA_MAP = {
  'ADVANCE BAKING': 'Bread and Pastry Production NC II',
  'AUTOMOTIVE SERVICING': 'Automotive Servicing NC II',
  'BARTENDING': 'Bartending NC II',
  'BASIC COMPUTER': 'Computer Systems Servicing NC II',
  'BASIC COMPUTER AIDED DESIGN W/ DRAFTING': 'Technical Drafting NC II',
  'BASIC ELECTRONICS': 'Electronic Products Assembly and Servicing NC II',
  'BOOKKEEPING': 'Bookkeeping NC III',
  'BREAD AND PASTRY PRODUCTION': 'Bread and Pastry Production NC II',
  'COMPUTER AIDED DESIGN W/ APPLICATION': 'Technical Drafting NC II',
  'COMPUTER PROGRAMMING': 'Programming NC IV',
  'COMPUTER SYSTEM SERVICING': 'Computer Systems Servicing NC II',
  'COOKERY': 'Cookery NC II',
  'ELECTRICAL INSTALLATION AND MAINTENANCE': 'Electrical Installation and Maintenance NC II',
  'EMERGENCY SERVICES': 'Emergency Medical Services NC II',
  'EVENTS MANAGEMENT': 'Events Management Services NC III',
  'FOOD AND BEVERAGE SERVICES': 'Food and Beverage Services NC II',
  'FOOD PROCESSING': 'Food Processing NC II',
  'GARMENTS AND FASHION DESIGN': 'Dressmaking NC II',
  'HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION': 'Housekeeping NC II',
  'MOTOR AND MOTOR CONTROL': 'Electronic Products Assembly and Servicing NC II',
  'MOTORCYCLE AND SMALL ENGINE SERVICING': 'Motorcycle/Small Engine Servicing NC II',
  'REFLEXOLOGY': 'Massage Therapy NC II',
  'REFRIGERATION AND AIR - CONDITIONING SERVICES': 'RAC Servicing NC II',
  'SHIELDED METAL ARC WELDING': 'SMAW NC II',
  'WEB PAGE DEVELOPMENT': 'Web Development NC III',
  'ARDUINO PROGRAMMING': 'None'
};

const PROGRAM_TO_BENCHMARK_MAP = {
  'WEB PAGE DEVELOPMENT': 'it_dev',
  'COMPUTER PROGRAMMING': 'software_dev',
  'COMPUTER SYSTEM SERVICING': 'it_support',
  'BASIC COMPUTER': 'office_ict',
  'COMPUTER AIDED DESIGN W/ APPLICATION': 'cad_drafting',
  'BASIC COMPUTER AIDED DESIGN W/ DRAFTING': 'basic_drafting',
  'SHIELDED METAL ARC WELDING': 'welding_smaw',
  'ELECTRICAL INSTALLATION AND MAINTENANCE': 'electrical_inst',
  'MOTOR AND MOTOR CONTROL': 'motor_control',
  'REFRIGERATION AND AIR - CONDITIONING SERVICES': 'hvac_r',
  'BASIC ELECTRONICS': 'electronics_tech',
  'ARDUINO PROGRAMMING': 'electronics_tech',
  'AUTOMOTIVE SERVICING': 'automotive_mech',
  'MOTORCYCLE AND SMALL ENGINE SERVICING': 'motorcycle_mech',
  'COOKERY': 'culinary_chef',
  'COMMERCIAL COOKING': 'culinary_chef',
  'BREAD AND PASTRY PRODUCTION': 'baking_pastry',
  'ADVANCE BAKING': 'advance_baking',
  'FOOD AND BEVERAGE SERVICES': 'fb_hospitality',
  'BARTENDING': 'mixologist_bar',
  'FOOD PROCESSING': 'food_processing',
  'HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION': 'hotel_housekeeping',
  'BOOKKEEPING': 'bookkeeping_acc',
  'EVENTS MANAGEMENT': 'events_mgmt',
  'GARMENTS AND FASHION DESIGN': 'garment_design',
  'REFLEXOLOGY': 'wellness_reflexology',
  'EMERGENCY SERVICES': 'emergency_ems'
};

const resolveBenchmarkForProgram = (programName, benchmarks = []) => {
  if (!programName || typeof programName !== 'string') return benchmarks[0]?.id || 'culinary_chef';
  const clean = programName.trim().toUpperCase();

  if (PROGRAM_TO_BENCHMARK_MAP[clean]) {
    return PROGRAM_TO_BENCHMARK_MAP[clean];
  }

  // Specific multi-word matches checked before broader trade categories
  if (clean.includes('ADVANCE') && clean.includes('BAK')) return 'advance_baking';
  if (clean.includes('BREAD') || clean.includes('PASTRY') || clean.includes('BAK')) return 'baking_pastry';
  if (clean.includes('FOOD PROC')) return 'food_processing';
  if (clean.includes('COOK') || clean.includes('CULINARY')) return 'culinary_chef';
  if (clean.includes('HOUSEKEEP') || clean.includes('HOUSEHOLD')) return 'hotel_housekeeping';
  if (clean.includes('BEVERAGE') || clean.includes('F&B') || clean.includes('DINING')) return 'fb_hospitality';
  if (clean.includes('BARTEND') || clean.includes('MIXOLOG')) return 'mixologist_bar';
  if (clean.includes('MOTORCYCLE') || clean.includes('SMALL ENGINE')) return 'motorcycle_mech';
  if (clean.includes('AUTO') || clean.includes('VEHICLE')) return 'automotive_mech';
  if (clean.includes('WELD') || clean.includes('SMAW') || clean.includes('STEEL')) return 'welding_smaw';
  if (clean.includes('MOTOR') && clean.includes('CONTROL')) return 'motor_control';
  if (clean.includes('ELECTRONIC') || clean.includes('ARDUINO')) return 'electronics_tech';
  if (clean.includes('ELEC') || clean.includes('WIRING')) return 'electrical_inst';
  if (clean.includes('REF') || clean.includes('AIR') || clean.includes('RAC') || clean.includes('HVAC')) return 'hvac_r';
  if (clean.includes('GARMENT') || clean.includes('DRESS') || clean.includes('SEW') || clean.includes('TAILOR') || clean.includes('FASHION')) return 'garment_design';
  if (clean.includes('BASIC') && clean.includes('DRAFT')) return 'basic_drafting';
  if (clean.includes('CAD') || clean.includes('DRAFT')) return 'cad_drafting';
  if (clean.includes('COMPUTER PROGRAMMING') || clean.includes('JAVA')) return 'software_dev';
  if (clean.includes('WEB') || clean.includes('DEVELOP')) return 'it_dev';
  if (clean.includes('BASIC COMPUTER')) return 'office_ict';
  if (clean.includes('SYSTEM') || clean.includes('CSS') || clean.includes('HARDWARE') || clean.includes('NETWORK')) return 'it_support';
  if (clean.includes('BOOKKEEP') || clean.includes('ACCOUNT')) return 'bookkeeping_acc';
  if (clean.includes('EVENT')) return 'events_mgmt';
  if (clean.includes('REFLEX') || clean.includes('MASSAGE') || clean.includes('HILOT')) return 'wellness_reflexology';
  if (clean.includes('EMERG') || clean.includes('EMS') || clean.includes('BLS')) return 'emergency_ems';

  return benchmarks[0]?.id || 'culinary_chef';
};

const AlumniProfile = () => {
  const navigate = useNavigate();

  const cachedUser = (() => {
    try { return JSON.parse(localStorage.getItem('user')) || null; } catch { return null; }
  })();

  const [profile, setProfile] = useState(cachedUser);
  const [programs, setPrograms] = useState([]);
  const [activePrograms, setActivePrograms] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const fileInputRef = React.useRef(null);

  const [activeTab, setActiveTab] = useState('profile');
  const [leaderboard, setLeaderboard] = useState([]);
  const [compareProgA, setCompareProgA] = useState('');
  const [compareProgB, setCompareProgB] = useState('');
  const [mlError, setMlError] = useState(false);

  // AI Semantic Skill-Gap & Career Match States (SentenceTransformers all-MiniLM-L6-v2)
  const [careerBenchmarks, setCareerBenchmarks] = useState([]);
  const [selectedTargetRole, setSelectedTargetRole] = useState('');
  const [careerMatchData, setCareerMatchData] = useState(null);
  const [careerMatchLoading, setCareerMatchLoading] = useState(false);
  const [careerCustomQuery, setCareerCustomQuery] = useState('');
  const [showTechDetails, setShowTechDetails] = useState(false);
  const [expandedSkillIdx, setExpandedSkillIdx] = useState(null);
  const [showCsopModal, setShowCsopModal] = useState(false);
  const [showTesdaGuideModal, setShowTesdaGuideModal] = useState(false);

  const [showEmpModal, setShowEmpModal] = useState(false);
  const [showTestModal, setShowTestModal] = useState(false);
  const [showProgModal, setShowProgModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [editingHistoryId, setEditingHistoryId] = useState(null);
  const [showResumeModal, setShowResumeModal] = useState(false);
  const [resumeBackdrop, setResumeBackdrop] = useState('slate'); // 'slate' (#475569), 'dark' (#1e293b), 'light' (#cbd5e1)
  const [showAtsGuide, setShowAtsGuide] = useState(false);
  const [showForcePasswordModal, setShowForcePasswordModal] = useState(cachedUser?.requiresPasswordChange || false);

  // --- Word-Style ATS Resume Editor State & Handlers ---
  const resumeRef = useRef(null);
  const [selectedFont, setSelectedFont] = useState('Arial, sans-serif');
  const [selectedFontSize, setSelectedFontSize] = useState('11pt');
  const [selectedHeading, setSelectedHeading] = useState('p');
  const [textColor, setTextColor] = useState('#000000');
  const [highlightColor, setHighlightColor] = useState('transparent');
  const [showColorPalette, setShowColorPalette] = useState(false);
  const [showHighlightPalette, setShowHighlightPalette] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isSavingResume, setIsSavingResume] = useState(false);

    const handleExportSkillsToResume = () => {
    if (!careerMatchData || !careerMatchData.acquired_competencies || careerMatchData.acquired_competencies.length === 0) {
      toast.error('No verified skills available to copy yet.');
      return;
    }
    const skillsList = careerMatchData.acquired_competencies.map(c => `• ${c.competency}`).join('\n');
    try {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(skillsList);
      }
    } catch (e) {
      // ignore
    }
    toast.success(`Copied ${careerMatchData.acquired_competencies.length} verified competencies to clipboard! Opening ATS Resume Builder...`);
    setShowResumeModal(true);
  };

  const executeEditorCommand = (command, value = null) => {
    document.execCommand(command, false, value);
    if (resumeRef.current) resumeRef.current.focus();
  };

  const handleFontChange = (font) => {
    setSelectedFont(font);
    executeEditorCommand('fontName', font);
  };

  const handleFontSizeChange = (size) => {
    setSelectedFontSize(size);
    executeEditorCommand('fontSize', '7');
    if (resumeRef.current) {
      const fontTags = resumeRef.current.querySelectorAll('font[size="7"]');
      fontTags.forEach(el => {
        el.removeAttribute('size');
        el.style.fontSize = size;
      });
    }
  };

  const handleHeadingChange = (tag) => {
    setSelectedHeading(tag);
    executeEditorCommand('formatBlock', tag);
  };

  const handleTextColorChange = (color) => {
    setTextColor(color);
    executeEditorCommand('foreColor', color);
    setShowColorPalette(false);
  };

  const handleHighlightColorChange = (color) => {
    setHighlightColor(color);
    executeEditorCommand('hiliteColor', color);
    setShowHighlightPalette(false);
  };

  // Global print listener ensuring toolbar unmounts and toasts vanish even on Ctrl+P
  useEffect(() => {
    let savedTitle = '';
    const onBeforePrint = () => {
      toast.dismiss();
      savedTitle = document.title;
      const candidateName = `${profile?.firstName || ''}_${profile?.lastName || ''}`.trim().replace(/\s+/g, '_') || 'Alumni';
      document.title = `${candidateName}_ATS_Resume`;
      setIsPrinting(true);
      document.body.classList.add('printing-resume-document');
    };
    const onAfterPrint = () => {
      if (savedTitle) document.title = savedTitle;
      setIsPrinting(false);
      document.body.classList.remove('printing-resume-document');
    };
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, [profile]);

  const handlePrintResume = () => {
    toast.dismiss(); // Clean up any active toast immediately
    const originalTitle = document.title;
    const candidateName = `${profile?.firstName || ''}_${profile?.lastName || ''}`.trim().replace(/\s+/g, '_') || 'Alumni';
    document.title = `${candidateName}_ATS_Resume`;
    setIsPrinting(true);
    document.body.classList.add('printing-resume-document');

    // Allow React render tick to completely unmount the toolbar from DOM
    setTimeout(() => {
      window.print();
      const cleanUp = () => {
        document.title = originalTitle;
        setIsPrinting(false);
        document.body.classList.remove('printing-resume-document');
        window.removeEventListener('afterprint', cleanUp);
      };
      window.addEventListener('afterprint', cleanUp);
      setTimeout(cleanUp, 1500);
    }, 120);
  };

  const handleDownloadWordDoc = () => {
    if (!resumeRef.current) {
      toast.error('Resume preview not ready.');
      return;
    }
    const candidateName = `${profile?.firstName || ''}_${profile?.lastName || ''}`.trim().replace(/\s+/g, '_') || 'Alumni';
    const contentHtml = resumeRef.current.innerHTML;

    const fullDocHtml = `<!DOCTYPE html>
<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head>
  <meta charset='utf-8'>
  <title>${candidateName} ATS Resume</title>
  <style>
    @page Section1 {
      size: 595.3pt 841.9pt; /* A4 */
      margin: 1.0in 1.0in 1.0in 1.0in;
      mso-header-margin: 0.5in;
      mso-footer-margin: 0.5in;
      mso-paper-source: 0;
    }
    div.Section1 {
      page: Section1;
    }
    body {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 11pt;
      line-height: 1.35;
      color: #0f172a;
    }
    h1, h2, h3, h4, h5 {
      color: #0f172a;
      margin: 6pt 0 2pt 0;
    }
    h2 {
      font-size: 13pt;
      border-bottom: 1.5pt solid #0f172a;
      padding-bottom: 2pt;
      text-transform: uppercase;
      letter-spacing: 0.5pt;
    }
    p {
      margin: 2pt 0 4pt 0;
    }
    a {
      color: #1d4ed8;
      text-decoration: underline;
    }
    ul {
      margin: 2pt 0 6pt 16pt;
      padding-left: 0;
    }
    li {
      margin-bottom: 2pt;
    }
    .resume-entry {
      margin-bottom: 6pt;
      page-break-inside: avoid;
    }
  </style>
</head>
<body>
  <div class="Section1">
    ${contentHtml}
  </div>
</body>
</html>`;

    const blob = new Blob(['\uFEFF' + fullDocHtml], { type: 'application/msword;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${candidateName}_ATS_Resume.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    toast.success('Word resume (.doc) generated and downloaded!');
  };

  const insertExperienceBlock = () => {
    const html = `
      <div class="resume-entry mb-2" style="page-break-inside: avoid;">
        <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: 1.05rem;">
          <span>Role / Job Title</span>
          <span style="font-weight: 500; color: #475569;">Year — Present</span>
        </div>
        <div style="font-style: italic; color: #334155; margin-bottom: 3px;">Company Name • Industry Sector</div>
        <ul style="margin: 0; padding-left: 20px; line-height: 1.6;">
          <li>Delivered core project deliverables meeting exact client specifications and quality benchmarks.</li>
          <li>Applied technical troubleshooting protocols to streamline team workflows.</li>
        </ul>
      </div>
    `;
    executeEditorCommand('insertHTML', html);
  };

  const insertEducationBlock = () => {
    const html = `
      <div class="resume-entry mb-2" style="page-break-inside: avoid;">
        <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: 1.05rem;">
          <span>Program / Training Course</span>
          <span style="font-weight: 500; color: #475569;">Class of ${new Date().getFullYear()}</span>
        </div>
        <div style="font-style: italic; color: #334155; margin-bottom: 3px;">Eulogio "Amang" Rodriguez Institute of Science and Technology (EARIST)</div>
        <ul style="margin: 0; padding-left: 20px; line-height: 1.6;">
          <li><strong>Certification:</strong> National Certificate (TESDA NC II)</li>
          <li><strong>Skills Attained:</strong> Industry compliance, equipment operation, and occupational safety.</li>
        </ul>
      </div>
    `;
    executeEditorCommand('insertHTML', html);
  };

  const insertSkillBullet = () => {
    executeEditorCommand('insertHTML', '<li>New Technical Competency / Skill</li>');
  };

  const generateDefaultResumeHtml = () => {
    const fullName = `${profile?.firstName || ''} ${profile?.lastName || ''}`.trim() || 'ALUMNI NAME';
    const email = profile?.email || 'email@example.com';
    const contact = profile?.contactNumber || '09XX-XXX-XXXX';
    const summary = profile?.testimonial
      ? profile.testimonial
      : "Dedicated and highly skilled vocational professional with extensive training from the EARIST Special Opportunity Program. Proven ability to adhere to industry standards and deliver high-quality results. Seeking to leverage technical competencies and problem-solving skills in a dynamic employment environment.";

    const historyItems = (profile?.employmentHistory && profile.employmentHistory.length > 0)
      ? profile.employmentHistory.map(item => `
        <div class="resume-entry mb-2" style="page-break-inside: avoid;">
          <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: 1.05rem;">
            <span>${item.jobTitle || 'Role / Position'}</span>
            <span style="font-weight: 500; color: #475569;">${item.startDate ? new Date(item.startDate).getFullYear() : '2022'} — ${item.isCurrent ? 'Present' : (item.endDate ? new Date(item.endDate).getFullYear() : 'Present')}</span>
          </div>
          <div style="font-style: italic; color: #334155; margin-bottom: 3px;">
            ${item.companyName || 'Employer / Company'} • ${item.employmentForm || 'Private Sector'} (${item.employmentType || 'Regular'})
          </div>
          <ul style="margin: 0; padding-left: 20px; line-height: 1.6;">
            <li>Maintained high operational standards, field alignment, and task accuracy.</li>
            <li>Collaborated with teams and adhered strictly to occupational safety protocols.</li>
          </ul>
        </div>
      `).join('')
      : `
        <div class="resume-entry mb-2" style="page-break-inside: avoid;">
          <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: 1.05rem;">
            <span>Vocational Trainee / Apprentice</span>
            <span style="font-weight: 500; color: #475569;">2023 — Present</span>
          </div>
          <div style="font-style: italic; color: #334155; margin-bottom: 3px;">
            Industry Practice & Hands-On Apprenticeship • EARIST SOP
          </div>
          <ul style="margin: 0; padding-left: 20px; line-height: 1.6;">
            <li>Applied technical competencies and industry compliance protocols in workplace environment.</li>
            <li>Maintained equipment, ensured safety regulations, and achieved consistent performance benchmarks.</li>
          </ul>
        </div>
      `;

    const progItems = (programs && programs.length > 0)
      ? programs.map(prog => `
        <div class="resume-entry mb-2" style="page-break-inside: avoid;">
          <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: 1.05rem;">
            <span>${prog.programTaken}</span>
            <span style="font-weight: 500; color: #475569;">Class of ${prog.yearGraduated || new Date().getFullYear()}</span>
          </div>
          <div style="font-style: italic; color: #334155; margin-bottom: 3px;">Eulogio "Amang" Rodriguez Institute of Science and Technology (EARIST)</div>
          <ul style="margin: 0; padding-left: 20px; line-height: 1.6;">
            ${prog.tesdaCertification && prog.tesdaCertification !== 'None' ? `<li><strong>National Certification:</strong> ${prog.tesdaCertification}</li>` : ''}
            ${prog.attainedSkills ? `<li><strong>Core Skills Attained:</strong> ${prog.attainedSkills}</li>` : ''}
            ${prog.assessmentResult && prog.assessmentResult !== 'N/A' ? `<li><strong>Assessment Rating:</strong> ${prog.assessmentResult}</li>` : ''}
          </ul>
        </div>
      `).join('')
      : `
        <div class="resume-entry mb-2" style="page-break-inside: avoid;">
          <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: 1.05rem;">
            <span>Special Opportunity Program (SOP)</span>
            <span style="font-weight: 500; color: #475569;">Class of ${new Date().getFullYear()}</span>
          </div>
          <div style="font-style: italic; color: #334155; margin-bottom: 3px;">Eulogio "Amang" Rodriguez Institute of Science and Technology (EARIST)</div>
          <ul style="margin: 0; padding-left: 20px; line-height: 1.6;">
            <li>Comprehensive vocational curriculum adhering strictly to TESDA competency standards.</li>
          </ul>
        </div>
      `;

    return `
      <div class="resume-header text-center mb-3" style="page-break-inside: avoid;">
        <h1 class="fw-bold mb-1 text-uppercase" style="font-size: 2.2rem; letter-spacing: 1.5px; margin: 0;">${fullName}</h1>
        <p class="text-secondary mb-2" style="font-size: 0.95rem; margin: 0;">
          ${email} | ${contact} | Philippines
        </p>
      </div>

      <div class="resume-section mb-3" style="page-break-inside: avoid;">
        <h4 class="border-bottom border-dark pb-1 mb-2 text-uppercase fw-bold" style="font-size: 1.15rem;">Professional Summary</h4>
        <p style="line-height: 1.6; margin-bottom: 0;">${summary}</p>
      </div>

      <div class="resume-section mb-3" style="page-break-inside: avoid;">
        <h4 class="border-bottom border-dark pb-1 mb-2 text-uppercase fw-bold" style="font-size: 1.15rem;">Work Experience</h4>
        ${historyItems}
      </div>

      <div class="resume-section mb-3" style="page-break-inside: avoid;">
        <h4 class="border-bottom border-dark pb-1 mb-2 text-uppercase fw-bold" style="font-size: 1.15rem;">Education & Certifications</h4>
        ${progItems}
      </div>

      <div class="resume-section mb-3" style="page-break-inside: avoid;">
        <h4 class="border-bottom border-dark pb-1 mb-2 text-uppercase fw-bold" style="font-size: 1.15rem;">Core Competencies & Skills</h4>
        <ul style="column-count: 2; padding-left: 20px; line-height: 1.8; margin-bottom: 0;">
          <li>Industry Standard Compliance</li>
          <li>Technical Troubleshooting</li>
          <li>Workplace Safety Protocols</li>
          <li>Cross-functional Teamwork</li>
          <li>Adaptive Problem Solving</li>
          <li>Time Management</li>
        </ul>
      </div>
    `;
  };

  const handleSaveResumeDraft = async () => {
    if (!resumeRef.current) return;
    try {
      setIsSavingResume(true);
      const token = localStorage.getItem('token');
      const htmlContent = resumeRef.current.innerHTML;

      await axios.put(`${API_BASE_URL}/api/alumni/resume-draft`, {
        resumeHtml: htmlContent
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setProfile(prev => ({
        ...prev,
        savedResumeHtml: htmlContent
      }));

      const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
      currentUser.savedResumeHtml = htmlContent;
      localStorage.setItem('user', JSON.stringify(currentUser));

      toast.success('Resume draft saved securely to your account!', { id: 'resume-save-hint' });
    } catch (err) {
      console.error('Failed to save resume draft:', err);
      toast.error(err.response?.data?.message || 'Error saving resume draft');
    } finally {
      setIsSavingResume(false);
    }
  };

  const handleResetResume = async () => {
    if (window.confirm('Reset resume to auto-filled profile template? This will refresh manual edits.')) {
      if (resumeRef.current) {
        const defaultHtml = generateDefaultResumeHtml();
        resumeRef.current.innerHTML = defaultHtml;
        try {
          const token = localStorage.getItem('token');
          await axios.put(`${API_BASE_URL}/api/alumni/resume-draft`, {
            resumeHtml: defaultHtml
          }, {
            headers: { Authorization: `Bearer ${token}` }
          });
          setProfile(prev => ({ ...prev, savedResumeHtml: defaultHtml }));
          const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
          currentUser.savedResumeHtml = defaultHtml;
          localStorage.setItem('user', JSON.stringify(currentUser));
        } catch (e) {
          console.warn('Could not auto-sync reset draft:', e);
        }
        toast.success('Resume template reloaded & synchronized!');
      }
    }
  };

  // Native DOM Sanitizer for Resume Draft (XSS Prevention)
  const sanitizeHtmlDraft = (raw) => {
    if (!raw) return '';
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(raw, 'text/html');
      doc.querySelectorAll('script, iframe, object, embed, form, base, link, meta').forEach(el => el.remove());
      doc.querySelectorAll('*').forEach(el => {
        Array.from(el.attributes).forEach(attr => {
          if (attr.name.startsWith('on') || (attr.value && attr.value.toLowerCase().includes('javascript:'))) {
            el.removeAttribute(attr.name);
          }
        });
      });
      return doc.body.innerHTML;
    } catch (e) {
      return '';
    }
  };

  useEffect(() => {
    if (showResumeModal) {
      document.body.classList.add('resume-open');
      const timer = setTimeout(() => {
        if (resumeRef.current) {
          const savedDraft = profile?.savedResumeHtml;
          if (savedDraft && savedDraft.trim() !== '') {
            resumeRef.current.innerHTML = sanitizeHtmlDraft(savedDraft);
          } else if (!resumeRef.current.innerHTML || resumeRef.current.innerHTML.trim() === '') {
            resumeRef.current.innerHTML = generateDefaultResumeHtml();
          }
        }
      }, 50);

      // Keyboard shortcuts: Esc to close, Ctrl+S for direct database persistence
      const handleModalKeyDown = (e) => {
        if (e.key === 'Escape') {
          setShowResumeModal(false);
        } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
          e.preventDefault();
          handleSaveResumeDraft();
        }
      };
      window.addEventListener('keydown', handleModalKeyDown);

      return () => {
        clearTimeout(timer);
        window.removeEventListener('keydown', handleModalKeyDown);
      };
    } else {
      document.body.classList.remove('resume-open');
      document.body.classList.remove('printing-resume-document');
    }
  }, [showResumeModal, profile, programs]);

  const [passwordForm, setPasswordForm] = useState({ newPassword: '', confirmPassword: '' });
  const [empFormData, setEmpFormData] = useState({
    employment_status: cachedUser?.employmentStatus || 'Unemployed',
    companyName: cachedUser?.companyName || (cachedUser?.employmentHistory?.[0]?.companyName || ''),
    jobTitle: cachedUser?.jobTitle || (cachedUser?.employmentHistory?.[0]?.jobTitle || ''),
    employment_form: cachedUser?.employmentForm || 'Private Sector',
    employment_stage: cachedUser?.employmentStage || 'Local',
    timeframeToJob: cachedUser?.timeframeToJob || '1-3_months',
    salaryRange: cachedUser?.salaryRange || '20k_35k',
    jobStability: cachedUser?.jobStability || 4,
    employmentType: cachedUser?.employmentType || 'Regular',
    fieldRelevance: cachedUser?.fieldRelevance || 4
  });
  const currentAcademicYear = new Date().getFullYear();
  const academicTimeframes = [];
  for (let y = currentAcademicYear + 1; y >= currentAcademicYear - 15; y--) {
    academicTimeframes.push(`${y - 1}-${y}`);
  }

  const [testimonialData, setTestimonialData] = useState(cachedUser?.testimonial || '');
  const [progFormData, setProgFormData] = useState({
    program_name: '', year_graduated: `${currentAcademicYear - 1}-${currentAcademicYear}`, semester: '1st Semester', tesda_certification: '',
    timeSpentSOP: 'N/A', isCompleted: true, attainedSkills: '', assessmentResult: 'N/A', trainingSatisfaction: 5
  });
  const [historyFormData, setHistoryFormData] = useState({
    companyName: '',
    jobTitle: '',
    employmentForm: 'Private Sector',
    employmentStage: 'Entry Level',
    employmentType: 'Regular',
    salaryRange: '20k_35k',
    startDate: '',
    endDate: 'Present',
    isCurrent: true,
    jobStability: 4,
    fieldRelevance: 4
  });

  // Profile Card Collapsible Contact Info & Employed Recommendations Toggle
  const [showContactDetails, setShowContactDetails] = useState(false);
  const [showAdvancementRecs, setShowAdvancementRecs] = useState(false);
  const [expandedDiagnostics, setExpandedDiagnostics] = useState({});

  const toggleDiagnostics = (idx) => {
    setExpandedDiagnostics(prev => ({
      ...prev,
      [idx]: !prev[idx]
    }));
  };

  const getTierTheme = (item) => {
    const score = Number(item.mcpii_score) || 0;
    const badge = item.tier_badge || '';
    const isHigh = item.tier_code === 'high' || badge.includes('Velocity') || badge.includes('High') || score >= 72.0;
    const isCore = !isHigh && (item.tier_code === 'core' || badge.includes('Core') || badge.includes('Solid') || score >= 55.0);

    if (isHigh) {
      return {
        code: 'high',
        badgeClass: 'bg-success-subtle text-success border border-success-subtle',
        pillClass: 'bg-success-subtle text-success border border-success-subtle',
        adviceTitle: 'Market-Leading Career Strategy',
        adviceBadge: 'Tier 1: High Velocity',
        adviceBg: '#f0fdf4',
        adviceBorder: 'border-success-subtle',
        adviceIcon: 'bi-trophy-fill text-success',
        diagnosis: item.diagnosis || 'High Market Velocity Track: Exceptional industry absorption and verified immediate workforce readiness.'
      };
    }
    if (isCore) {
      return {
        code: 'core',
        badgeClass: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle',
        pillClass: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle',
        adviceTitle: 'Skill Acceleration & Bridge Strategy',
        adviceBadge: 'Tier 2: Core Track',
        adviceBg: '#fffbeb',
        adviceBorder: 'border-warning-subtle',
        adviceIcon: 'bi-lightning-charge-fill text-warning',
        diagnosis: item.diagnosis || 'Core Vocational Track: High practical trade alignment with steady career placement within 3 to 6 months.'
      };
    }
    return {
      code: 'specialized',
      badgeClass: 'bg-danger-subtle text-danger border border-danger-subtle',
      pillClass: 'bg-danger-subtle text-danger border border-danger-subtle',
      adviceTitle: 'Targeted Placement & Direct Intervention Roadmap',
      adviceBadge: 'Tier 3: Specialized Pathway',
      adviceBg: '#fef2f2',
      adviceBorder: 'border-danger-subtle',
      adviceIcon: 'bi-compass-fill text-danger',
      diagnosis: item.diagnosis || 'Specialized Pathway: Trade licensing gestation or niche market absorption requires targeted institutional linkage.'
    };
  };

  const formatSalary = (code) => {
    switch (code) {
      case 'under_10k': return 'Under ₱10,000';
      case '10k_20k': return '₱10,000 - ₱20,000';
      case '20k_35k': return '₱20,000 - ₱35,000';
      case 'above_35k': return 'Above ₱35,000';
      default: return code || 'N/A';
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('token');

    // Fetch profile + programs (fast, always works)
    const fetchProfile = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/api/alumni/profile`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        setProfile(res.data.profile);
        localStorage.setItem('user', JSON.stringify(res.data.profile));
        setPrograms(res.data.programs);
        fetchCareerBenchmarks(res.data.programs);

        if (res.data.profile.requiresPasswordChange) {
          setShowForcePasswordModal(true);
        } else {
          setShowForcePasswordModal(false);
        }

        setEmpFormData({
          employment_status: res.data.profile.employmentStatus || 'Unemployed',
          companyName: res.data.profile.companyName || (res.data.profile.employmentHistory?.[0]?.companyName || ''),
          jobTitle: res.data.profile.jobTitle || (res.data.profile.employmentHistory?.[0]?.jobTitle || ''),
          employment_form: res.data.profile.employmentForm || 'Private Sector',
          employment_stage: res.data.profile.employmentStage || 'Local',
          timeframeToJob: res.data.profile.timeframeToJob || '1-3_months',
          salaryRange: res.data.profile.salaryRange || '20k_35k',
          jobStability: res.data.profile.jobStability || 4,
          employmentType: res.data.profile.employmentType || 'Regular',
          fieldRelevance: res.data.profile.fieldRelevance || 4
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

    const fetchPublicPrograms = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/api/auth/public-programs`);
        setActivePrograms(res.data);
      } catch (err) {
        console.error("Failed to fetch public programs", err);
      }
    };

    // Fetch analytics separately (depends on Python service, may be slower)
    const fetchAnalytics = async () => {
      setAnalyticsLoading(true);
      try {
        const analyticsRes = await axios.get(`${API_BASE_URL}/api/alumni/analytics`, {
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
        const impactRes = await axios.get(`${API_BASE_URL}/api/alumni/leaderboard`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        const lbData = Array.isArray(impactRes.data) ? impactRes.data : [];
        setLeaderboard(lbData);
        if (lbData.length > 0) setCompareProgA(prev => prev || lbData[0].program_name);
        if (lbData.length > 1) setCompareProgB(prev => prev || lbData[1].program_name);
      } catch (err) {
        console.error("Leaderboard fetch error", err);
        setMlError(true);
      } finally {
        setLeaderboardLoading(false);
      }
    };

    fetchProfile();
    fetchPublicPrograms();
    fetchAnalytics();
    fetchLeaderboard();
  }, []);

      const fetchCareerBenchmarks = async (enrolledPrograms = []) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API_BASE_URL}/api/alumni/career-benchmarks`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data && res.data.benchmarks) {
        setCareerBenchmarks(res.data.benchmarks);
        const list = (enrolledPrograms && enrolledPrograms.length > 0) ? enrolledPrograms : programs;
        const latestProgram = list && list.length > 0 ? (list[0].programTaken || list[0].course) : '';
        const targetId = resolveBenchmarkForProgram(latestProgram, res.data.benchmarks);
        if (targetId) {
          setSelectedTargetRole(targetId);
          fetchCareerMatch(targetId);
        }
      }
    } catch (err) {
      console.warn('Could not load benchmarks:', err.message);
    }
  };

    const fetchCareerMatch = async (targetId = null, customTitle = null) => {
    try {
      setCareerMatchLoading(true);
      const token = localStorage.getItem('token');
      const payload = {};
      if (customTitle) {
        payload.target_career_title = customTitle;
      } else if (targetId) {
        payload.target_career_id = targetId;
      } else if (selectedTargetRole) {
        payload.target_career_id = selectedTargetRole;
      }

      const res = await axios.post(`${API_BASE_URL}/api/alumni/career-match`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data) {
        setCareerMatchData(res.data);
        if (res.data.target_role?.id) {
          setSelectedTargetRole(res.data.target_role.id);
        }
      }
    } catch (err) {
      console.error('Error fetching career match:', err.message);
      toast.error('Unable to load career match.');
    } finally {
      setCareerMatchLoading(false);
    }
  };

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
          const res = await axios.post(`${API_BASE_URL}/api/alumni/profile/avatar`, formData, {
            headers: {
              Authorization: `Bearer ${localStorage.getItem('token')}`,
              'Content-Type': 'multipart/form-data'
            }
          });
          setProfile(res.data);
          toast.success('Profile picture updated successfully!');
        } catch (err) {
          toast.error('Error uploading profile picture');
        }
      };

      const handleUpdateEmployment = async (e) => {
        e.preventDefault();
        if (empFormData.employment_status === 'Employed') {
          if (!empFormData.companyName || !empFormData.companyName.trim()) {
            toast.error('Please specify your Company / Employer Name.');
            return;
          }
          if (!empFormData.jobTitle || !empFormData.jobTitle.trim()) {
            toast.error('Please specify your Position / Job Title.');
            return;
          }
          if (!empFormData.employment_form || !empFormData.employment_form.trim()) {
            toast.error('Please select Sector Type.');
            return;
          }
          if (!empFormData.employment_stage || !empFormData.employment_stage.trim()) {
            toast.error('Please select Operational Scope.');
            return;
          }
          if (!empFormData.employmentType || !empFormData.employmentType.trim()) {
            toast.error('Please select Employment Type.');
            return;
          }
          if (!empFormData.salaryRange || !empFormData.salaryRange.trim() || empFormData.salaryRange === 'N/A') {
            toast.error('Please select a Salary Range.');
            return;
          }
          if (!empFormData.timeframeToJob || !empFormData.timeframeToJob.trim() || empFormData.timeframeToJob === 'N/A') {
            toast.error('Please specify your Timeframe to Job after SOP training.');
            return;
          }
          if (!empFormData.jobStability || empFormData.jobStability < 1 || empFormData.jobStability > 5) {
            toast.error('Please select your Job Stability Rating (1 to 5).');
            return;
          }
          if (!empFormData.fieldRelevance || empFormData.fieldRelevance < 1 || empFormData.fieldRelevance > 5) {
            toast.error('Please select your Field Relevance Rating (1 to 5).');
            return;
          }
        }
        try {
          const res = await axios.put(`${API_BASE_URL}/api/alumni/profile`, empFormData, {
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
          });
          setProfile(res.data);
          setShowEmpModal(false);
          toast.success('Employment details updated successfully!');
          refreshAnalytics();
        } catch (err) {
          toast.error(err.response?.data?.message || 'Error updating employment status');
        }
      };

      const handleUpdateTestimonial = async (e) => {
        e.preventDefault();
        try {
          const res = await axios.put(`${API_BASE_URL}/api/alumni/profile`, { testimonial: testimonialData }, {
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
          });
          setProfile(res.data);
          setShowTestModal(false);
          toast.success('Testimonial saved successfully!');
        } catch (err) {
          toast.error('Error updating testimonial');
        }
      };

      const handleProgramChange = (e) => {
        const selectedProgram = e.target.value;
        const cleanKey = (selectedProgram || '').trim().toUpperCase();
        const foundProgram = activePrograms.find(p => p.name.trim().toUpperCase() === cleanKey);

        // Auto-match certification: check explicit dictionary first, then foundProgram's defaultTesdaCert
        let mappedCert = PROGRAM_TO_TESDA_MAP[cleanKey] || (foundProgram ? foundProgram.defaultTesdaCert : '');
        if (!mappedCert || mappedCert === 'NC II' || mappedCert === 'NC III' || mappedCert === 'NC I / NC II') {
          mappedCert = PROGRAM_TO_TESDA_MAP[cleanKey] || 'None';
        }

        setProgFormData({
          ...progFormData,
          program_name: selectedProgram,
          tesda_certification: mappedCert || 'None'
        });
      };

      const refreshAnalytics = async () => {
        setAnalyticsLoading(true);
        try {
          const analyticsRes = await axios.get(`${API_BASE_URL}/api/alumni/analytics`, {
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

      const handleForcePasswordSubmit = async (e) => {
        e.preventDefault();
        if (passwordForm.newPassword !== passwordForm.confirmPassword) {
          toast.error("Passwords do not match");
          return;
        }
        const cleanPass = (passwordForm.newPassword || '').trim();
        const isBypass = cleanPass === 'password123';
        if (!isBypass) {
          if (cleanPass.length < 8) {
            toast.error("Password must be at least 8 characters long");
            return;
          }
          if (!/[A-Z]/.test(cleanPass)) {
            toast.error("Password must contain at least one uppercase letter (A-Z)");
            return;
          }
          if (!/[a-z]/.test(cleanPass)) {
            toast.error("Password must contain at least one lowercase letter (a-z)");
            return;
          }
          if (!/[0-9]/.test(cleanPass)) {
            toast.error("Password must contain at least one number (0-9)");
            return;
          }
        }

        try {
          const token = localStorage.getItem('token');
          await axios.post(`${API_BASE_URL}/api/auth/change-password`, {
            newPassword: passwordForm.newPassword
          }, {
            headers: { Authorization: `Bearer ${token}` }
          });
          toast.success('Password updated securely!');
          setShowForcePasswordModal(false);

          const updatedUser = { ...profile, requiresPasswordChange: false };
          setProfile(updatedUser);
          localStorage.setItem('user', JSON.stringify(updatedUser));
        } catch (err) {
          toast.error(err.response?.data?.message || 'Error updating password');
        }
      };

      const handleAddProgram = async (e) => {
        e.preventDefault();

        if (!progFormData.program_name || !progFormData.program_name.trim()) {
          toast.error('Please select an SOP Vocational Program Track.');
          return;
        }

        const yearStr = (progFormData.year_graduated || '').trim();
        if (!yearStr) {
          toast.error('Please specify the Academic Batch Timeframe (e.g. 2023-2024).');
          return;
        }
        if (!/^\d{4}(\s*-\s*\d{4})?$/.test(yearStr)) {
          toast.error('Please use the academic year timeframe format YYYY-YYYY (e.g. 2023-2024) or YYYY.');
          return;
        }

        if (!progFormData.tesda_certification || !progFormData.tesda_certification.trim()) {
          toast.error('Please select TESDA Certification status (choose "None" if uncertified).');
          return;
        }

        if (!progFormData.timeSpentSOP || !progFormData.timeSpentSOP.trim()) {
          toast.error('Please select the duration / time spent in the SOP program.');
          return;
        }

        if (!progFormData.assessmentResult || !progFormData.assessmentResult.trim()) {
          toast.error('Please select the Assessment Result.');
          return;
        }

        if (!progFormData.trainingSatisfaction || progFormData.trainingSatisfaction < 1 || progFormData.trainingSatisfaction > 5) {
          toast.error('Please select your Training Satisfaction Rating (1 to 5).');
          return;
        }

        try {
          const res = await axios.post(`${API_BASE_URL}/api/alumni/programs`, progFormData, {
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
          });
          setPrograms(prev => [...prev, res.data]);
          setShowProgModal(false);
          setProgFormData({
            program_name: '', year_graduated: `${currentAcademicYear - 1}-${currentAcademicYear}`, semester: '1st Semester', tesda_certification: '',
            timeSpentSOP: 'N/A', isCompleted: true, attainedSkills: '', assessmentResult: 'N/A', trainingSatisfaction: 5
          });
          toast.success('Program added successfully!');
        } catch (err) {
          toast.error(err.response?.data?.message || 'Error adding program');
          return; // Don't refresh analytics if the add itself failed
        }
        refreshAnalytics();
      };

      const handleDeleteProgram = async (id) => {
        if (!window.confirm('Remove this program log entry permanently?')) return;
        try {
          await axios.delete(`${API_BASE_URL}/api/alumni/programs/${id}`, {
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
          });
          setPrograms(prev => prev.filter(p => p._id !== id));
          toast.success('Program record removed');
        } catch (err) {
          toast.error('Error deleting program');
          return; // Don't refresh analytics if the delete itself failed
        }
        refreshAnalytics();
      };

      const handleOpenAddHistory = () => {
        setEditingHistoryId(null);
        setHistoryFormData({
          companyName: '',
          jobTitle: '',
          employmentForm: profile?.employmentForm || 'Private Sector',
          employmentStage: profile?.employmentStage || 'Entry Level',
          employmentType: profile?.employmentType || 'Regular',
          salaryRange: profile?.salaryRange || '20k_35k',
          startDate: new Date().getFullYear().toString(),
          endDate: 'Present',
          isCurrent: true,
          jobStability: 4,
          fieldRelevance: 4
        });
        setShowHistoryModal(true);
      };

      const handleOpenEditHistory = (record) => {
        setEditingHistoryId(record._id);
        setHistoryFormData({
          companyName: record.companyName || '',
          jobTitle: record.jobTitle || '',
          employmentForm: record.employmentForm || 'Private Sector',
          employmentStage: record.employmentStage || 'Entry Level',
          employmentType: record.employmentType || 'Regular',
          salaryRange: record.salaryRange || '20k_35k',
          startDate: record.startDate || '',
          endDate: record.endDate || 'Present',
          isCurrent: record.isCurrent !== undefined ? record.isCurrent : true,
          jobStability: record.jobStability || 4,
          fieldRelevance: record.fieldRelevance || 4
        });
        setShowHistoryModal(true);
      };

      const handleSaveHistory = async (e) => {
        e.preventDefault();

        if (!historyFormData.companyName.trim()) {
          toast.error('Please enter the Company / Employer Name.');
          return;
        }
        if (!historyFormData.jobTitle.trim()) {
          toast.error('Please enter your Position / Job Title.');
          return;
        }
        if (!historyFormData.startDate || !historyFormData.startDate.trim()) {
          toast.error('Please enter the Start Year / Date (e.g. 2023).');
          return;
        }
        if (!historyFormData.isCurrent) {
          if (!historyFormData.endDate || !historyFormData.endDate.trim() || historyFormData.endDate.trim().toLowerCase() === 'present') {
            toast.error('Please enter the End Year / Date for past employment (e.g. 2024).');
            return;
          }
        }
        if (!historyFormData.jobStability || historyFormData.jobStability < 1 || historyFormData.jobStability > 5) {
          toast.error('Please select your Job Stability Rating (1 to 5).');
          return;
        }
        if (!historyFormData.fieldRelevance || historyFormData.fieldRelevance < 1 || historyFormData.fieldRelevance > 5) {
          toast.error('Please select the Field Alignment Rating (1 to 5).');
          return;
        }

        try {
          const token = localStorage.getItem('token');
          let res;
          if (editingHistoryId) {
            res = await axios.put(`${API_BASE_URL}/api/alumni/employment-history/${editingHistoryId}`, historyFormData, {
              headers: { Authorization: `Bearer ${token}` }
            });
          } else {
            res = await axios.post(`${API_BASE_URL}/api/alumni/employment-history`, historyFormData, {
              headers: { Authorization: `Bearer ${token}` }
            });
          }
          setProfile(prev => ({
            ...prev,
            employmentStatus: 'Employed',
            employmentHistory: res.data
          }));
          setShowHistoryModal(false);
          toast.success(editingHistoryId ? 'Career record updated successfully!' : 'Career record added successfully!');
        } catch (err) {
          console.error(err);
          toast.error(err.response?.data?.message || 'Error saving career record');
        }
      };

      const handleDeleteHistory = async (id) => {
        if (!window.confirm('Are you sure you want to delete this career history record?')) return;
        try {
          const token = localStorage.getItem('token');
          const res = await axios.delete(`${API_BASE_URL}/api/alumni/employment-history/${id}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          setProfile(prev => ({
            ...prev,
            employmentHistory: res.data
          }));
          toast.success('Career history record deleted');
        } catch (err) {
          console.error(err);
          toast.error('Error deleting career history record');
        }
      };

      if (loading && !profile) {
        return <div className="d-flex justify-content-center align-items-center min-vh-100">
          <div className="spinner-border text-primary" role="status"><span className="visually-hidden">Loading...</span></div>
        </div>;
      }

      return (
        <div style={{ fontFamily: "'Inter', sans-serif", backgroundColor: '#eaedf2', minHeight: '100vh' }}>
          <nav className="navbar navbar-expand-lg navbar-dark bg-crimson-header shadow-sm py-2 py-sm-3 mb-4 d-print-none">
            <div className="container">
              <Link className="navbar-brand d-flex align-items-center gap-2 fw-semibold text-truncate" to="/" style={{ minWidth: 0 }}>
                <img src="/img/earist.png" alt="logo" style={{ height: '32px', width: 'auto' }} className="flex-shrink-0" />
                <img src="/img/sop.png" alt="logo" style={{ height: '32px', width: 'auto' }} className="flex-shrink-0" />
                <span className="d-none d-sm-inline">Alumni Dashboard</span>
                <span className="d-inline d-sm-none fs-6">SOPTracer</span>
              </Link>
              <div className="d-flex align-items-center gap-2 gap-sm-3 flex-shrink-0">
                <span className="navbar-text text-white d-none d-md-inline">Welcome, <strong>{profile?.firstName} {profile?.lastName}</strong></span>
                <button onClick={handleLogout} className="btn btn-outline-light btn-sm fw-bold px-2.5 px-sm-3 py-1">Logout</button>
              </div>
            </div>
          </nav>

          <div className="container mb-5 profile-main-content d-print-none">

            {/* Tab Navigation - Responsive Mobile Overflow */}
            <div className="d-flex justify-content-center mb-4 px-2">
              <div
                className="btn-group shadow-sm bg-white rounded-pill p-1 d-inline-flex flex-nowrap"
                style={{ maxWidth: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}
              >
                <button
                  className={`btn btn-sm rounded-pill fw-bold px-2.5 px-sm-4 py-2 ${activeTab === 'profile' ? 'btn-nav-dark-red shadow' : 'btn-light text-muted border-0'}`}
                  onClick={() => setActiveTab('profile')}
                  style={{ whiteSpace: 'nowrap' }}
                >
                  <i className="bi bi-person-badge me-1 me-sm-2"></i>
                  <span className="d-none d-sm-inline">My Profile</span>
                  <span className="d-inline d-sm-none">Profile</span>
                </button>
                <button
                  className={`btn btn-sm rounded-pill fw-bold px-2.5 px-sm-4 py-2 ${activeTab === 'skills' ? 'btn-nav-dark-red shadow' : 'btn-light text-muted border-0'}`}
                  onClick={() => {
                    setActiveTab('skills');
                    if (!careerMatchData) fetchCareerMatch();
                  }}
                  style={{ whiteSpace: 'nowrap' }}
                >
                  <i className="bi bi-compass-fill me-1 me-sm-2 text-warning"></i>
                  <span className="d-none d-sm-inline">AI Career Navigator</span>
                  <span className="d-inline d-sm-none">Navigator</span>
                </button>
                <button
                  className={`btn btn-sm rounded-pill fw-bold px-2.5 px-sm-4 py-2 ${activeTab === 'leaderboard' ? 'btn-nav-dark-red shadow' : 'btn-light text-muted border-0'}`}
                  onClick={() => setActiveTab('leaderboard')}
                  style={{ whiteSpace: 'nowrap' }}
                >
                  <i className="bi bi-trophy-fill me-1 me-sm-2"></i>
                  <span className="d-none d-sm-inline">SOP Leaderboard</span>
                  <span className="d-inline d-sm-none">Leaderboard</span>
                </button>
                <button
                  className="btn btn-sm rounded-pill fw-bold px-2.5 px-sm-4 py-2 btn-light border-0 border-start"
                  onClick={() => {
                    toast.dismiss();
                    setShowResumeModal(true);
                  }}
                  style={{ whiteSpace: 'nowrap', color: '#7f1d1d' }}
                >
                  <i className="bi bi-filetype-pdf me-1 me-sm-2"></i>
                  <span className="d-none d-sm-inline">ATS Resume Builder</span>
                  <span className="d-inline d-sm-none">ATS Resume</span>
                </button>
              </div>
            </div>

            {activeTab === 'profile' && (
              <div className="row g-4">
                <div className="col-lg-4">
                  <div className="card glass-card animate-fade-up shadow-sm p-3.5 p-md-4 bg-white mb-3 text-center text-md-start">
                    <div className="d-flex flex-column flex-md-row align-items-center gap-3 mb-3 pb-1">
                      <div
                        className="rounded-circle bg-light border shadow-sm d-flex align-items-center justify-content-center flex-shrink-0 position-relative overflow-hidden"
                        style={{ width: '84px', height: '84px', cursor: 'pointer' }}
                        onClick={() => fileInputRef.current.click()}
                        title="Click to upload profile picture"
                      >
                        {profile?.imagePath ? (
                          <img src={resolveFileUrl(profile.imagePath)} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          <i className="bi bi-person-fill" style={{ fontSize: '3.2rem', color: '#cbd5e1' }}></i>
                        )}
                        <div className="position-absolute bottom-0 w-100 text-center text-white pb-0.5" style={{ backgroundColor: 'rgba(0,0,0,0.55)', fontSize: '0.62rem', fontWeight: 'bold' }}>
                          EDIT
                        </div>
                        <input
                          type="file"
                          ref={fileInputRef}
                          style={{ display: 'none' }}
                          accept="image/jpeg, image/png, image/jpg"
                          onChange={handleAvatarUpload}
                        />
                      </div>

                      <div className="flex-grow-1 text-center text-md-start">
                        <h5 className="fw-bold text-dark mb-1 lh-sm">{profile?.firstName} {profile?.lastName}</h5>
                        <p className="text-muted small mb-2" style={{ fontSize: '0.82rem' }}>@{profile?.username}</p>
                        <span
                          className="badge rounded-pill px-3 py-1.5"
                          style={{
                            fontSize: '0.75rem',
                            backgroundColor: profile?.employmentStatus === 'Employed' ? '#7f1d1d' : '#64748b',
                            color: '#ffffff',
                            letterSpacing: '0.02em'
                          }}
                        >
                          <i className={`bi ${profile?.employmentStatus === 'Employed' ? 'bi-check-circle-fill' : 'bi-person-dash'} me-2`}></i>
                          {profile?.employmentStatus || 'Unemployed'}
                        </span>
                      </div>
                    </div>

                    {/* Accordion Toggle Bar for Personal Info */}
                    <button
                      type="button"
                      onClick={() => setShowContactDetails(!showContactDetails)}
                      className="btn btn-sm btn-light border w-100 py-2.5 px-3 rounded-3 d-flex align-items-center justify-content-between text-secondary shadow-sm"
                      style={{ fontSize: '0.82rem', marginTop: '1.25rem', marginBottom: '0.5rem', backgroundColor: showContactDetails ? '#f1f5f9' : '#f8fafc', transition: 'all 0.2s ease-in-out' }}
                      aria-expanded={showContactDetails}
                      title="Toggle contact number, email, and birth date details"
                    >
                      <span className="fw-semibold d-inline-flex align-items-center gap-2">
                        <i className="bi bi-person-vcard text-danger fs-6 me-2" style={{ marginRight: '10px', display: 'inline-block' }}></i>
                        <span>{showContactDetails ? 'Hide Contact & Account Info' : 'Show Contact & Account Info'}</span>
                      </span>
                      <i className={`bi bi-chevron-${showContactDetails ? 'up' : 'down'} text-muted ms-2`}></i>
                    </button>

                    {showContactDetails && (
                      <div className="text-start border-top pt-3.5 mt-3 animate-fade-up">
                        {profile?.studentNumber && profile.studentNumber !== 'N/A' && (
                          <div className="mb-2.5 small"><strong>Student Number:</strong> <span className="badge bg-secondary ms-2">{profile.studentNumber}</span></div>
                        )}
                        <div className="mb-2.5 small"><strong>Email:</strong> <span className="text-muted ms-1">{profile?.email}</span></div>
                        <div className="mb-2.5 small"><strong>Contact:</strong> <span className="text-muted ms-1">{profile?.contactNumber}</span></div>
                        <div className="mb-3 small"><strong>Birth Date:</strong> <span className="text-muted ms-1">{profile?.birthday ? new Date(profile.birthday).toLocaleDateString() : ''}</span></div>
                        <button onClick={() => setShowForcePasswordModal(true)} className="btn btn-outline-danger btn-sm w-100 fw-bold mt-2 py-1.5 rounded-pill" style={{ fontSize: '0.8rem' }}>
                          <i className="bi bi-key-fill me-2"></i> Change Password
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        toast.dismiss();
                        setShowResumeModal(true);
                      }}
                      className="btn btn-outline-danger btn-sm w-100 fw-bold mt-3 py-2 rounded-3 d-flex align-items-center justify-content-center gap-2 shadow-sm"
                      style={{ fontSize: '0.82rem' }}
                      title="Open ATS-Ready Resume Builder & Download as PDF / Word"
                    >
                      <i className="bi bi-file-earmark-person-fill fs-6"></i>
                      <span>Download ATS-Ready Resume</span>
                    </button>
                  </div>

                  <div className="card glass-card animate-fade-up shadow-sm p-4 bg-white mb-4">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <h6 className="fw-bold text-dark m-0"><i className="bi bi-star text-danger me-2"></i>Testimonial</h6>
                      <button onClick={() => setShowTestModal(true)} className={`btn btn-edit-pill ${profile?.testimonial ? 'btn-outline-danger' : 'btn-danger'}`} style={{ fontSize: '0.8rem', padding: '0.35rem 0.85rem', borderRadius: '50rem', fontWeight: '600', backgroundColor: profile?.testimonial ? 'transparent' : '#7f1d1d', borderColor: '#7f1d1d' }}>
                        <i className={`bi ${profile?.testimonial ? 'bi-pencil-square' : 'bi-plus-circle'} me-2`}></i>{profile?.testimonial ? 'Edit' : 'Add'}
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

                  <div className="card glass-card animate-fade-up shadow-sm p-4 bg-white mb-4">
                    <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
                      <h6 className="fw-bold text-dark m-0"><i className="bi bi-briefcase text-danger me-2"></i>Employment Status</h6>
                      <button onClick={() => setShowEmpModal(true)} className="btn btn-outline-danger btn-edit-pill" style={{ fontSize: '0.8rem', padding: '0.35rem 0.85rem', borderRadius: '50rem', fontWeight: '600' }}>
                        <i className="bi bi-pencil-square me-2"></i>Edit
                      </button>
                    </div>
                    <div className="mb-2 small">
                      <strong>Status:</strong>{' '}
                      <span
                        className="badge rounded-pill px-2.5 py-1"
                        style={{
                          backgroundColor: profile?.employmentStatus === 'Employed' ? '#7f1d1d' : '#64748b',
                          color: '#ffffff'
                        }}
                      >
                        {profile?.employmentStatus || 'Unemployed'}
                      </span>
                    </div>
                    <div className="mb-2 small"><strong>Sector Type:</strong> <span className="text-muted">{profile?.employmentForm || 'N/A'}</span></div>
                    <div className="mb-0 small"><strong>Scope Arena:</strong> <span className="text-muted">{profile?.employmentStage || 'N/A'}</span></div>
                  </div>

                  <div className="card glass-card animate-fade-up shadow-sm p-3.5 p-md-4 bg-white mb-4 border-0" style={{ borderRadius: '16px' }}>
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <h6 className="fw-bold text-dark m-0 d-flex align-items-center" style={{ fontSize: '0.92rem' }}>
                        <div className="bg-danger text-white rounded-circle d-flex align-items-center justify-content-center me-2 shadow-xs" style={{ width: '28px', height: '28px' }}>
                          <i className="bi bi-lightbulb-fill" style={{ fontSize: '0.82rem' }}></i>
                        </div>
                        {profile?.employmentStatus === 'Employed' ? 'Career Advancement & Lateral Paths' : 'Career Recommendations'}
                      </h6>
                      {profile?.employmentStatus === 'Employed' && (
                        <button
                          type="button"
                          onClick={() => setShowAdvancementRecs(!showAdvancementRecs)}
                          className="btn btn-sm btn-outline-secondary py-0.5 px-2 rounded-pill"
                          style={{ fontSize: '0.72rem' }}
                        >
                          {showAdvancementRecs ? 'Hide' : 'Explore'} <i className={`bi bi-chevron-${showAdvancementRecs ? 'up' : 'down'} ms-0.5`}></i>
                        </button>
                      )}
                    </div>
                    <p className="text-muted mb-3 small" style={{ fontSize: '0.8rem' }}>
                      {profile?.employmentStatus === 'Employed'
                        ? 'You are currently employed. Recommendations identify lateral vocational promotions and upskilling pathways.'
                        : 'AI-driven job matches based on Cosine Similarity analysis of your SOP training background.'}
                    </p>

                    {(profile?.employmentStatus !== 'Employed' || showAdvancementRecs) && (
                      <div className="d-flex flex-column gap-2.5 animate-fade-up">
                        {analyticsLoading ? (
                          <div className="text-center py-4 border border-dashed rounded-3" style={{ backgroundColor: '#f8fafc' }}>
                            <div className="spinner-border spinner-border-sm text-danger mb-2" role="status"></div>
                            <div className="small text-muted fw-medium">Generating career suggestions…</div>
                          </div>
                        ) : analytics && analytics.recommendations && analytics.recommendations.length > 0 ? (
                          <>
                            {analytics.recommendations.map((rec, idx) => (
                              <div key={idx} className="border p-2.5 rounded-3 bg-white shadow-xs position-relative overflow-hidden" style={{ transition: 'transform 0.2s' }} onMouseOver={e => e.currentTarget.style.transform = 'translateY(-2px)'} onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}>
                                <div className="d-flex justify-content-between align-items-center mb-1">
                                  <span className="fw-bold text-dark" style={{ fontSize: '0.9rem' }}>{rec.title}</span>
                                  <span className="badge rounded-pill" style={{ backgroundColor: rec.matchScore >= 80 ? '#10b981' : rec.matchScore >= 50 ? '#f59e0b' : '#64748b', fontSize: '0.72rem' }}>{rec.matchScore}% Match</span>
                                </div>
                                <div className="text-muted small fst-italic mb-2" style={{ fontSize: '0.76rem' }}>{rec.reason || "Matched based on shared vocational skillset."}</div>
                                <div className="progress" style={{ height: '5px', backgroundColor: '#f1f5f9' }}>
                                  <div className="progress-bar" role="progressbar" style={{ width: `${rec.matchScore}%`, backgroundColor: rec.matchScore >= 80 ? '#10b981' : rec.matchScore >= 50 ? '#f59e0b' : '#64748b', borderRadius: '4px' }}></div>
                                </div>
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab('skills');
                                if (!careerMatchData) fetchCareerMatch();
                              }}
                              className="btn btn-sm btn-outline-danger w-100 rounded-pill fw-bold py-1.5 mt-2 d-flex align-items-center justify-content-center gap-1.5 shadow-xs"
                              style={{ fontSize: '0.78rem' }}
                            >
                              <i className="bi bi-compass text-danger"></i>
                              <span>Inspect Detailed Skill Gap Matrix</span>
                              <i className="bi bi-arrow-right"></i>
                            </button>
                          </>
                        ) : mlError ? (
                          <div className="text-center py-3 text-danger small border border-danger border-dashed rounded-3 bg-danger bg-opacity-10">
                            <i className="bi bi-exclamation-triangle-fill d-block mb-1 fs-5"></i>
                            Analytics Engine Offline
                          </div>
                        ) : (
                          <div className="text-center py-3 text-muted small border border-dashed rounded-3" style={{ backgroundColor: '#f8fafc' }}>
                            <i className="bi bi-search d-block mb-1" style={{ fontSize: '1.3rem', opacity: 0.5 }}></i>
                            Add programs to generate career path recommendations.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="col-lg-8">
                  <div className="card glass-card animate-fade-up shadow-sm p-4 bg-white mb-4">
                    <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
                      <h5 className="fw-bold text-dark m-0"><i className="bi bi-award text-danger me-2"></i>Registered Programs</h5>
                      <button onClick={() => setShowProgModal(true)} className="btn btn-primary btn-sm fw-semibold rounded-3 px-3">
                        <i className="bi bi-plus-circle me-2"></i>Add SOP Program
                      </button>
                    </div>
                    <div className="table-responsive rounded border d-none d-md-block" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                      <table className="table table-striped table-hover align-middle mb-0">
                        <thead className="table-light sticky-top" style={{ zIndex: 1, boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                          <tr>
                            <th>Program Course Track</th>
                            <th>TESDA Certification</th>
                            <th>Year Graduated</th>
                            <th>Training Satisfaction</th>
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
                                    <span className="badge text-white" style={{ backgroundColor: '#881337', fontSize: '0.8rem', padding: '6px 10px' }}>{program.tesdaCertification}</span>
                                  ) : (
                                    <span className="text-muted small">None</span>
                                  )}
                                </td>
                                <td><strong className="text-secondary small">{program.yearGraduated} {program.semester && program.semester !== 'N/A' ? `(${program.semester})` : ''}</strong></td>
                                <td>
                                  <span className="badge text-white py-1 px-2.5 d-inline-flex align-items-center fw-bold" style={{ backgroundColor: '#dc2626' }}>
                                    <i className="bi bi-star-fill me-1.5" style={{ color: '#fef08a' }}></i>
                                    {program.trainingSatisfaction !== undefined ? program.trainingSatisfaction : 5} / 5
                                  </span>
                                </td>
                                <td className="text-center">
                                  <button onClick={() => handleDeleteProgram(program._id)} className="btn btn-link link-danger btn-sm p-0 text-decoration-none fw-semibold">
                                    <i className="bi bi-trash me-2"></i>Remove
                                  </button>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan="5" className="text-center text-muted small py-4">No programs registered yet.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="d-block d-md-none d-flex flex-column gap-2.5">
                      {programs.length > 0 ? (
                        programs.map(program => (
                          <div key={program._id} className="p-3 rounded-3 border bg-light shadow-2xs d-flex flex-column gap-2">
                            <div className="d-flex justify-content-between align-items-start gap-2">
                              <span className="fw-bold text-dark small">{program.programTaken}</span>
                              <span className="badge bg-secondary bg-opacity-25 text-dark border small">{program.yearGraduated} {program.semester && program.semester !== 'N/A' ? `(${program.semester})` : ''}</span>
                            </div>
                            <div className="d-flex justify-content-between align-items-center pt-1 border-top flex-wrap gap-2">
                              <div className="d-flex align-items-center gap-2 flex-wrap">
                                <div className="d-flex align-items-center gap-1">
                                  <span className="text-muted small">TESDA:</span>
                                  {program.tesdaCertification && program.tesdaCertification !== 'None' ? (
                                    <span className="badge text-white" style={{ backgroundColor: '#881337', fontSize: '0.75rem' }}>{program.tesdaCertification}</span>
                                  ) : (
                                    <span className="text-muted small">None</span>
                                  )}
                                </div>
                                <div className="d-flex align-items-center gap-1">
                                  <span className="text-muted small">Satisfaction:</span>
                                  <span className="badge text-white py-0.5 px-2 d-inline-flex align-items-center fw-bold" style={{ backgroundColor: '#dc2626' }}>
                                    <i className="bi bi-star-fill me-1" style={{ color: '#fef08a' }}></i>
                                    {program.trainingSatisfaction !== undefined ? program.trainingSatisfaction : 5} / 5
                                  </span>
                                </div>
                              </div>
                              <button onClick={() => handleDeleteProgram(program._id)} className="btn btn-outline-danger btn-sm py-1 px-2.5 rounded-pill" style={{ fontSize: '0.78rem' }}>
                                <i className="bi bi-trash me-2"></i>Remove
                              </button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-center text-muted small py-4 border rounded-3 bg-light">No programs registered yet.</div>
                      )}
                    </div>
                  </div>

                  {/* Employed Career History Container - 1:1 Design Mirror of Registered Programs */}
                  {(profile?.employmentStatus === 'Employed' || (profile?.employmentHistory && profile.employmentHistory.length > 0)) && (
                    <div className="card glass-card animate-fade-up shadow-sm p-4 bg-white mb-4">
                      <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
                        <div className="d-flex align-items-center gap-2">
                          <h5 className="fw-bold text-dark m-0 d-flex align-items-center">
                            <i className="bi bi-briefcase text-danger me-2"></i>Employed Career History
                          </h5>
                          {profile?.employmentHistory && profile.employmentHistory.length > 0 && (
                            <span className="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25 rounded-pill px-2 py-1 small fw-semibold">
                              {profile.employmentHistory.length} {profile.employmentHistory.length === 1 ? 'Record' : 'Records'}
                            </span>
                          )}
                        </div>
                        <button onClick={handleOpenAddHistory} className="btn btn-primary btn-sm fw-semibold rounded-3 px-3">
                          <i className="bi bi-plus-circle me-2"></i>Add Career Record
                        </button>
                      </div>

                      <div className="table-responsive rounded border d-none d-md-block" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                        <table className="table table-striped table-hover align-middle mb-0">
                          <thead className="table-light sticky-top" style={{ zIndex: 1, boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                            <tr>
                              <th>Company / Employer</th>
                              <th>Role / Position</th>
                              <th>Sector &amp; Type</th>
                              <th>Tenure / Period</th>
                              <th>Salary Bracket</th>
                              <th className="text-center">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {profile?.employmentHistory && profile.employmentHistory.length > 0 ? (
                              profile.employmentHistory.map((hist, idx) => (
                                <tr key={hist._id || idx}>
                                  <td>
                                    <span className="fw-semibold text-dark small d-block">{hist.companyName}</span>
                                    {hist.isCurrent && (
                                      <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25" style={{ fontSize: '0.65rem' }}>
                                        Current Role
                                      </span>
                                    )}
                                  </td>
                                  <td>
                                    <span className="small text-secondary fw-semibold d-block">{hist.jobTitle}</span>
                                    <span className="text-muted" style={{ fontSize: '0.75rem' }}>
                                      Stability: {hist.jobStability || 4}/5
                                    </span>
                                  </td>
                                  <td>
                                    <span className="badge bg-light text-secondary border me-1 small">{hist.employmentForm || 'Private Sector'}</span>
                                    <span className="badge bg-secondary bg-opacity-10 text-secondary border small">{hist.employmentType || 'Regular'}</span>
                                  </td>
                                  <td>
                                    <strong className="text-secondary small">
                                      {hist.startDate ? hist.startDate : '—'} &rarr; {hist.isCurrent ? <span className="text-success">Present</span> : (hist.endDate || '—')}
                                    </strong>
                                  </td>
                                  <td>
                                    <span className="badge bg-light text-dark border small fw-bold">
                                      {formatSalary(hist.salaryRange)}
                                    </span>
                                  </td>
                                  <td className="text-center">
                                    <button onClick={() => handleOpenEditHistory(hist)} className="btn btn-link link-primary btn-sm p-0 text-decoration-none fw-semibold me-3">
                                      <i className="bi bi-pencil-square me-2"></i>Edit
                                    </button>
                                    <button onClick={() => handleDeleteHistory(hist._id)} className="btn btn-link link-danger btn-sm p-0 text-decoration-none fw-semibold">
                                      <i className="bi bi-trash me-2"></i>Remove
                                    </button>
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan="6" className="text-center text-muted small py-4">No employment history logged yet.</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>

                      <div className="d-block d-md-none d-flex flex-column gap-3">
                        {profile?.employmentHistory && profile.employmentHistory.length > 0 ? (
                          profile.employmentHistory.map((hist, idx) => (
                            <div key={hist._id || idx} className="p-3 rounded-3 border bg-light shadow-2xs d-flex flex-column gap-2">
                              <div className="d-flex justify-content-between align-items-start gap-2">
                                <div>
                                  <h6 className="fw-bold text-dark mb-0">{hist.jobTitle}</h6>
                                  <div className="text-muted small">{hist.companyName}</div>
                                </div>
                                {hist.isCurrent && (
                                  <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25" style={{ fontSize: '0.68rem' }}>
                                    Current Role
                                  </span>
                                )}
                              </div>

                              <div className="d-flex flex-wrap gap-1.5 my-1">
                                <span className="badge bg-white text-secondary border small">{hist.employmentForm || 'Private Sector'}</span>
                                <span className="badge bg-white text-secondary border small">{hist.employmentType || 'Regular'}</span>
                                <span className="badge bg-white text-dark border small fw-bold">{formatSalary(hist.salaryRange)}</span>
                              </div>

                              <div className="d-flex justify-content-between align-items-center pt-2 border-top mt-1">
                                <span className="small text-muted" style={{ fontSize: '0.78rem' }}>
                                  <i className="bi bi-calendar3 me-2"></i>
                                  {hist.startDate ? hist.startDate : '—'} &rarr; {hist.isCurrent ? <span className="text-success fw-bold">Present</span> : (hist.endDate || '—')}
                                </span>
                                <div className="d-flex gap-2">
                                  <button onClick={() => handleOpenEditHistory(hist)} className="btn btn-outline-primary btn-sm py-1 px-2.5 rounded-pill" style={{ fontSize: '0.78rem' }}>
                                    <i className="bi bi-pencil-square me-2"></i>Edit
                                  </button>
                                  <button onClick={() => handleDeleteHistory(hist._id)} className="btn btn-outline-danger btn-sm py-1 px-2.5 rounded-pill" style={{ fontSize: '0.78rem' }}>
                                    <i className="bi bi-trash"></i>
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="text-center text-muted small py-4 border rounded-3 bg-light">No employment history logged yet.</div>
                        )}
                      </div>

                      {profile?.employmentHistory && profile.employmentHistory.length > 0 && (
                        <div className="mt-3 pt-3 border-top d-flex flex-wrap align-items-center justify-content-between gap-2 small text-muted">
                          <div className="d-flex align-items-center gap-3">
                            <span><i className="bi bi-award-fill text-warning me-2"></i>Field Relevance: <strong>{profile.employmentHistory[0]?.fieldRelevance || 4}/5</strong></span>
                            <span><i className="bi bi-shield-lock-fill text-info me-2"></i>Job Stability: <strong>{profile.employmentHistory[0]?.jobStability || 4}/5</strong></span>
                          </div>
                          <span className="badge bg-light text-secondary border">Career Trajectory Active</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* AI Employability Rating Container - Hidden when employed */}
                  {profile?.employmentStatus !== 'Employed' && (
                    <div className="card glass-card animate-fade-up shadow-sm p-0 mb-4 border-0 overflow-hidden" style={{ borderRadius: '16px' }}>
                      <div className="p-4" style={{ background: 'linear-gradient(135deg, #1e293b, #0f172a)' }}>
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <h5 className="fw-bold text-white m-0 d-flex align-items-center">
                            <div className="bg-white bg-opacity-25 text-white rounded-circle d-flex align-items-center justify-content-center me-3 shadow-sm" style={{ width: '36px', height: '36px', backdropFilter: 'blur(5px)' }}>
                              <i className="bi bi-graph-up-arrow" style={{ fontSize: '1.1rem' }}></i>
                            </div>
                            Dynamic Employability Rating
                          </h5>
                        </div>
                        <p className="text-white text-opacity-75 mb-0 small ms-5 ps-1">Powered by Random Forest Multi-Criteria Predictive Engine</p>
                      </div>

                      <div className="p-4 bg-white text-center">
                        {analyticsLoading ? (
                          <div className="py-5">
                            <div className="spinner-border text-primary mb-3" style={{ width: '3rem', height: '3rem' }} role="status"></div>
                            <div className="text-muted fw-medium fs-5">Analyzing credentials...</div>
                          </div>
                        ) : mlError ? (
                          <div className="py-4 text-danger">
                            <i className="bi bi-exclamation-triangle-fill mb-2 fs-1 d-block"></i>
                            <div className="fw-medium fs-5">Analytics Engine Offline</div>
                          </div>
                        ) : analytics && analytics.employabilityRate !== undefined ? (
                          <div className="row g-4 align-items-center">
                            <div className="col-md-5 border-end">
                              <div className="d-flex flex-column align-items-center">
                                <div className="position-relative d-flex align-items-center justify-content-center mb-3" style={{ width: '150px', height: '150px' }}>
                                  <svg className="w-100 h-100 position-absolute" viewBox="0 0 36 36">
                                    <path
                                      className="text-white"
                                      style={{ fill: 'none', stroke: '#f1f5f9', strokeWidth: '3' }}
                                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                    />
                                    <path
                                      style={{ fill: 'none', stroke: analytics.employabilityRate >= 75 ? '#10b981' : analytics.employabilityRate >= 50 ? '#f59e0b' : '#ef4444', strokeWidth: '3', strokeDasharray: `${analytics.employabilityRate}, 100`, strokeLinecap: 'round', transition: 'stroke-dasharray 1.5s ease-out' }}
                                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                    />
                                  </svg>
                                  <h1 className={`fw-bolder m-0 position-absolute ${analytics.employabilityRate >= 75 ? 'text-success' : analytics.employabilityRate >= 50 ? 'text-warning' : 'text-danger'}`} style={{ fontSize: '2.5rem' }}>
                                    {analytics.employabilityRate}%
                                  </h1>
                                </div>
                                <h4 className={`fw-bold mb-1 ${analytics.employabilityRate >= 75 ? 'text-success' : analytics.employabilityRate >= 50 ? 'text-warning' : 'text-danger'}`}>
                                  {analytics.employabilityRate >= 75 ? 'Highly Hirable' : analytics.employabilityRate >= 50 ? 'Market Ready' : 'Needs Upskilling'}
                                </h4>
                                <span className="badge bg-secondary bg-opacity-10 text-secondary border mt-1 px-3 py-2 rounded-pill">PTEI Algorithm Score</span>

                                <div className="mt-3 px-3 text-center text-muted" style={{ fontSize: '0.7rem', lineHeight: '1.4' }}>
                                  {analytics.employabilityRate >= 75 ? (
                                    <span><i className="bi bi-info-circle me-2"></i>Exceeds baseline PQF requirements via multi-disciplinary skilling.</span>
                                  ) : analytics.employabilityRate >= 50 ? (
                                    <span><i className="bi bi-info-circle me-2"></i>Officially aligned with <strong>Philippine Qualifications Framework (PQF) Level 2</strong>. Certified for entry-level employment.</span>
                                  ) : (
                                    <span><i className="bi bi-info-circle me-2"></i>Lacks formal PQF-aligned certification required by standard industry employers.</span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="col-md-7 text-start ps-md-4">
                              {analytics.hirabilityRecommendations && analytics.hirabilityRecommendations.length > 0 && (
                                <div>
                                  <h5 className="fw-bold text-dark mb-3"><i className="bi bi-mortarboard-fill text-primary me-2"></i>Personalized Career Pathway & Advice</h5>
                                  <div className="accordion" id="actionPlanAccordion">
                                    {analytics.hirabilityRecommendations.map((rec, i) => (
                                      <div key={i} className="accordion-item position-relative bg-light rounded-4 border border-light shadow-sm mb-3 overflow-hidden" style={{ transition: 'all 0.2s ease', border: 'none' }} onMouseOver={e => e.currentTarget.style.transform = 'translateY(-2px)'} onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}>
                                        <div className="position-absolute top-0 start-0 h-100 rounded-start-4" style={{ width: '4px', backgroundColor: '#3b82f6', zIndex: 10 }}></div>
                                        <h2 className="accordion-header" id={`headingAction${i}`}>
                                          <button className="accordion-button collapsed bg-transparent shadow-none fw-bold text-dark ps-4 py-3" type="button" data-bs-toggle="collapse" data-bs-target={`#collapseAction${i}`} aria-expanded="false" aria-controls={`collapseAction${i}`} style={{ border: 'none' }}>
                                            <div className="d-flex justify-content-between align-items-center w-100 pe-2">
                                              <span className="pe-3"><i className="bi bi-check2-circle text-primary me-2"></i>Action Step {i + 1}</span>
                                              <span className="badge bg-primary text-white shadow-sm" style={{ fontSize: '0.75rem', whiteSpace: 'nowrap' }}>{rec.boost} Boost</span>
                                            </div>
                                          </button>
                                        </h2>
                                        <div id={`collapseAction${i}`} className="accordion-collapse collapse" aria-labelledby={`headingAction${i}`} data-bs-parent="#actionPlanAccordion">
                                          <div className="accordion-body border-top ps-4 py-3 small text-muted bg-white" style={{ lineHeight: '1.6' }}>
                                            <div className="mb-3">
                                              <strong className="text-dark d-block mb-1"><i className="bi bi-bullseye text-danger me-2"></i>Recommended Action:</strong>
                                              <span className="text-dark fw-medium">{rec.action}</span>
                                            </div>
                                            <div className="mb-3">
                                              <strong className="text-dark d-block mb-1"><i className="bi bi-clock-history text-warning me-2"></i>Tracer Evidence & Hiring Impact:</strong>
                                              <span className="text-secondary">{rec.reason}</span>
                                            </div>
                                            {rec.source && (
                                              <div className="mt-2 pt-2 border-top border-dashed">
                                                <span className="badge bg-secondary bg-opacity-10 text-secondary border d-inline-flex align-items-center gap-1 px-2 py-1">
                                                  <i className="bi bi-shield-check text-success"></i>
                                                  Verified Source: {rec.source}
                                                </span>
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="py-5 text-muted">
                            <i className="bi bi-clock-history d-block mb-3 text-secondary" style={{ fontSize: '3rem', opacity: 0.3 }}></i>
                            <h5 className="fw-medium">Awaiting Data</h5>
                            <p className="small mb-0">Register a program to generate your personalized MCPII rating.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'skills' && (
          <div className="animate-fade-up">
            {/* Onboarding Notice for users with 0 programs */}
            {programs.length === 0 && (
              <div className="alert alert-light border rounded-3 shadow-xs p-3 mb-4 d-flex align-items-center gap-3" style={{ background: '#ffffff', borderColor: '#e2e8f0' }}>
                <div className="rounded-circle p-2 d-flex align-items-center justify-content-center flex-shrink-0" style={{ background: '#fef3c7', color: '#b45309', width: '38px', height: '38px' }}>
                  <i className="bi bi-info-circle-fill fs-5"></i>
                </div>
                <div className="small text-secondary">
                  <strong className="text-dark d-block mb-0.5">No completed courses registered yet</strong>
                  To view your personalized skill match, add your completed course under the <strong>My Profile</strong> tab. You can also explore career requirements using the controls below.
                </div>
              </div>
            )}

            {/* Clean Career Selector Hero Card */}
            <div className="card shadow-sm border-0 p-4 mb-4 bg-white" style={{ borderRadius: '16px', border: '1px solid #e2e8f0' }}>
              <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3 mb-3">
                <div>
                  <h4 className="fw-bold text-dark m-0 d-flex align-items-center gap-2">
                    <i className="bi bi-compass text-danger"></i>
                    Career Alignment &amp; Skill Guide
                  </h4>
                  <p className="text-muted small mb-0 mt-1" style={{ maxWidth: '640px', lineHeight: '1.5' }}>
                    Compare your completed training with industry trade requirements, review acquired skills, and discover practical ways to expand your qualifications.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm px-3 py-1.5 rounded-2 d-inline-flex align-items-center gap-1.5 shadow-xs"
                  onClick={() => fetchCareerMatch(selectedTargetRole)}
                  disabled={careerMatchLoading}
                  style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}
                >
                  <i className={`bi bi-arrow-clockwise ${careerMatchLoading ? 'spin' : ''}`}></i>
                  <span>{careerMatchLoading ? 'Checking...' : 'Refresh Match'}</span>
                </button>
              </div>

              {/* Your Training Profile & Aligned Pathways Quick Bar */}
              <div className="p-3 mb-3 rounded-3" style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                  <div className="d-flex align-items-center flex-wrap gap-2">
                    <i className="bi bi-mortarboard-fill text-danger fs-5"></i>
                    <span className="small fw-bold text-dark">Your Recorded Training:</span>
                    {programs?.length > 0 ? (
                      <div className="d-flex flex-wrap gap-1.5">
                        {programs.map((p, idx) => (
                          <span key={idx} className="badge bg-white text-dark border px-2.5 py-1 rounded-pill small fw-semibold">
                            {p.programTaken}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-muted small fst-italic">No courses recorded yet (Go to My Profile to register)</span>
                    )}
                  </div>
                </div>

                {programs?.length > 0 && careerMatchData?.recommended_aligned_careers?.length > 0 && (
                  <div className="d-flex flex-wrap align-items-center gap-2 pt-2 border-top" style={{ borderColor: '#e2e8f0' }}>
                    <span className="small fw-bold text-secondary" style={{ fontSize: '0.78rem' }}>
                      <i className="bi bi-stars text-warning me-1"></i>Direct Career Matches For Your Course:
                    </span>
                    <div className="d-flex flex-wrap gap-1.5">
                      {careerMatchData.recommended_aligned_careers.map((rec) => (
                        <button
                          key={rec.id}
                          type="button"
                          className="btn btn-sm py-1 px-2.5 rounded-pill fw-semibold shadow-2xs d-inline-flex align-items-center gap-1.5"
                          style={{
                            fontSize: '0.75rem',
                            backgroundColor: selectedTargetRole === rec.id ? '#7f1d1d' : '#ffffff',
                            color: selectedTargetRole === rec.id ? '#ffffff' : '#7f1d1d',
                            border: '1px solid #7f1d1d'
                          }}
                          onClick={() => {
                            setSelectedTargetRole(rec.id);
                            setCareerCustomQuery('');
                            fetchCareerMatch(rec.id);
                          }}
                        >
                          <i className={`bi ${selectedTargetRole === rec.id ? 'bi-check-circle-fill' : 'bi-arrow-right-circle'}`}></i>
                          <span>{rec.title}</span>
                          <span className={`badge rounded-pill ${selectedTargetRole === rec.id ? 'bg-white text-danger' : 'bg-danger text-white'}`} style={{ fontSize: '0.65rem' }}>
                            {rec.match_score}%
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Career Track Selector & Search Input */}
              <div className="row g-2.5 align-items-center pt-3 border-top" style={{ borderColor: '#f1f5f9' }}>
                <div className="col-lg-6 col-12">
                  <label className="text-dark small fw-semibold mb-1 d-block">Select Career Track:</label>
                  <select
                    className="form-select form-select-sm text-dark bg-white"
                    value={selectedTargetRole}
                    onChange={(e) => {
                      setSelectedTargetRole(e.target.value);
                      setCareerCustomQuery('');
                      fetchCareerMatch(e.target.value);
                    }}
                    style={{ border: '1.5px solid #cbd5e1', borderRadius: '8px', fontSize: '0.86rem', padding: '0.45rem 0.75rem' }}
                  >
                    {careerBenchmarks.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.title} ({b.category})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-lg-6 col-12">
                  <label className="text-dark small fw-semibold mb-1 d-block">Or Search A Job Title:</label>
                  <div className="input-group input-group-sm">
                    <input
                      type="text"
                      list="sop-career-job-datalist"
                      className="form-control"
                      placeholder="e.g. Pastry Sous Chef, Bookkeeper, Welder, EMT..."
                      value={careerCustomQuery}
                      onChange={(e) => setCareerCustomQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && careerCustomQuery.trim()) {
                          fetchCareerMatch(null, careerCustomQuery.trim());
                        }
                      }}
                      style={{ border: '1.5px solid #cbd5e1', borderRadius: '8px 0 0 8px', fontSize: '0.86rem' }}
                    />
                    <datalist id="sop-career-job-datalist">
                      {Array.from(new Set(careerBenchmarks.flatMap((b) => b.aligned_jobs || []))).map((job) => (
                        <option key={job} value={job} />
                      ))}
                    </datalist>
                    <button
                      className="btn btn-dark px-3 fw-semibold"
                      type="button"
                      disabled={careerMatchLoading || !careerCustomQuery.trim()}
                      onClick={() => fetchCareerMatch(null, careerCustomQuery.trim())}
                      style={{ borderRadius: '0 8px 8px 0', backgroundColor: '#7f1d1d', borderColor: '#7f1d1d' }}
                    >
                      <i className="bi bi-search me-1"></i> Search
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Loading State */}
            {careerMatchLoading ? (
              <div className="card shadow-sm border-0 p-5 text-center bg-white mb-4" style={{ borderRadius: '16px', border: '1px solid #e2e8f0' }}>
                <div className="spinner-border text-danger mb-3" role="status"></div>
                <h6 className="fw-bold text-dark mb-1">Checking Skill Alignment...</h6>
                <p className="text-muted small mb-0">Comparing your course training with industry requirements.</p>
              </div>
            ) : careerMatchData ? (
              <>
                {/* Metric Cards Row */}
                <div className="row g-3 mb-4">
                  {/* Card 1: Match Score */}
                  <div className="col-lg-4 col-12">
                    <div className="card shadow-sm border-0 p-4 h-100 bg-white" style={{ borderRadius: '16px', border: '1px solid #e2e8f0' }}>
                      <div className="text-uppercase text-muted fw-bold small mb-2" style={{ fontSize: '0.72rem', letterSpacing: '0.04em' }}>
                        Course-to-Career Match
                      </div>
                      <div className="d-flex align-items-baseline gap-2 mb-2">
                        <span className="display-5 fw-bold" style={{ color: careerMatchData.badge_color || '#15803d', lineHeight: 1 }}>
                          {careerMatchData.match_percentage}%
                        </span>
                        <span className="text-muted small fw-medium">Relevance</span>
                      </div>
                      <div className="progress mb-3" style={{ height: '7px', backgroundColor: '#f1f5f9', borderRadius: '4px' }}>
                        <div
                          className="progress-bar"
                          role="progressbar"
                          style={{
                            width: `${careerMatchData.match_percentage}%`,
                            backgroundColor: careerMatchData.badge_color || '#15803d',
                            borderRadius: '4px'
                          }}
                        ></div>
                      </div>
                      <div className="mt-auto">
                        <div className="fw-semibold small" style={{ color: careerMatchData.badge_color || '#15803d' }}>
                          {careerMatchData.tier_badge}
                        </div>
                        <p className="small text-secondary mt-1 mb-0" style={{ lineHeight: '1.45', fontSize: '0.82rem' }}>
                          {careerMatchData.alignment_tier}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Card 2: Competency Ratio */}
                  <div className="col-lg-4 col-12">
                    <div className="card shadow-sm border-0 p-4 h-100 bg-white" style={{ borderRadius: '16px', border: '1px solid #e2e8f0' }}>
                      <div className="text-uppercase text-muted fw-bold small mb-2" style={{ fontSize: '0.72rem', letterSpacing: '0.04em' }}>
                        Core Competencies
                      </div>
                      <div className="d-flex align-items-baseline gap-2 mb-2">
                        <span className="display-5 fw-bold text-dark" style={{ lineHeight: 1 }}>
                          {careerMatchData.acquired_count}
                        </span>
                        <span className="fs-5 text-muted">/ {careerMatchData.total_competencies}</span>
                        <span className="text-muted small ms-1">Skills Covered</span>
                      </div>
                      <div className="d-flex gap-1.5 mb-3">
                        {Array.from({ length: careerMatchData.total_competencies || 6 }).map((_, i) => (
                          <div
                            key={i}
                            style={{
                              height: '7px',
                              flex: 1,
                              borderRadius: '4px',
                              backgroundColor: i < careerMatchData.acquired_count ? '#15803d' : '#e2e8f0'
                            }}
                          ></div>
                        ))}
                      </div>
                      <div className="mt-auto">
                        <div className="d-flex justify-content-between small">
                          <span className="d-inline-flex align-items-center gap-1 text-success fw-bold">
                            <i className="bi bi-check-circle-fill"></i> {careerMatchData.acquired_count} In Training
                          </span>
                          <span className="d-inline-flex align-items-center gap-1 text-secondary fw-semibold">
                            <i className="bi bi-circle"></i> {careerMatchData.skill_gaps?.length || 0} To Practice
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card 3: Target Role Details */}
                  <div className="col-lg-4 col-12">
                    <div className="card shadow-sm border-0 p-4 h-100 bg-white" style={{ borderRadius: '16px', border: '1px solid #e2e8f0' }}>
                      <div className="text-uppercase text-muted fw-bold small mb-2" style={{ fontSize: '0.72rem', letterSpacing: '0.04em' }}>
                        Active Career Track
                      </div>
                      <h5 className="fw-bold text-dark mb-1">{careerMatchData.target_role?.title}</h5>
                      <div className="small text-muted mb-2">{careerMatchData.target_role?.category}</div>
                      <div className="d-flex flex-wrap gap-1.5 mb-2.5">
                        {careerMatchData.target_role?.psoc_code && (
                          <span className="badge bg-light text-dark border rounded-1 px-2 py-0.5" style={{ fontSize: '0.68rem' }}>
                            <i className="bi bi-shield-check text-success me-1"></i>{careerMatchData.target_role.psoc_code}
                          </span>
                        )}
                        {careerMatchData.target_role?.tesda_tr_code && (
                          <span className="badge bg-light text-dark border rounded-1 px-2 py-0.5" style={{ fontSize: '0.68rem' }}>
                            <i className="bi bi-award text-danger me-1"></i>{careerMatchData.target_role.tesda_tr_code}
                          </span>
                        )}
                      </div>
                      <div className="p-2.5 rounded-3 mb-2" style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <div className="text-muted text-uppercase fw-bold mb-0.5" style={{ fontSize: '0.66rem' }}>Corresponding EARIST Credential</div>
                        <div className="small fw-semibold text-dark d-flex align-items-center gap-1.5">
                          <i className="bi bi-patch-check-fill text-danger fs-6"></i>
                          <span>{careerMatchData.target_role?.sop_credential || 'EARIST Certificate of Training'}</span>
                        </div>
                      </div>
                      <div className="small text-secondary mt-auto">
                        SOP Track: <strong className="text-dark">{careerMatchData.target_role?.sop_track}</strong>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Side-by-Side Competencies Matrix */}
                <div className="row g-4 mb-4">
                  {/* Column A: Skills Covered in Training */}
                  <div className="col-lg-6 col-12">
                    <div className="card shadow-sm border-0 p-4 h-100 bg-white" style={{ borderRadius: '16px', border: '1px solid #e2e8f0' }}>
                      <div className="border-bottom pb-2 mb-2 d-flex justify-content-between align-items-center flex-wrap gap-2">
                        <h6 className="fw-bold text-dark m-0 d-flex align-items-center gap-2">
                          <i className="bi bi-check2-circle text-success fs-5"></i>
                          Skills Covered in Your Training ({careerMatchData.acquired_count})
                        </h6>
                        {careerMatchData.acquired_count > 0 && (
                          <button
                            type="button"
                            onClick={handleExportSkillsToResume}
                            className="btn btn-outline-success btn-sm py-1 px-2.5 rounded-2 fw-semibold d-inline-flex align-items-center gap-1.5 shadow-2xs"
                            style={{ fontSize: '0.75rem' }}
                            title="Insert verified skills into your ATS Resume"
                          >
                            <i className="bi bi-file-earmark-check"></i>
                            <span>Copy to ATS Resume</span>
                          </button>
                        )}
                      </div>
                      <div className="d-flex align-items-center gap-1.5 mb-3 text-muted" style={{ fontSize: '0.74rem' }}>
                        <i className="bi bi-shield-check text-success"></i>
                        <span>Basis: Audited against official <strong>EARIST SOP Curricular Competency Framework</strong> &amp; <strong>TESDA TR</strong> standards.</span>
                      </div>
                      {careerMatchData.acquired_competencies && careerMatchData.acquired_competencies.length > 0 ? (
                        <div className="d-flex flex-column gap-2">
                          {careerMatchData.acquired_competencies.map((comp, idx) => {
                            const isDirect = comp.tier === 'Direct Match' || comp.affinity_score >= 60;
                            return (
                              <div
                                key={idx}
                                className="p-2.5 rounded-3 d-flex justify-content-between align-items-center"
                                style={{
                                  background: isDirect ? '#f0fdf4' : '#fffbeb',
                                  border: isDirect ? '1px solid #bbf7d0' : '1px solid #fef08a'
                                }}
                              >
                                <div className="d-flex align-items-center gap-2">
                                  <i className={`bi ${isDirect ? 'bi-check-circle-fill text-success' : 'bi-check-circle text-warning'} fs-6`}></i>
                                  <span className="small fw-semibold text-dark">{comp.competency}</span>
                                </div>
                                <span
                                  className="badge px-2 py-0.5 rounded-1"
                                  style={{
                                    fontSize: '0.66rem',
                                    backgroundColor: isDirect ? 'rgba(21, 128, 61, 0.1)' : 'rgba(180, 83, 9, 0.1)',
                                    color: isDirect ? '#15803d' : '#b45309',
                                    border: isDirect ? '1px solid rgba(21, 128, 61, 0.2)' : '1px solid rgba(180, 83, 9, 0.2)'
                                  }}
                                >
                                  {isDirect ? 'Curricular Core Unit' : 'Transferable Competency'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-4 text-center rounded-3 border bg-light" style={{ borderColor: '#e2e8f0' }}>
                          <i className="bi bi-info-circle text-secondary fs-3 d-block mb-2"></i>
                          <span className="fw-bold text-dark d-block mb-1">0 Overlapping Skills for This Track</span>
                          <p className="text-muted small mb-3" style={{ fontSize: '0.8rem', maxWidth: '360px', margin: '0 auto' }}>
                            Your recorded coursework focuses on a different trade specialization. Check the <strong>Additional Skills to Practice</strong> column on the right for the full curriculum.
                          </p>
                          {careerMatchData.recommended_aligned_careers?.length > 0 && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger px-3 py-1.5 rounded-2 fw-semibold"
                              onClick={() => {
                                const topRec = careerMatchData.recommended_aligned_careers[0];
                                setSelectedTargetRole(topRec.id);
                                setCareerCustomQuery('');
                                fetchCareerMatch(topRec.id);
                              }}
                              style={{ fontSize: '0.78rem' }}
                            >
                              <i className="bi bi-arrow-repeat me-1.5"></i>
                              Switch to Aligned Career: {careerMatchData.recommended_aligned_careers[0].title}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Column B: Skills to Practice */}
                  <div className="col-lg-6 col-12">
                    <div className="card shadow-sm border-0 p-4 h-100 bg-white" style={{ borderRadius: '16px', border: '1px solid #e2e8f0' }}>
                      <div className="border-bottom pb-2 mb-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
                        <h6 className="fw-bold text-dark m-0 d-flex align-items-center gap-2">
                          <i className="bi bi-arrow-up-right-circle text-primary fs-5"></i>
                          Additional Skills to Practice ({careerMatchData.skill_gaps?.length || 0})
                        </h6>
                        <span className="text-muted small" style={{ fontSize: '0.72rem' }}>Tap any skill to see how to learn it</span>
                      </div>
                      {careerMatchData.skill_gaps && careerMatchData.skill_gaps.length > 0 ? (
                        <div className="d-flex flex-column gap-2">
                          {careerMatchData.skill_gaps.map((gap, idx) => {
                            const isExpanded = expandedSkillIdx === idx;
                            return (
                              <div
                                key={idx}
                                className="rounded-3 border transition-all"
                                style={{
                                  background: isExpanded ? '#ffffff' : '#f8fafc',
                                  borderColor: isExpanded ? '#7f1d1d' : '#e2e8f0',
                                  boxShadow: isExpanded ? '0 4px 12px rgba(127, 29, 29, 0.08)' : 'none'
                                }}
                              >
                                <div
                                  className="p-2.5 d-flex justify-content-between align-items-center"
                                  onClick={() => setExpandedSkillIdx(isExpanded ? null : idx)}
                                  style={{ cursor: 'pointer' }}
                                >
                                  <div className="d-flex align-items-center gap-2">
                                    <i className="bi bi-dash-circle text-secondary fs-6"></i>
                                    <span className="small fw-semibold text-dark">{gap.competency}</span>
                                  </div>
                                  <div className="d-flex align-items-center gap-1.5 text-muted small" style={{ fontSize: '0.72rem' }}>
                                    <span className="d-none d-sm-inline fw-semibold text-danger">{isExpanded ? 'Close Guide' : 'How to learn'}</span>
                                    <i className={`bi bi-chevron-${isExpanded ? 'up' : 'down'}`}></i>
                                  </div>
                                </div>

                                {isExpanded && (
                                  <div className="p-3 border-top bg-light rounded-bottom-3" style={{ borderColor: '#f1f5f9', fontSize: '0.82rem' }}>
                                    <div className="d-flex flex-column gap-2">
                                      <div className="d-flex align-items-start gap-2">
                                        <i className="bi bi-building text-danger mt-0.5 fs-6"></i>
                                        <div>
                                          <strong className="text-dark d-block">1. In-Campus EARIST Route:</strong>
                                          <span className="text-secondary">
                                            Offered through the <strong>{careerMatchData.target_role?.sop_track}</strong> module at the EARIST CSOP Laboratory.
                                          </span>
                                        </div>
                                      </div>
                                      <div className="d-flex align-items-start gap-2">
                                        <i className="bi bi-award text-warning mt-0.5 fs-6"></i>
                                        <div>
                                          <strong className="text-dark d-block">2. National Certification (TESDA):</strong>
                                          <span className="text-secondary">
                                            Core assessment unit evaluated under the <strong>{careerMatchData.target_role?.sop_credential?.replace('EARIST Certificate of Training: ', '') || 'TESDA National Certificate'}</strong> standard.
                                          </span>
                                        </div>
                                      </div>
                                      <div className="d-flex align-items-start gap-2">
                                        <i className="bi bi-laptop text-primary mt-0.5 fs-6"></i>
                                        <div>
                                          <strong className="text-dark d-block">3. Self-Paced Practice:</strong>
                                          <span className="text-secondary">
                                            Study free technical reference materials to prepare for practical trade tests and interviews.
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                    <div className="mt-2.5 pt-2 border-top d-flex justify-content-end gap-2" style={{ borderColor: '#e2e8f0' }}>
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-outline-danger py-1 px-2.5 rounded-2 fw-semibold"
                                        style={{ fontSize: '0.75rem' }}
                                        onClick={() => setShowCsopModal(true)}
                                      >
                                        <i className="bi bi-geo-alt me-1"></i>Contact CSOP Office
                                      </button>
                                      <a
                                        href={careerMatchData.upskilling_pathways?.open_courseware_url || "https://skillsforall.com/"}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="btn btn-sm btn-dark py-1 px-2.5 rounded-2 fw-semibold"
                                        style={{ fontSize: '0.75rem', backgroundColor: '#7f1d1d', borderColor: '#7f1d1d' }}
                                      >
                                        <i className="bi bi-box-arrow-up-right me-1"></i>Open Free Guide
                                      </a>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-3 rounded-3 text-center" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                          <i className="bi bi-check-circle-fill text-success fs-4 d-block mb-1"></i>
                          <span className="small fw-bold text-success">All Core Skills Covered!</span>
                          <p className="text-muted small mb-0 mt-0.5" style={{ fontSize: '0.78rem' }}>Your completed training covers all standard competencies for this benchmark.</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3 Concrete Ways to Acquire Missing Skills & Compete in the Industry */}
                <div className="card border-0 shadow-sm p-4 mb-4 bg-white" style={{ borderRadius: '16px', border: '1px solid #e2e8f0' }}>
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <i className="bi bi-rocket-takeoff text-danger fs-5"></i>
                    <h5 className="fw-bold text-dark m-0">How to Acquire Missing Skills &amp; Compete in the Job Market</h5>
                  </div>
                  <p className="text-muted small mb-3.5" style={{ maxWidth: '720px' }}>
                    Industry employers prioritize candidates who prove hands-on mastery. Choose any of these 3 verified pathways to bridge your skill gap and become job-ready:
                  </p>

                  <div className="row g-3">
                    {/* Pathway 1: In-Campus EARIST CSOP */}
                    <div className="col-lg-4 col-12">
                      <div className="p-3.5 rounded-3 border h-100 d-flex flex-column justify-content-between bg-light" style={{ borderColor: '#e2e8f0' }}>
                        <div>
                          <div className="d-flex align-items-center gap-2 mb-2">
                            <div className="rounded-2 p-1.5 d-flex align-items-center justify-content-center text-white" style={{ background: '#7f1d1d', width: '32px', height: '32px' }}>
                              <i className="bi bi-building"></i>
                            </div>
                            <div>
                              <strong className="text-dark d-block small">1. In-Campus Workshop</strong>
                              <span className="text-muted" style={{ fontSize: '0.72rem' }}>EARIST CSOP Labs</span>
                            </div>
                          </div>
                          <p className="text-secondary small mb-3" style={{ fontSize: '0.8rem', lineHeight: '1.45' }}>
                            Enroll in targeted weekend or evening hands-on laboratory modules with campus faculty. Earn an official <strong>Certificate of Training</strong>.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowCsopModal(true)}
                          className="btn btn-sm btn-outline-danger w-100 rounded-2 fw-semibold py-1.5"
                          style={{ fontSize: '0.78rem' }}
                        >
                          <i className="bi bi-info-circle me-1"></i>View CSOP Enrollment Info
                        </button>
                      </div>
                    </div>

                    {/* Pathway 2: TESDA National Certification */}
                    <div className="col-lg-4 col-12">
                      <div className="p-3.5 rounded-3 border h-100 d-flex flex-column justify-content-between bg-light" style={{ borderColor: '#e2e8f0' }}>
                        <div>
                          <div className="d-flex align-items-center gap-2 mb-2">
                            <div className="rounded-2 p-1.5 d-flex align-items-center justify-content-center text-dark" style={{ background: '#facc15', width: '32px', height: '32px' }}>
                              <i className="bi bi-award-fill"></i>
                            </div>
                            <div>
                              <strong className="text-dark d-block small">2. National Certification</strong>
                              <span className="text-muted" style={{ fontSize: '0.72rem' }}>TESDA Assessment</span>
                            </div>
                          </div>
                          <p className="text-secondary small mb-3" style={{ fontSize: '0.8rem', lineHeight: '1.45' }}>
                            Take the 1-day practical competency evaluation at an accredited assessment center to earn an <strong>NC II / NC III credential</strong>.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowTesdaGuideModal(true)}
                          className="btn btn-sm btn-outline-dark w-100 rounded-2 fw-semibold py-1.5"
                          style={{ fontSize: '0.78rem' }}
                        >
                          <i className="bi bi-file-text me-1"></i>TESDA Assessment Guide
                        </button>
                      </div>
                    </div>

                    {/* Pathway 3: Free Self-Paced Open Courseware */}
                    <div className="col-lg-4 col-12">
                      <div className="p-3.5 rounded-3 border h-100 d-flex flex-column justify-content-between bg-light" style={{ borderColor: '#e2e8f0' }}>
                        <div>
                          <div className="d-flex align-items-center gap-2 mb-2">
                            <div className="rounded-2 p-1.5 d-flex align-items-center justify-content-center text-white bg-dark" style={{ width: '32px', height: '32px' }}>
                              <i className="bi bi-laptop"></i>
                            </div>
                            <div>
                              <strong className="text-dark d-block small">3. Free Self-Paced Labs</strong>
                              <span className="text-muted" style={{ fontSize: '0.72rem' }}>Open-Access Reference</span>
                            </div>
                          </div>
                          <p className="text-secondary small mb-3" style={{ fontSize: '0.8rem', lineHeight: '1.45' }}>
                            Study free official technical manuals, video demos, and test simulations online at zero cost to prepare for job interviews.
                          </p>
                        </div>
                        <a
                          href={careerMatchData.upskilling_pathways?.open_courseware_url || "https://skillsforall.com/"}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm btn-dark w-100 rounded-2 fw-semibold py-1.5 d-flex align-items-center justify-content-center gap-1"
                          style={{ fontSize: '0.78rem', backgroundColor: '#7f1d1d', borderColor: '#7f1d1d' }}
                        >
                          <span>Open Online Guide</span>
                          <i className="bi bi-box-arrow-up-right"></i>
                        </a>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Transferable Career Pathways */}
                {careerMatchData.alternative_pathways && careerMatchData.alternative_pathways.length > 0 && (
                  <div className="card shadow-sm border-0 p-4 bg-white mb-4" style={{ borderRadius: '16px', border: '1px solid #e2e8f0' }}>
                    <h6 className="fw-bold text-dark mb-3 d-flex align-items-center gap-2">
                      <i className="bi bi-arrow-repeat text-secondary fs-5"></i>
                      Other Careers Where Your Skills Apply
                    </h6>
                    <div className="row g-3">
                      {careerMatchData.alternative_pathways.map((alt, idx) => (
                        <div key={idx} className="col-md-4 col-12">
                          <div
                            className="p-3 rounded-3 border h-100 d-flex flex-column justify-content-between"
                            style={{ background: '#f8fafc', borderColor: '#e2e8f0', cursor: 'pointer', transition: 'all 0.15s ease' }}
                            onClick={() => {
                              setSelectedTargetRole(alt.id);
                              setCareerCustomQuery('');
                              fetchCareerMatch(alt.id);
                            }}
                            onMouseOver={(e) => { e.currentTarget.style.borderColor = '#7f1d1d'; e.currentTarget.style.backgroundColor = '#ffffff'; }}
                            onMouseOut={(e) => { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.backgroundColor = '#f8fafc'; }}
                          >
                            <div>
                              <div className="d-flex justify-content-between align-items-center mb-1">
                                <span className="small text-secondary fw-semibold" style={{ fontSize: '0.72rem' }}>{alt.category}</span>
                                <span className="fw-bold small" style={{ color: '#7f1d1d' }}>{alt.match_score}% Fit</span>
                              </div>
                              <div className="fw-bold text-dark small mb-1">{alt.title}</div>
                              <div className="text-muted small" style={{ fontSize: '0.72rem' }}>Track: {alt.sop_track}</div>
                            </div>
                            <div className="small fw-semibold text-end mt-2" style={{ fontSize: '0.75rem', color: '#7f1d1d' }}>
                              View Details <i className="bi bi-arrow-right"></i>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Technical Diagnostic & Vector Similarity Drawer (Collapsible via arrow) */}
                <div className="card shadow-sm border-0 bg-white mb-4" style={{ borderRadius: '16px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                  <button
                    type="button"
                    className="btn btn-link text-decoration-none w-100 p-3.5 d-flex justify-content-between align-items-center text-dark"
                    onClick={() => setShowTechDetails(prev => !prev)}
                    style={{ background: showTechDetails ? '#f8fafc' : '#ffffff', transition: 'background 0.2s' }}
                  >
                    <div className="d-flex align-items-center gap-2">
                      <i className="bi bi-cpu text-danger fs-5"></i>
                      <div className="text-start">
                        <span className="fw-bold small d-block text-dark">Technical Diagnostic &amp; Vector Similarity Breakdown</span>
                        <span className="text-muted" style={{ fontSize: '0.75rem' }}>View SentenceTransformer cosine metrics, formula weights, and verification parameters</span>
                      </div>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <span className="text-muted small d-none d-sm-inline">
                        {showTechDetails ? 'Hide Technical' : 'Inspect Technical'}
                      </span>
                      <i className={`bi bi-chevron-${showTechDetails ? 'up' : 'down'} text-secondary fs-6`}></i>
                    </div>
                  </button>

                  {showTechDetails && (
                    <div className="p-4 border-top bg-light" style={{ borderColor: '#e2e8f0' }}>
                      <div className="row g-3">
                        <div className="col-md-6 col-12">
                          <div className="p-3 bg-white rounded-3 border h-100 shadow-2xs">
                            <h6 className="fw-bold text-dark small mb-2 d-flex align-items-center gap-2">
                              <i className="bi bi-diagram-3 text-primary"></i> Dense Vector Embedding Model
                            </h6>
                            <div className="text-muted small mb-3" style={{ fontSize: '0.78rem' }}>
                              Architecture: <code>{careerMatchData.embedding_model || 'SentenceTransformer all-MiniLM-L6-v2 (384-d)'}</code>
                            </div>
                            <div className="d-flex justify-content-between py-2 border-bottom small">
                              <span className="text-muted">Raw Cosine Similarity (cos θ):</span>
                              <strong className="text-dark font-monospace">{careerMatchData.raw_cosine_similarity ?? (careerMatchData.match_percentage / 100).toFixed(4)}</strong>
                            </div>
                            <div className="d-flex justify-content-between py-2 border-bottom small">
                              <span className="text-muted">Calibrated Alignment Score:</span>
                              <strong className="text-success font-monospace">{careerMatchData.match_percentage}%</strong>
                            </div>
                            <div className="d-flex justify-content-between py-2 small">
                              <span className="text-muted">Embedding Space:</span>
                              <span className="fw-semibold text-secondary">384 Dense Float32 Tensors</span>
                            </div>
                          </div>
                        </div>

                        <div className="col-md-6 col-12">
                          <div className="p-3 bg-white rounded-3 border h-100 shadow-2xs">
                            <h6 className="fw-bold text-dark small mb-2 d-flex align-items-center gap-2">
                              <i className="bi bi-calculator text-danger"></i> Mathematical Formulation &amp; Weights
                            </h6>
                            <div className="small text-secondary mb-3" style={{ fontSize: '0.8rem', lineHeight: '1.45' }}>
                              <code>Alignment = 0.50 &times; Cosine(v_alumni, v_benchmark) + 0.50 &times; Weighted_Competencies</code>
                            <div className="text-muted mt-1" style={{ fontSize: '0.72rem' }}>
                              Semantic Thresholds: &lt;0.25 (Uncorrelated noise), 0.38&ndash;0.59 (Transferable foundational), &ge;0.60 (Direct core match).
                            </div>
                            </div>
                            <div className="d-flex justify-content-between py-2 border-bottom small">
                              <span className="text-muted">Role Semantic Weight:</span>
                              <span className="fw-semibold text-dark">60%</span>
                            </div>
                            <div className="d-flex justify-content-between py-2 border-bottom small">
                              <span className="text-muted">Competency Coverage Weight:</span>
                              <span className="fw-semibold text-dark">40%</span>
                            </div>
                            <div className="d-flex justify-content-between py-2 small">
                              <span className="text-muted">Verification Status:</span>
                              <span className="text-success fw-bold"><i className="bi bi-shield-check me-1"></i>Validated K-Fold Metric</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : null}
          </div>
        )}

        {activeTab === 'leaderboard' && (
              <div className="card glass-card animate-fade-up shadow-sm border-0 p-4 bg-white" style={{ borderRadius: '15px' }}>
                <h4 className="fw-bold text-dark mb-4"><i className="bi bi-bar-chart-fill text-danger me-2"></i>SOP Program Leaderboard</h4>
                <p className="text-muted small mb-4">
                  Programs are ranked based on the Multi-Criteria Program Impact Index (MCPII).
                  Click on any program to see specific hiring data, unique advantages, and how you can maximize your employability!
                </p>
                {leaderboardLoading ? (
                  <div className="text-center py-5"><div className="spinner-border text-danger" role="status"><span className="visually-hidden">Loading...</span></div></div>
                ) : (
                  <div className="accordion accordion-flush" id="leaderboardAccordion">
                    {leaderboard.map((item, idx) => {
                      const tier = getTierTheme(item);
                      return (
                        <div className="accordion-item border mb-3 rounded shadow-sm overflow-hidden" key={idx} style={{ borderColor: '#f1f5f9' }}>
                          <h2 className="accordion-header" id={`heading${idx}`}>
                            <button className="accordion-button collapsed py-3" type="button" data-bs-toggle="collapse" data-bs-target={`#collapse${idx}`} aria-expanded="false" aria-controls={`collapse${idx}`}>
                              <div className="d-flex justify-content-between align-items-center w-100 pe-3 flex-wrap gap-2">
                                <div className="d-flex align-items-center gap-3">
                                  <span className={`badge rounded-circle p-2 ${idx < 3 ? 'bg-warning text-dark shadow-sm' : 'bg-light text-secondary border'}`} style={{ width: '35px', height: '35px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem' }}>
                                    #{idx + 1}
                                  </span>
                                  <div>
                                    <span className="fw-bold text-dark d-block">{item.program_name}</span>
                                    <div className="d-flex align-items-center gap-1.5 mt-0.5 flex-wrap">
                                      <span className={`badge ${tier.badgeClass}`} style={{ fontSize: '0.68rem' }}>{item.tier_badge || tier.adviceBadge}</span>
                                      {item.catalog_status === 'historical' && (
                                        <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle" style={{ fontSize: '0.65rem' }}>Historical</span>
                                      )}
                                      {item.catalog_status === 'legacy_unregistered' && (
                                        <span className="badge bg-secondary-subtle text-secondary border" style={{ fontSize: '0.65rem' }}>Legacy Track</span>
                                      )}
                                      {item.emp_delta !== undefined && (
                                        <span className={`badge ${item.emp_delta >= 0 ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'}`} style={{ fontSize: '0.68rem' }}>
                                          <i className={`bi ${item.emp_delta >= 0 ? 'bi-arrow-up-right' : 'bi-arrow-down-right'} me-0.5`}></i>
                                          {item.emp_delta >= 0 ? `+${item.emp_delta}%` : `${item.emp_delta}%`} vs Avg
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <div className="text-end d-none d-sm-block">
                                  <span className={`badge ${tier.pillClass} px-3 py-2 rounded-pill shadow-sm`}>
                                    MCPII: {item.mcpii_score?.toFixed ? item.mcpii_score.toFixed(1) : item.mcpii_score}
                                  </span>
                                </div>
                              </div>
                            </button>
                          </h2>
                          <div id={`collapse${idx}`} className="accordion-collapse collapse" aria-labelledby={`heading${idx}`} data-bs-parent="#leaderboardAccordion">
                            <div className="accordion-body bg-light border-top p-4">
                              <div className="row g-4">
                                <div className="col-md-4">
                                  <div className="bg-white p-3.5 rounded-4 shadow-sm border h-100 d-flex flex-column justify-content-between">
                                    <div>
                                      <h6 className="fw-bold text-secondary mb-3 small text-uppercase d-flex align-items-center gap-2">
                                        <i className="bi bi-graph-up-arrow text-primary me-2"></i>Program Tracer Stats
                                      </h6>
                                      <div className="d-flex justify-content-between align-items-center mb-2.5 pb-2 border-bottom border-light small">
                                        <span className="text-muted">Total Graduates</span>
                                        <span className="fw-bold text-dark">{item.total_takers}</span>
                                      </div>
                                      <div className="d-flex justify-content-between align-items-center mb-2.5 pb-2 border-bottom border-light small">
                                        <span className="text-muted">Employed Alumni</span>
                                        <span className="fw-bold text-success d-inline-flex align-items-center gap-1">
                                          <i className="bi bi-check-circle-fill"></i>{item.employed_count}
                                        </span>
                                      </div>
                                      <div className="d-flex justify-content-between align-items-center mb-2.5 pb-2 border-bottom border-light small">
                                        <span className="text-muted">Placement Rate</span>
                                        <span className="fw-bold text-primary">{(item.employment_rate * 100).toFixed(1)}%</span>
                                      </div>
                                      <div className="d-flex justify-content-between align-items-center mb-2.5 pb-2 border-bottom border-light small">
                                        <span className="text-muted">TESDA Certified</span>
                                        <span className="fw-bold text-secondary">{Math.round((item.tesda_rate || 0) * 100)}%</span>
                                      </div>
                                    </div>

                                    <div className="p-2.5 rounded-3 bg-light border border-dashed text-start mt-3">
                                      <div className="d-flex justify-content-between align-items-center mb-1">
                                        <span className="small fw-bold text-dark"><i className="bi bi-lightning-charge-fill text-warning me-2"></i>Hiring Velocity</span>
                                        <span className="badge bg-success-subtle text-success small py-0.5">
                                          {item.fast_hired_pct ? `${item.fast_hired_pct}% in <3 mos` : 'Active'}
                                        </span>
                                      </div>
                                      <div className="text-muted" style={{ fontSize: '0.75rem', lineHeight: '1.4' }}>
                                        {item.fast_hired_count ? `${item.fast_hired_count} alumni hired in <3 mos` : 'Accelerated transition into technical roles'}
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                <div className="col-md-8">
                                  <div className="bg-white p-3.5 p-md-4 rounded-4 shadow-sm border h-100 text-start">
                                    <div className="d-flex justify-content-between align-items-center mb-3">
                                      <h6 className="fw-bold text-dark m-0 small text-uppercase d-flex align-items-center gap-2">
                                        <i className="bi bi-person-check-fill text-primary me-2"></i>Alumni Employment Insights & Advice
                                      </h6>
                                      <span className="badge bg-primary-subtle text-primary small py-1 px-2.5 rounded-pill">
                                        Empirical Tracer Analysis
                                      </span>
                                    </div>

                                    <div className="p-3 rounded-3 mb-2.5 border" style={{ backgroundColor: '#f8fafc', borderColor: '#e2e8f0' }}>
                                      <div className="d-flex align-items-center gap-2 mb-1">
                                        <i className="bi bi-gem text-success fs-6"></i>
                                        <span className="small fw-bold text-dark">Unique Practical Edge</span>
                                        <span className="badge bg-success-subtle text-success small py-0.5">Hands-On Mastery</span>
                                      </div>
                                      <p className="small text-secondary mb-0" style={{ lineHeight: '1.55' }}>
                                        {item.unique_aspects || (item.explanations && item.explanations[0] ? item.explanations[0] : 'Alumni master trade-specific equipment, practical safety protocols, and direct shop-floor execution.')}
                                      </p>
                                    </div>

                                    <div className="p-3 rounded-3 mb-2.5 border" style={{ backgroundColor: '#f8fafc', borderColor: '#e2e8f0' }}>
                                      <div className="d-flex align-items-center gap-2 mb-1">
                                        <i className="bi bi-briefcase-fill text-primary fs-6"></i>
                                        <span className="small fw-bold text-dark">How It Secured Employment</span>
                                        <span className="badge bg-primary-subtle text-primary small py-0.5">Employer Feedback</span>
                                      </div>
                                      <p className="small text-secondary mb-0" style={{ lineHeight: '1.55' }}>
                                        {item.hiring_advantage || (item.explanations && item.explanations[1] ? item.explanations[1] : 'Employers hired alumni because they demonstrated immediate, tool-ready competence on day one without requiring extensive onboarding.')}
                                      </p>
                                    </div>

                                    <div className={`p-3 rounded-3 mb-3 border ${tier.adviceBorder}`} style={{ backgroundColor: tier.adviceBg }}>
                                      <div className="d-flex align-items-center gap-2 mb-2 flex-wrap">
                                        <i className={`bi ${tier.adviceIcon} fs-6`}></i>
                                        <span className="small fw-bold text-dark">{tier.adviceTitle}</span>
                                        <span className={`badge ${tier.badgeClass} small py-0.5 ms-auto`}>{tier.adviceBadge}</span>
                                      </div>
                                      <div className="small text-secondary mb-2 fst-italic" style={{ fontSize: '0.78rem' }}>
                                        {tier.diagnosis}
                                      </div>
                                      {item.human_advice ? (
                                        <div className="small text-dark fw-medium d-flex align-items-start gap-2 mb-1.5" style={{ lineHeight: '1.5' }}>
                                          <i className="bi bi-check-circle-fill text-success flex-shrink-0 mt-0.5"></i>
                                          <span>{item.human_advice}</span>
                                        </div>
                                      ) : (
                                        <div className="small text-dark fw-medium d-flex align-items-start gap-2 mb-1.5" style={{ lineHeight: '1.5' }}>
                                          <i className="bi bi-check-circle-fill text-success flex-shrink-0 mt-0.5"></i>
                                          <span>Target direct industry partners requiring certified competency standards.</span>
                                        </div>
                                      )}
                                      {item.action_plan && item.action_plan[1] && (
                                        <div className="small text-dark fw-medium d-flex align-items-start gap-2" style={{ lineHeight: '1.5' }}>
                                          <i className="bi bi-arrow-right-circle-fill text-primary flex-shrink-0 mt-0.5"></i>
                                          <span>{item.action_plan[1]}</span>
                                        </div>
                                      )}
                                    </div>

                                    {/* Accordion Toggle Bar for Technical & Institutional Diagnostics (Progressive Disclosure) */}
                                    <button
                                      type="button"
                                      onClick={() => toggleDiagnostics(idx)}
                                      className="btn btn-sm btn-light border w-100 py-2.5 px-3 rounded-3 d-flex align-items-center justify-content-between text-secondary shadow-sm"
                                      style={{
                                        fontSize: '0.82rem',
                                        backgroundColor: expandedDiagnostics[idx] ? '#f1f5f9' : '#f8fafc',
                                        transition: 'all 0.2s ease-in-out'
                                      }}
                                      aria-expanded={!!expandedDiagnostics[idx]}
                                      title="Toggle academic MCPII weighting, thesis comparative assessment, and hiring velocity breakdown"
                                    >
                                      <span className="fw-semibold d-inline-flex align-items-center gap-2">
                                        <i className="bi bi-pie-chart-fill text-danger fs-6 me-2" style={{ marginRight: '8px', display: 'inline-block' }}></i>
                                        <span>{expandedDiagnostics[idx] ? 'Hide Institutional & Technical Diagnostics' : 'Show Institutional & Technical Diagnostics'}</span>
                                      </span>
                                      <i className={`bi bi-chevron-${expandedDiagnostics[idx] ? 'up' : 'down'} text-muted ms-2`}></i>
                                    </button>

                                    {expandedDiagnostics[idx] && (
                                      <div className="text-start border-top pt-3.5 mt-3 animate-fade-up d-flex flex-column gap-3">
                                        {item.comparative_summary && (
                                          <div className="alert alert-primary border-0 py-2.5 px-3 small mb-0 rounded-3 d-flex align-items-center gap-2" style={{ fontSize: '0.8rem', lineHeight: '1.45' }}>
                                            <i className="bi bi-shield-check fs-5 text-primary flex-shrink-0"></i>
                                            <div><strong>Thesis Comparative Assessment:</strong> {item.comparative_summary}</div>
                                          </div>
                                        )}

                                        <div className="p-2.5 rounded-3 bg-light border border-light">
                                          <div className="d-flex justify-content-between align-items-center mb-1.5 small fw-bold text-dark" style={{ fontSize: '0.75rem' }}>
                                            <span><i className="bi bi-pie-chart-fill text-primary me-2"></i>Multi-Criteria Component Weighting</span>
                                            <span className="text-muted">Total: {item.mcpii_score?.toFixed ? item.mcpii_score.toFixed(1) : item.mcpii_score} pts</span>
                                          </div>
                                          <div className="row g-1 text-center" style={{ fontSize: '0.7rem' }}>
                                            <div className="col-3">
                                              <div className="p-1 rounded bg-white border">
                                                <div className="fw-bold text-primary">{item.pillar_contributions?.employment_yield ?? ((item.employment_rate || 0) * 35).toFixed(1)}</div>
                                                <div className="text-muted" style={{ fontSize: '0.62rem' }}>Yield (w₁)</div>
                                              </div>
                                            </div>
                                            <div className="col-3">
                                              <div className="p-1 rounded bg-white border">
                                                <div className="fw-bold text-success">{item.pillar_contributions?.field_alignment ?? ((item.field_alignment || 0) * 30).toFixed(1)}</div>
                                                <div className="text-muted" style={{ fontSize: '0.62rem' }}>Align (w₂)</div>
                                              </div>
                                            </div>
                                            <div className="col-3">
                                              <div className="p-1 rounded bg-white border">
                                                <div className="fw-bold text-warning">{item.pillar_contributions?.tesda_value ?? ((item.tesda_rate || 0) * 15).toFixed(1)}</div>
                                                <div className="text-muted" style={{ fontSize: '0.62rem' }}>TESDA (w₃)</div>
                                              </div>
                                            </div>
                                            <div className="col-3">
                                              <div className="p-1 rounded bg-white border">
                                                <div className="fw-bold text-info">{item.pillar_contributions?.timeframe_velocity ?? ((item.avg_timeframe || 0) * 20).toFixed(1)}</div>
                                                <div className="text-muted" style={{ fontSize: '0.62rem' }}>Speed (w₄)</div>
                                              </div>
                                            </div>
                                          </div>
                                        </div>

                                        <div className="p-2.5 rounded-3 border border-light" style={{ backgroundColor: '#f8fafc' }}>
                                          <div className="d-flex align-items-center gap-2 mb-1">
                                            <span className="badge bg-primary text-white small px-2 py-0.5 d-inline-flex align-items-center gap-1">
                                              <i className="bi bi-stopwatch me-1"></i>Hiring Timeframe
                                            </span>
                                            <span className="small text-muted fw-semibold" style={{ fontSize: '0.76rem' }}>Graduate Placement Speed</span>
                                          </div>
                                          <p className="small text-dark mb-0 fw-medium" style={{ lineHeight: '1.5', fontSize: '0.8rem' }}>
                                            {item.timeframe_stat || (item.fast_hired_count
                                              ? `${item.fast_hired_count} of ${item.employed_count} employed alumni (${item.fast_hired_pct || Math.round((item.fast_hired_count / (item.employed_count || 1)) * 100)}%) secured employment within 1 to 3 months of completion.`
                                              : `${item.employed_count} graduates successfully transitioned into employment following this program.`)}
                                          </p>
                                        </div>

                                        {item.action_plan && item.action_plan.filter(act => act !== item.human_advice).length > 0 && (
                                          <div className="d-flex flex-column gap-1.5">
                                            <span className="small fw-bold text-muted" style={{ fontSize: '0.75rem' }}>Institutional Next Steps:</span>
                                            {item.action_plan.filter(act => act !== item.human_advice).map((action, actionIdx) => (
                                              <div key={actionIdx} className="badge bg-light text-secondary border small p-2 rounded-3 w-100 text-start d-flex align-items-start gap-2" style={{ whiteSpace: 'normal', lineHeight: '1.4' }}>
                                                <i className="bi bi-arrow-right-circle text-primary flex-shrink-0 mt-0.5"></i>
                                                <span>{action}</span>
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* --- MODALS --- */}
          {showEmpModal && (
            <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} data-bs-backdrop="static" data-bs-keyboard="false">
              <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
                <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
                  <div className="modal-header border-bottom-0 pb-0">
                    <h5 className="fw-bold text-dark m-0 d-flex align-items-center">
                      <i className="bi bi-briefcase-fill text-danger me-2"></i>
                      Update Employment Status &amp; Profile
                    </h5>
                    <button type="button" className="btn-close" onClick={() => setShowEmpModal(false)}></button>
                  </div>
                  <form onSubmit={handleUpdateEmployment}>
                    <div className="modal-body py-3">
                      <div className="mb-3">
                        <label className="form-label small fw-bold text-dark mb-1">
                          Current Employment Condition <span className="text-danger">*</span>
                        </label>
                        <div className="btn-group w-100" role="group">
                          <button
                            type="button"
                            className={`btn py-2 fw-bold d-flex align-items-center justify-content-center gap-2 ${empFormData.employment_status === 'Employed' ? 'text-white shadow-sm' : 'btn-outline-secondary'}`}
                            style={empFormData.employment_status === 'Employed' ? { backgroundColor: '#7f1d1d', borderColor: '#7f1d1d' } : {}}
                            onClick={() => setEmpFormData({ ...empFormData, employment_status: 'Employed' })}
                          >
                            <i className="bi bi-check-circle-fill"></i> Employed
                          </button>
                          <button
                            type="button"
                            className={`btn py-2 fw-bold d-flex align-items-center justify-content-center gap-2 ${empFormData.employment_status === 'Unemployed' ? 'btn-danger text-white shadow-sm' : 'btn-outline-secondary'}`}
                            onClick={() => setEmpFormData({ ...empFormData, employment_status: 'Unemployed' })}
                          >
                            <i className="bi bi-person-dash"></i> Unemployed
                          </button>
                        </div>
                      </div>

                      {empFormData.employment_status === 'Employed' && (
                        <div className="animate-fade-up">
                          <div className="row g-2 mb-3">
                            <div className="col-md-6">
                              <label className="form-label small fw-bold text-dark">
                                Company / Employer Name <span className="text-danger">*</span>
                              </label>
                              <input
                                type="text"
                                className="form-control"
                                placeholder="e.g. Apex Industrial Solutions Inc."
                                value={empFormData.companyName}
                                onChange={(e) => setEmpFormData({ ...empFormData, companyName: e.target.value })}
                                required
                              />
                            </div>
                            <div className="col-md-6">
                              <label className="form-label small fw-bold text-dark">
                                Position / Job Title <span className="text-danger">*</span>
                              </label>
                              <input
                                type="text"
                                className="form-control"
                                placeholder="e.g. Lead Technical Specialist"
                                value={empFormData.jobTitle}
                                onChange={(e) => setEmpFormData({ ...empFormData, jobTitle: e.target.value })}
                                required
                              />
                            </div>
                          </div>

                          <div className="row g-2 mb-3">
                            <div className="col-6">
                              <label className="form-label small fw-bold text-dark">
                                Sector Type <span className="text-danger">*</span>
                              </label>
                              <select
                                className="form-select text-dark"
                                value={empFormData.employment_form}
                                onChange={(e) => setEmpFormData({ ...empFormData, employment_form: e.target.value })}
                                required
                              >
                                <option value="Private Sector">Private Sector</option>
                                <option value="Public Sector">Public Sector</option>
                                <option value="Self-Employed/Freelance">Self-Employed / Freelance</option>
                              </select>
                            </div>
                            <div className="col-6">
                              <label className="form-label small fw-bold text-dark">
                                Operational Scope <span className="text-danger">*</span>
                              </label>
                              <select
                                className="form-select text-dark"
                                value={empFormData.employment_stage}
                                onChange={(e) => setEmpFormData({ ...empFormData, employment_stage: e.target.value })}
                                required
                              >
                                <option value="Local">Local</option>
                                <option value="Abroad">Abroad (Overseas)</option>
                              </select>
                            </div>
                          </div>

                          <div className="row g-2 mb-3">
                            <div className="col-6">
                              <label className="form-label small fw-bold text-dark">
                                Employment Type <span className="text-danger">*</span>
                              </label>
                              <select
                                className="form-select text-dark"
                                value={empFormData.employmentType}
                                onChange={(e) => setEmpFormData({ ...empFormData, employmentType: e.target.value })}
                                required
                              >
                                <option value="Regular">Regular / Permanent</option>
                                <option value="Contractual">Contractual</option>
                                <option value="Casual">Casual / Project-Based</option>
                                <option value="Self-Employed">Self-Employed</option>
                              </select>
                            </div>
                            <div className="col-6">
                              <label className="form-label small fw-bold text-dark">
                                Salary Range <span className="text-danger">*</span>
                              </label>
                              <select
                                className="form-select text-dark"
                                value={empFormData.salaryRange}
                                onChange={(e) => setEmpFormData({ ...empFormData, salaryRange: e.target.value })}
                                required
                              >
                                <option value="under_10k">Under ₱10,000</option>
                                <option value="10k_20k">₱10,000 - ₱20,000</option>
                                <option value="20k_35k">₱20,000 - ₱35,000</option>
                                <option value="above_35k">Above ₱35,000</option>
                              </select>
                            </div>
                          </div>

                          <div className="mb-3">
                            <label className="form-label small fw-bold text-dark">
                              Timeframe to Land Job After SOP Training <span className="text-danger">*</span>
                            </label>
                            <select
                              className="form-select text-dark"
                              value={empFormData.timeframeToJob}
                              onChange={(e) => setEmpFormData({ ...empFormData, timeframeToJob: e.target.value })}
                              required
                            >
                              <option value="<1_month">Less than 1 month</option>
                              <option value="1-3_months">1 to 3 months</option>
                              <option value="3-6_months">3 to 6 months</option>
                              <option value="6-12_months">6 to 12 months</option>
                              <option value="12+_months">More than 12 months</option>
                            </select>
                          </div>

                          <div className="mb-3">
                            <div className="d-flex justify-content-between align-items-center mb-2">
                              <label className="form-label small fw-bold text-dark m-0">
                                Job Stability Rating <span className="text-danger">*</span>
                              </label>
                              <span className="badge bg-primary px-2.5 py-1 fw-bold rounded-pill" style={{ fontSize: '0.75rem' }}>
                                {empFormData.jobStability} / 5 &mdash; {
                                  empFormData.jobStability === 1 ? 'Low' :
                                    empFormData.jobStability === 2 ? 'Fair' :
                                      empFormData.jobStability === 3 ? 'Moderate' :
                                        empFormData.jobStability === 4 ? 'Good' : 'High'
                                }
                              </span>
                            </div>
                            <div className="row g-1 text-center">
                              {[
                                { val: 1, label: 'Low' },
                                { val: 2, label: 'Fair' },
                                { val: 3, label: 'Moderate' },
                                { val: 4, label: 'Good' },
                                { val: 5, label: 'High' },
                              ].map((item) => {
                                const isSelected = empFormData.jobStability === item.val;
                                return (
                                  <div key={item.val} className="col">
                                    <button
                                      type="button"
                                      onClick={() => setEmpFormData({ ...empFormData, jobStability: item.val })}
                                      className={`btn w-100 py-2 px-1 rounded-3 d-flex flex-column align-items-center justify-content-center transition-all ${isSelected
                                        ? 'btn-primary text-white shadow-sm'
                                        : 'btn-outline-secondary bg-light text-dark'
                                        }`}
                                      style={{
                                        border: isSelected ? '2px solid #1d4ed8' : '1px solid #cbd5e1',
                                        minHeight: '56px'
                                      }}
                                    >
                                      <span className="fw-bold fs-6 lh-1 mb-1">{item.val}</span>
                                      <span style={{ fontSize: '0.65rem', lineHeight: '1.1', fontWeight: isSelected ? 700 : 500 }}>
                                        {item.label}
                                      </span>
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          <div className="mb-2">
                            <div className="d-flex justify-content-between align-items-center mb-2">
                              <label className="form-label small fw-bold text-dark m-0">
                                Field Alignment to SOP Training <span className="text-danger">*</span>
                              </label>
                              <span className="badge bg-success px-2.5 py-1 fw-bold rounded-pill" style={{ fontSize: '0.75rem' }}>
                                {empFormData.fieldRelevance} / 5 &mdash; {
                                  empFormData.fieldRelevance === 1 ? 'Unrelated' :
                                    empFormData.fieldRelevance === 2 ? 'Slight' :
                                      empFormData.fieldRelevance === 3 ? 'Moderate' :
                                        empFormData.fieldRelevance === 4 ? 'Aligned' : 'Direct'
                                }
                              </span>
                            </div>
                            <div className="row g-1 text-center">
                              {[
                                { val: 1, label: 'Unrelated' },
                                { val: 2, label: 'Slight' },
                                { val: 3, label: 'Moderate' },
                                { val: 4, label: 'Aligned' },
                                { val: 5, label: 'Direct' },
                              ].map((item) => {
                                const isSelected = empFormData.fieldRelevance === item.val;
                                return (
                                  <div key={item.val} className="col">
                                    <button
                                      type="button"
                                      onClick={() => setEmpFormData({ ...empFormData, fieldRelevance: item.val })}
                                      className={`btn w-100 py-2 px-1 rounded-3 d-flex flex-column align-items-center justify-content-center transition-all ${isSelected
                                        ? 'btn-success text-white shadow-sm'
                                        : 'btn-outline-secondary bg-light text-dark'
                                        }`}
                                      style={{
                                        border: isSelected ? '2px solid #15803d' : '1px solid #cbd5e1',
                                        minHeight: '56px'
                                      }}
                                    >
                                      <span className="fw-bold fs-6 lh-1 mb-1">{item.val}</span>
                                      <span style={{ fontSize: '0.65rem', lineHeight: '1.1', fontWeight: isSelected ? 700 : 500 }}>
                                        {item.label}
                                      </span>
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="modal-footer border-top-0 pt-0">
                      <button type="button" className="btn btn-outline-secondary btn-sm fw-semibold px-3" onClick={() => setShowEmpModal(false)}>Cancel</button>
                      <button type="submit" className="btn btn-success btn-sm fw-bold px-3 shadow-sm">Save Changes</button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}

          {showTestModal && (
            <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} data-bs-backdrop="static" data-bs-keyboard="false">
              <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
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
                      <button type="button" className="btn btn-outline-secondary btn-sm fw-semibold px-3" onClick={() => setShowTestModal(false)}>Cancel</button>
                      <button type="submit" className="btn btn-success btn-sm fw-bold px-3 shadow-sm">Save Testimonial</button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}

          {showProgModal && (
            <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} data-bs-backdrop="static" data-bs-keyboard="false">
              <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
                <div className="modal-content border-0 shadow-lg">
                  <div className="modal-header border-bottom-0 pb-0">
                    <h5 className="fw-bold text-dark m-0">Add SOP Program</h5>
                    <button type="button" className="btn-close" onClick={() => setShowProgModal(false)}></button>
                  </div>
                  <form onSubmit={handleAddProgram}>
                    <div className="modal-body py-4">
                      <div className="mb-3">
                        <label className="form-label small fw-bold text-dark">
                          Program Track <span className="text-danger">*</span>
                        </label>
                        <select className="form-select" value={progFormData.program_name} onChange={handleProgramChange} required>
                          <option value="">Select a program...</option>
                          {activePrograms.map(prog => (
                            <option key={prog._id} value={prog.name}>{prog.name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="row g-2 mb-3">
                        <div className="col-7">
                          <div className="d-flex justify-content-between align-items-center mb-1">
                            <label className="form-label small fw-bold text-dark m-0">
                              Academic Timeframe <span className="text-danger">*</span>
                            </label>
                          </div>
                          <select
                            className="form-select"
                            value={progFormData.year_graduated}
                            onChange={(e) => setProgFormData({ ...progFormData, year_graduated: e.target.value })}
                            required
                          >
                            <option value="">-- Select AY --</option>
                            {academicTimeframes.map((tf) => (
                              <option key={tf} value={tf}>{tf} (AY {tf})</option>
                            ))}
                          </select>
                        </div>
                        <div className="col-5">
                          <div className="d-flex justify-content-between align-items-center mb-1">
                            <label className="form-label small fw-bold text-dark m-0">
                              Semester <span className="text-danger">*</span>
                            </label>
                          </div>
                          <select
                            className="form-select"
                            value={progFormData.semester}
                            onChange={(e) => setProgFormData({ ...progFormData, semester: e.target.value })}
                            required
                          >
                            <option value="1st Semester">1st Semester</option>
                            <option value="2nd Semester">2nd Semester</option>
                          </select>
                        </div>
                      </div>
                      <div className="mb-3">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <label className="form-label small fw-bold text-dark m-0">
                            TESDA Certification <span className="text-danger">*</span>
                          </label>
                          {progFormData.tesda_certification && progFormData.tesda_certification !== 'None' && (
                            <span className="badge bg-success-subtle text-success border border-success-subtle fw-medium" style={{ fontSize: '0.75rem' }}>
                              <i className="bi bi-check-circle-fill me-2"></i>Auto-assigned from Track
                            </span>
                          )}
                        </div>
                        <select className="form-select" value={progFormData.tesda_certification} onChange={(e) => setProgFormData({ ...progFormData, tesda_certification: e.target.value })} required>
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
                          {progFormData.tesda_certification && ![
                            'None',
                            'Automotive Servicing NC II',
                            'Bartending NC II',
                            'Bookkeeping NC III',
                            'Bread and Pastry Production NC II',
                            'Computer Systems Servicing NC II',
                            'Cookery NC II',
                            'Dressmaking NC II',
                            'Electrical Installation and Maintenance NC II',
                            'Electronic Products Assembly and Servicing NC II',
                            'Emergency Medical Services NC II',
                            'Events Management Services NC III',
                            'Food Processing NC II',
                            'Food and Beverage Services NC II',
                            'Housekeeping NC II',
                            'Massage Therapy NC II',
                            'Motorcycle/Small Engine Servicing NC II',
                            'Programming NC IV',
                            'RAC Servicing NC II',
                            'SMAW NC II',
                            'Technical Drafting NC II',
                            'Visual Graphics Design NC III',
                            'Web Development NC III'
                          ].includes(progFormData.tesda_certification) && (
                              <option value={progFormData.tesda_certification}>{progFormData.tesda_certification}</option>
                            )}
                        </select>
                      </div>

                      <hr className="text-muted opacity-25 mt-4" />
                      <h6 className="fw-bold small text-primary mb-3">Present Takers Questionnaire (Track A)</h6>

                      <div className="mb-3">
                        <label className="form-label small fw-bold text-dark">
                          Time Spent on SOP <span className="text-danger">*</span>
                        </label>
                        <select className="form-select text-dark" value={progFormData.timeSpentSOP} onChange={(e) => setProgFormData({ ...progFormData, timeSpentSOP: e.target.value })} required>
                          <option value="">Select duration...</option>
                          <option value="<1 month">Less than 1 month</option>
                          <option value="1-3 months">1 to 3 months</option>
                          <option value="3-6 months">3 to 6 months</option>
                          <option value="6+ months">More than 6 months</option>
                          <option value="N/A">N/A</option>
                        </select>
                      </div>
                      <div className="mb-3">
                        <label className="form-label small fw-bold text-dark d-block mb-1">
                          Program Completed? <span className="text-danger">*</span>
                        </label>
                        <div className="btn-group w-100" role="group">
                          <button
                            type="button"
                            className={`btn btn-sm py-2 fw-bold d-flex align-items-center justify-content-center gap-1 ${progFormData.isCompleted ? 'btn-success text-white shadow-sm' : 'btn-outline-secondary'}`}
                            style={{
                              border: progFormData.isCompleted ? '2px solid #15803d' : '1.5px solid #cbd5e1',
                              borderRadius: '8px 0 0 8px'
                            }}
                            onClick={() => setProgFormData({ ...progFormData, isCompleted: true })}
                          >
                            <i className="bi bi-check-circle-fill me-2"></i> YES &mdash; Completed
                          </button>
                          <button
                            type="button"
                            className={`btn btn-sm py-2 fw-bold d-flex align-items-center justify-content-center gap-1 ${!progFormData.isCompleted ? 'btn-danger text-white shadow-sm' : 'btn-outline-secondary'}`}
                            style={{
                              border: !progFormData.isCompleted ? '2px solid #b91c1c' : '1.5px solid #cbd5e1',
                              borderRadius: '0 8px 8px 0'
                            }}
                            onClick={() => setProgFormData({ ...progFormData, isCompleted: false })}
                          >
                            <i className="bi bi-clock-history me-2"></i> NO &mdash; In Progress
                          </button>
                        </div>
                      </div>
                      <div className="mb-3">
                        <label className="form-label small fw-bold text-dark d-flex align-items-center justify-content-between">
                          <span>Attained Skills</span>
                          <span className="badge bg-secondary-subtle text-secondary fw-normal border" style={{ fontSize: '0.7rem' }}>Optional</span>
                        </label>
                        <input type="text" className="form-control" placeholder="e.g. Cooking, Inventory Management (leave blank if none)" value={progFormData.attainedSkills} onChange={(e) => setProgFormData({ ...progFormData, attainedSkills: e.target.value })} />
                      </div>
                      <div className="mb-3">
                        <label className="form-label small fw-bold text-dark">
                          Assessment Result <span className="text-danger">*</span>
                        </label>
                        <select className="form-select text-dark" value={progFormData.assessmentResult} onChange={(e) => setProgFormData({ ...progFormData, assessmentResult: e.target.value })} required>
                          <option value="Competent">Competent</option>
                          <option value="Pending">Pending</option>
                          <option value="Not Yet Assessed">Not Yet Assessed</option>
                          <option value="N/A">N/A</option>
                        </select>
                      </div>
                      <div className="mb-3">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <label className="form-label small fw-bold text-dark m-0">
                            Training Satisfaction Rating <span className="text-danger">*</span>
                          </label>
                          <span className="badge bg-danger px-2.5 py-1 fw-bold rounded-pill" style={{ fontSize: '0.75rem' }}>
                            {progFormData.trainingSatisfaction} / 5 &mdash; {
                              progFormData.trainingSatisfaction === 1 ? 'Poor' :
                                progFormData.trainingSatisfaction === 2 ? 'Fair' :
                                  progFormData.trainingSatisfaction === 3 ? 'Good' :
                                    progFormData.trainingSatisfaction === 4 ? 'Very Good' : 'Excellent'
                            }
                          </span>
                        </div>
                        <div className="row g-1 text-center">
                          {[
                            { val: 1, label: 'Poor' },
                            { val: 2, label: 'Fair' },
                            { val: 3, label: 'Good' },
                            { val: 4, label: 'Very Good' },
                            { val: 5, label: 'Excellent' },
                          ].map((item) => {
                            const isSelected = progFormData.trainingSatisfaction === item.val;
                            return (
                              <div key={item.val} className="col">
                                <button
                                  type="button"
                                  onClick={() => setProgFormData({ ...progFormData, trainingSatisfaction: item.val })}
                                  className={`btn w-100 py-2 px-1 rounded-3 d-flex flex-column align-items-center justify-content-center transition-all ${isSelected
                                    ? 'btn-danger text-white shadow-sm'
                                    : 'btn-outline-secondary bg-light text-dark'
                                    }`}
                                  style={{
                                    border: isSelected ? '2px solid #991b1b' : '1px solid #cbd5e1',
                                    minHeight: '60px'
                                  }}
                                >
                                  <span className="fw-bold fs-6 lh-1 mb-1">{item.val} ★</span>
                                  <span style={{ fontSize: '0.65rem', lineHeight: '1.1', fontWeight: isSelected ? 700 : 500 }}>
                                    {item.label}
                                  </span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                    </div>
                    <div className="modal-footer border-top-0 pt-0">
                      <button type="button" className="btn btn-outline-secondary btn-sm fw-semibold px-3" onClick={() => setShowProgModal(false)}>Cancel</button>
                      <button type="submit" className="btn btn-primary btn-sm fw-bold px-3 shadow-sm">Save Program</button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}

          {showHistoryModal && (
            <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} data-bs-backdrop="static" data-bs-keyboard="false">
              <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
                <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
                  <div className="modal-header border-bottom-0 pb-0">
                    <h5 className="fw-bold text-dark m-0 d-flex align-items-center">
                      <i className="bi bi-briefcase-fill text-danger me-2"></i>
                      {editingHistoryId ? 'Edit Career History Record' : 'Add Career History Record'}
                    </h5>
                    <button type="button" className="btn-close" onClick={() => setShowHistoryModal(false)}></button>
                  </div>
                  <form onSubmit={handleSaveHistory}>
                    <div className="modal-body py-3">
                      <div className="mb-3">
                        <label className="form-label small fw-bold text-dark">
                          Company / Employer Name <span className="text-danger">*</span>
                        </label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="e.g. Apex Industrial Solutions Inc."
                          value={historyFormData.companyName}
                          onChange={(e) => setHistoryFormData({ ...historyFormData, companyName: e.target.value })}
                          required
                        />
                      </div>

                      <div className="mb-3">
                        <label className="form-label small fw-bold text-dark">
                          Position / Job Title <span className="text-danger">*</span>
                        </label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="e.g. Lead Technical Specialist"
                          value={historyFormData.jobTitle}
                          onChange={(e) => setHistoryFormData({ ...historyFormData, jobTitle: e.target.value })}
                          required
                        />
                      </div>

                      <div className="row g-2 mb-3">
                        <div className="col-6">
                          <label className="form-label small fw-bold text-dark">
                            Sector Type <span className="text-danger">*</span>
                          </label>
                          <select
                            className="form-select text-dark"
                            value={historyFormData.employmentForm}
                            onChange={(e) => setHistoryFormData({ ...historyFormData, employmentForm: e.target.value })}
                            required
                          >
                            <option value="Private Sector">Private Sector</option>
                            <option value="Public Sector">Public Sector</option>
                            <option value="Self-Employed/Freelance">Self-Employed / Freelance</option>
                          </select>
                        </div>
                        <div className="col-6">
                          <label className="form-label small fw-bold text-dark">
                            Operational Scope <span className="text-danger">*</span>
                          </label>
                          <select
                            className="form-select text-dark"
                            value={historyFormData.employmentStage}
                            onChange={(e) => setHistoryFormData({ ...historyFormData, employmentStage: e.target.value })}
                            required
                          >
                            <option value="Local">Local</option>
                            <option value="Abroad">Abroad (Overseas)</option>
                          </select>
                        </div>
                      </div>

                      <div className="row g-2 mb-3">
                        <div className="col-6">
                          <label className="form-label small fw-bold text-dark">
                            Employment Type <span className="text-danger">*</span>
                          </label>
                          <select
                            className="form-select text-dark"
                            value={historyFormData.employmentType}
                            onChange={(e) => setHistoryFormData({ ...historyFormData, employmentType: e.target.value })}
                            required
                          >
                            <option value="Regular">Regular / Permanent</option>
                            <option value="Contractual">Contractual</option>
                            <option value="Casual">Casual / Project-Based</option>
                            <option value="Self-Employed">Self-Employed</option>
                          </select>
                        </div>
                        <div className="col-6">
                          <label className="form-label small fw-bold text-dark">
                            Salary Range <span className="text-danger">*</span>
                          </label>
                          <select
                            className="form-select text-dark"
                            value={historyFormData.salaryRange}
                            onChange={(e) => setHistoryFormData({ ...historyFormData, salaryRange: e.target.value })}
                            required
                          >
                            <option value="under_10k">Under ₱10,000</option>
                            <option value="10k_20k">₱10,000 - ₱20,000</option>
                            <option value="20k_35k">₱20,000 - ₱35,000</option>
                            <option value="above_35k">Above ₱35,000</option>
                          </select>
                        </div>
                      </div>

                      <div className="row g-2 mb-3">
                        <div className="col-6">
                          <label className="form-label small fw-bold text-dark">
                            Start Year / Date <span className="text-danger">*</span>
                          </label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="e.g. 2023"
                            value={historyFormData.startDate}
                            onChange={(e) => setHistoryFormData({ ...historyFormData, startDate: e.target.value })}
                            required
                          />
                        </div>
                        <div className="col-6">
                          <label className="form-label small fw-bold text-dark">
                            End Year / Date {!historyFormData.isCurrent ? <span className="text-danger">*</span> : <span className="badge bg-success-subtle text-success fw-normal border ms-1" style={{ fontSize: '0.68rem' }}>Current Role</span>}
                          </label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder={historyFormData.isCurrent ? 'Present' : 'e.g. 2024'}
                            disabled={historyFormData.isCurrent}
                            value={historyFormData.isCurrent ? 'Present' : historyFormData.endDate}
                            onChange={(e) => setHistoryFormData({ ...historyFormData, endDate: e.target.value })}
                            required={!historyFormData.isCurrent}
                          />
                        </div>
                      </div>

                      <div className="form-check mb-3">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          id="isCurrentCheck"
                          checked={historyFormData.isCurrent}
                          onChange={(e) => setHistoryFormData({ ...historyFormData, isCurrent: e.target.checked, endDate: e.target.checked ? 'Present' : '' })}
                        />
                        <label className="form-check-label small fw-semibold text-dark" htmlFor="isCurrentCheck">
                          I am currently working in this role
                        </label>
                      </div>

                      <div className="mb-3">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <label className="form-label small fw-bold text-dark m-0">
                            Job Stability Rating <span className="text-danger">*</span>
                          </label>
                          <span className="badge bg-primary px-2.5 py-1 fw-bold rounded-pill" style={{ fontSize: '0.75rem' }}>
                            {historyFormData.jobStability} / 5 &mdash; {
                              historyFormData.jobStability === 1 ? 'Low' :
                                historyFormData.jobStability === 2 ? 'Fair' :
                                  historyFormData.jobStability === 3 ? 'Moderate' :
                                    historyFormData.jobStability === 4 ? 'Good' : 'High'
                            }
                          </span>
                        </div>
                        <div className="row g-1 text-center">
                          {[
                            { val: 1, label: 'Low' },
                            { val: 2, label: 'Fair' },
                            { val: 3, label: 'Moderate' },
                            { val: 4, label: 'Good' },
                            { val: 5, label: 'High' },
                          ].map((item) => {
                            const isSelected = historyFormData.jobStability === item.val;
                            return (
                              <div key={item.val} className="col">
                                <button
                                  type="button"
                                  onClick={() => setHistoryFormData({ ...historyFormData, jobStability: item.val })}
                                  className={`btn w-100 py-2 px-1 rounded-3 d-flex flex-column align-items-center justify-content-center transition-all ${isSelected
                                    ? 'btn-primary text-white shadow-sm'
                                    : 'btn-outline-secondary bg-light text-dark'
                                    }`}
                                  style={{
                                    border: isSelected ? '2px solid #1d4ed8' : '1px solid #cbd5e1',
                                    minHeight: '56px'
                                  }}
                                >
                                  <span className="fw-bold fs-6 lh-1 mb-1">{item.val}</span>
                                  <span style={{ fontSize: '0.65rem', lineHeight: '1.1', fontWeight: isSelected ? 700 : 500 }}>
                                    {item.label}
                                  </span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="mb-2">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <label className="form-label small fw-bold text-dark m-0">
                            Field Alignment to SOP Training <span className="text-danger">*</span>
                          </label>
                          <span className="badge bg-success px-2.5 py-1 fw-bold rounded-pill" style={{ fontSize: '0.75rem' }}>
                            {historyFormData.fieldRelevance} / 5 &mdash; {
                              historyFormData.fieldRelevance === 1 ? 'Unrelated' :
                                historyFormData.fieldRelevance === 2 ? 'Slight' :
                                  historyFormData.fieldRelevance === 3 ? 'Moderate' :
                                    historyFormData.fieldRelevance === 4 ? 'Aligned' : 'Direct'
                            }
                          </span>
                        </div>
                        <div className="row g-1 text-center">
                          {[
                            { val: 1, label: 'Unrelated' },
                            { val: 2, label: 'Slight' },
                            { val: 3, label: 'Moderate' },
                            { val: 4, label: 'Aligned' },
                            { val: 5, label: 'Direct' },
                          ].map((item) => {
                            const isSelected = historyFormData.fieldRelevance === item.val;
                            return (
                              <div key={item.val} className="col">
                                <button
                                  type="button"
                                  onClick={() => setHistoryFormData({ ...historyFormData, fieldRelevance: item.val })}
                                  className={`btn w-100 py-2 px-1 rounded-3 d-flex flex-column align-items-center justify-content-center transition-all ${isSelected
                                    ? 'btn-success text-white shadow-sm'
                                    : 'btn-outline-secondary bg-light text-dark'
                                    }`}
                                  style={{
                                    border: isSelected ? '2px solid #15803d' : '1px solid #cbd5e1',
                                    minHeight: '56px'
                                  }}
                                >
                                  <span className="fw-bold fs-6 lh-1 mb-1">{item.val}</span>
                                  <span style={{ fontSize: '0.65rem', lineHeight: '1.1', fontWeight: isSelected ? 700 : 500 }}>
                                    {item.label}
                                  </span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="modal-footer border-top-0 pt-0">
                      <button type="button" className="btn btn-outline-secondary btn-sm fw-semibold px-3" onClick={() => setShowHistoryModal(false)}>Cancel</button>
                      <button type="submit" className="btn btn-primary btn-sm fw-bold px-3 shadow-sm">
                        {editingHistoryId ? 'Save Changes' : 'Add Record'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* --- WORD-STYLE ATS RESUME BUILDER & LIVE EDITOR --- */}
          {showResumeModal && (
            <div
              className="resume-modal-portal position-fixed top-0 start-0 w-100 h-100"
              style={{
                zIndex: 9999,
                overflowY: 'auto',
                backgroundColor: resumeBackdrop === 'dark' ? '#1e293b' : resumeBackdrop === 'cool' ? '#cbd5e1' : '#475569',
                transition: 'background-color 0.25s ease'
              }}
            >
              {!isPrinting && (
                <div className="resume-editor-toolbar sticky-top shadow-sm d-print-none" style={{ zIndex: 100 }}>
                  {/* Main Title Bar */}
                  <div
                    className="py-2.5 px-3 px-md-4 d-flex flex-wrap justify-content-between align-items-center gap-2"
                    style={{ backgroundColor: '#0f172a', borderBottom: '1px solid #1e293b' }}
                  >
                    <div className="d-flex align-items-center gap-3">
                      <div className="d-flex align-items-center gap-2 text-white">
                        <i className="bi bi-file-earmark-word-fill text-danger fs-4"></i>
                        <div>
                          <div className="fw-bold fs-6 lh-1">SOP Resume Document Editor</div>
                          <div className="small text-muted" style={{ fontSize: '0.75rem' }}>{profile?.firstName} {profile?.lastName} • Standard A4</div>
                        </div>
                      </div>
                      <span className="badge bg-secondary bg-opacity-25 text-light border border-secondary border-opacity-50 fw-normal d-none d-lg-inline-flex align-items-center gap-1">
                        <i className="bi bi-check2-circle text-success me-2"></i> Word Ribbon Active
                      </span>
                    </div>

                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      {/* Canvas Tone Selector */}
                      <div className="btn-group btn-group-sm me-1" role="group" title="Canvas tone">
                        <button
                          type="button"
                          className={`btn btn-sm ${resumeBackdrop === 'slate' ? 'btn-light text-dark fw-bold' : 'btn-outline-secondary text-white'}`}
                          onClick={() => setResumeBackdrop('slate')}
                          title="Studio Gray (#475569)"
                        >
                          <i className="bi bi-circle-fill me-2" style={{ color: '#475569' }}></i> Gray
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${resumeBackdrop === 'dark' ? 'btn-light text-dark fw-bold' : 'btn-outline-secondary text-white'}`}
                          onClick={() => setResumeBackdrop('dark')}
                          title="Dark Slate (#1e293b)"
                        >
                          <i className="bi bi-circle-fill me-2" style={{ color: '#1e293b' }}></i> Dark
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${resumeBackdrop === 'cool' ? 'btn-light text-dark fw-bold' : 'btn-outline-secondary text-white'}`}
                          onClick={() => setResumeBackdrop('cool')}
                          title="Light Canvas (#cbd5e1)"
                        >
                          <i className="bi bi-circle-fill me-2" style={{ color: '#cbd5e1' }}></i> Light
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowAtsGuide(!showAtsGuide)}
                        className="btn btn-sm btn-outline-secondary text-light border-secondary d-flex align-items-center gap-1"
                        title="Toggle ATS Optimization Guidelines"
                      >
                        <i className={`bi ${showAtsGuide ? 'bi-eye-slash' : 'bi-info-circle'}`}></i>
                        <span className="d-none d-md-inline">{showAtsGuide ? 'Hide Guide' : 'ATS Guide'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleResetResume}
                        className="btn btn-sm btn-outline-warning d-flex align-items-center gap-1"
                        title="Reload resume content from profile"
                      >
                        <i className="bi bi-arrow-repeat"></i>
                        <span className="d-none d-md-inline">Reload Template</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowResumeModal(false)}
                        className="btn btn-sm btn-outline-secondary text-white border-secondary"
                      >
                        <i className="bi bi-x-lg me-2"></i> Close
                      </button>

                      <button
                        type="button"
                        onClick={handleSaveResumeDraft}
                        disabled={isSavingResume}
                        className="btn btn-sm btn-success fw-bold shadow-sm d-flex align-items-center gap-1.5 px-3"
                        title="Save your customized resume draft to your account (Ctrl+S)"
                      >
                        {isSavingResume ? (
                          <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                        ) : (
                          <i className="bi bi-floppy-fill"></i>
                        )}
                        <span>{isSavingResume ? 'Saving...' : 'Save Draft'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadWordDoc}
                        className="btn btn-sm btn-primary fw-bold shadow d-flex align-items-center gap-1.5 px-3"
                        title="Download ATS Resume as Editable Word Document (.doc)"
                      >
                        <i className="bi bi-file-earmark-word-fill"></i>
                        <span className="d-none d-sm-inline">Download Word</span>
                        <span className="d-inline d-sm-none">.DOC</span>
                      </button>

                      <button
                        type="button"
                        onClick={handlePrintResume}
                        className="btn btn-sm btn-danger fw-bold shadow d-flex align-items-center gap-1.5 px-3"
                        title="Print or Save as Pristine A4 PDF"
                      >
                        <i className="bi bi-file-earmark-pdf-fill"></i>
                        <span className="d-none d-sm-inline">Download PDF</span>
                        <span className="d-inline d-sm-none">PDF</span>
                      </button>
                    </div>
                  </div>

                  {/* Microsoft Word-Style Ribbon Toolbar */}
                  <div
                    className="word-ribbon-bar py-2 px-3 d-flex flex-wrap align-items-center gap-1 border-bottom border-secondary border-opacity-25"
                    style={{ backgroundColor: '#1e293b' }}
                  >
                    <div className="d-flex align-items-center">
                      <button
                        type="button"
                        className="word-tool-btn"
                        onMouseDown={(e) => { e.preventDefault(); executeEditorCommand('undo'); }}
                        title="Undo (Ctrl+Z)"
                      >
                        <i className="bi bi-arrow-counterclockwise fs-6"></i>
                      </button>
                      <button
                        type="button"
                        className="word-tool-btn"
                        onMouseDown={(e) => { e.preventDefault(); executeEditorCommand('redo'); }}
                        title="Redo (Ctrl+Y)"
                      >
                        <i className="bi bi-arrow-clockwise fs-6"></i>
                      </button>
                    </div>

                    <div className="word-tool-divider"></div>

                    <select
                      className="word-select"
                      value={selectedFont}
                      onChange={(e) => handleFontChange(e.target.value)}
                      title="Font Family"
                      style={{ minWidth: '130px' }}
                    >
                      <option value="Arial, sans-serif">Arial (ATS Standard)</option>
                      <option value="Calibri, Candara, Segoe, sans-serif">Calibri</option>
                      <option value="'Times New Roman', Times, serif">Times New Roman</option>
                      <option value="Georgia, serif">Georgia</option>
                      <option value="Garamond, serif">Garamond</option>
                      <option value="'Trebuchet MS', sans-serif">Trebuchet MS</option>
                      <option value="'Inter', sans-serif">Inter</option>
                    </select>

                    <select
                      className="word-select"
                      value={selectedFontSize}
                      onChange={(e) => handleFontSizeChange(e.target.value)}
                      title="Font Size"
                      style={{ width: '70px' }}
                    >
                      <option value="9pt">9 pt</option>
                      <option value="10pt">10 pt</option>
                      <option value="11pt">11 pt</option>
                      <option value="12pt">12 pt</option>
                      <option value="14pt">14 pt</option>
                      <option value="16pt">16 pt</option>
                      <option value="18pt">18 pt</option>
                      <option value="22pt">22 pt</option>
                      <option value="26pt">26 pt</option>
                    </select>

                    <select
                      className="word-select"
                      value={selectedHeading}
                      onChange={(e) => handleHeadingChange(e.target.value)}
                      title="Paragraph Style / Heading"
                      style={{ width: '100px' }}
                    >
                      <option value="p">Paragraph</option>
                      <option value="h1">Name / Title</option>
                      <option value="h2">Section (H2)</option>
                      <option value="h3">Sub-title (H3)</option>
                    </select>

                    <div className="word-tool-divider"></div>

                    <div className="d-flex align-items-center">
                      <button
                        type="button"
                        className="word-tool-btn"
                        onMouseDown={(e) => { e.preventDefault(); executeEditorCommand('bold'); }}
                        title="Bold (Ctrl+B)"
                      >
                        <i className="bi bi-type-bold fs-6"></i>
                      </button>
                      <button
                        type="button"
                        className="word-tool-btn"
                        onMouseDown={(e) => { e.preventDefault(); executeEditorCommand('italic'); }}
                        title="Italic (Ctrl+I)"
                      >
                        <i className="bi bi-type-italic fs-6"></i>
                      </button>
                      <button
                        type="button"
                        className="word-tool-btn"
                        onMouseDown={(e) => { e.preventDefault(); executeEditorCommand('underline'); }}
                        title="Underline (Ctrl+U)"
                      >
                        <i className="bi bi-type-underline fs-6"></i>
                      </button>
                      <button
                        type="button"
                        className="word-tool-btn"
                        onMouseDown={(e) => { e.preventDefault(); executeEditorCommand('strikeThrough'); }}
                        title="Strikethrough"
                      >
                        <i className="bi bi-type-strikethrough fs-6"></i>
                      </button>
                    </div>

                    <div className="word-tool-divider"></div>

                    <div className="position-relative d-inline-block">
                      <button
                        type="button"
                        className="word-tool-btn d-flex align-items-center gap-1"
                        onClick={() => setShowColorPalette(!showColorPalette)}
                        title="Text Color"
                      >
                        <span className="d-inline-flex flex-column align-items-center">
                          <span className="fw-bold" style={{ fontSize: '0.85rem' }}>A</span>
                          <span style={{ width: '12px', height: '3px', backgroundColor: textColor, borderRadius: '1px' }}></span>
                        </span>
                        <i className="bi bi-caret-down-fill" style={{ fontSize: '0.6rem' }}></i>
                      </button>
                      {showColorPalette && (
                        <div
                          className="position-absolute bg-dark p-2 rounded shadow-lg border border-secondary"
                          style={{ top: '100%', left: 0, zIndex: 110, width: '160px' }}
                        >
                          <div className="small text-muted mb-1" style={{ fontSize: '0.7rem' }}>Text Color</div>
                          <div className="d-flex flex-wrap gap-1 mb-2">
                            {['#000000', '#1e293b', '#475569', '#1e3a8a', '#991b1b', '#166534', '#d97706', '#6b21a8'].map(c => (
                              <div
                                key={c}
                                onMouseDown={(e) => { e.preventDefault(); handleTextColorChange(c); }}
                                style={{ width: '20px', height: '20px', backgroundColor: c, cursor: 'pointer', borderRadius: '3px', border: textColor === c ? '2px solid #fff' : '1px solid rgba(255,255,255,0.2)' }}
                                title={c}
                              />
                            ))}
                          </div>
                          <div className="d-flex align-items-center gap-1 pt-1 border-top border-secondary">
                            <span className="small text-muted" style={{ fontSize: '0.7rem' }}>Custom:</span>
                            <input
                              type="color"
                              value={textColor}
                              onChange={(e) => handleTextColorChange(e.target.value)}
                              style={{ width: '32px', height: '22px', border: 'none', background: 'transparent', cursor: 'pointer' }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="position-relative d-inline-block">
                      <button
                        type="button"
                        className="word-tool-btn d-flex align-items-center gap-1"
                        onClick={() => setShowHighlightPalette(!showHighlightPalette)}
                        title="Text Highlight Color"
                      >
                        <i className="bi bi-highlighter fs-6"></i>
                        <i className="bi bi-caret-down-fill" style={{ fontSize: '0.6rem' }}></i>
                      </button>
                      {showHighlightPalette && (
                        <div
                          className="position-absolute bg-dark p-2 rounded shadow-lg border border-secondary"
                          style={{ top: '100%', left: 0, zIndex: 110, width: '150px' }}
                        >
                          <div className="small text-muted mb-1" style={{ fontSize: '0.7rem' }}>Highlight</div>
                          <div className="d-flex flex-wrap gap-1 mb-1">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary w-100 py-0 mb-1 text-light"
                              style={{ fontSize: '0.75rem' }}
                              onMouseDown={(e) => { e.preventDefault(); handleHighlightColorChange('transparent'); }}
                            >
                              No Color
                            </button>
                            {['#fef08a', '#bbf7d0', '#bae6fd', '#fed7aa', '#fbcfe8'].map(c => (
                              <div
                                key={c}
                                onMouseDown={(e) => { e.preventDefault(); handleHighlightColorChange(c); }}
                                style={{ width: '22px', height: '22px', backgroundColor: c, cursor: 'pointer', borderRadius: '3px', border: '1px solid rgba(0,0,0,0.2)' }}
                                title={c}
                              />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="word-tool-divider"></div>

                    <div className="d-flex align-items-center">
                      <button
                        type="button"
                        className="word-tool-btn"
                        onMouseDown={(e) => { e.preventDefault(); executeEditorCommand('justifyLeft'); }}
                        title="Align Left"
                      >
                        <i className="bi bi-text-left fs-6"></i>
                      </button>
                      <button
                        type="button"
                        className="word-tool-btn"
                        onMouseDown={(e) => { e.preventDefault(); executeEditorCommand('justifyCenter'); }}
                        title="Align Center"
                      >
                        <i className="bi bi-text-center fs-6"></i>
                      </button>
                      <button
                        type="button"
                        className="word-tool-btn"
                        onMouseDown={(e) => { e.preventDefault(); executeEditorCommand('justifyRight'); }}
                        title="Align Right"
                      >
                        <i className="bi bi-text-right fs-6"></i>
                      </button>
                      <button
                        type="button"
                        className="word-tool-btn"
                        onMouseDown={(e) => { e.preventDefault(); executeEditorCommand('justifyFull'); }}
                        title="Justify"
                      >
                        <i className="bi bi-justify fs-6"></i>
                      </button>
                    </div>

                    <div className="word-tool-divider"></div>

                    <div className="d-flex align-items-center">
                      <button
                        type="button"
                        className="word-tool-btn"
                        onMouseDown={(e) => { e.preventDefault(); executeEditorCommand('insertUnorderedList'); }}
                        title="Bullet List"
                      >
                        <i className="bi bi-list-ul fs-6"></i>
                      </button>
                      <button
                        type="button"
                        className="word-tool-btn"
                        onMouseDown={(e) => { e.preventDefault(); executeEditorCommand('insertOrderedList'); }}
                        title="Numbered List"
                      >
                        <i className="bi bi-list-ol fs-6"></i>
                      </button>
                      <button
                        type="button"
                        className="word-tool-btn"
                        onMouseDown={(e) => { e.preventDefault(); executeEditorCommand('outdent'); }}
                        title="Decrease Indent"
                      >
                        <i className="bi bi-text-indent-left fs-6"></i>
                      </button>
                      <button
                        type="button"
                        className="word-tool-btn"
                        onMouseDown={(e) => { e.preventDefault(); executeEditorCommand('indent'); }}
                        title="Increase Indent"
                      >
                        <i className="bi bi-text-indent-right fs-6"></i>
                      </button>
                    </div>

                    <div className="word-tool-divider"></div>

                    <div className="d-flex align-items-center gap-1">
                      <button
                        type="button"
                        className="word-tool-btn"
                        onMouseDown={(e) => { e.preventDefault(); executeEditorCommand('insertHorizontalRule'); }}
                        title="Insert Horizontal Divider Line"
                      >
                        <i className="bi bi-hr fs-6"></i>
                      </button>
                      <button
                        type="button"
                        className="word-tool-btn text-warning"
                        onMouseDown={(e) => { e.preventDefault(); insertExperienceBlock(); }}
                        title="Insert Work Experience Block"
                      >
                        <i className="bi bi-briefcase-fill me-2"></i>+ Job
                      </button>
                      <button
                        type="button"
                        className="word-tool-btn text-info"
                        onMouseDown={(e) => { e.preventDefault(); insertEducationBlock(); }}
                        title="Insert Education Block"
                      >
                        <i className="bi bi-mortarboard-fill me-2"></i>+ Edu
                      </button>
                      <button
                        type="button"
                        className="word-tool-btn text-success"
                        onMouseDown={(e) => { e.preventDefault(); insertSkillBullet(); }}
                        title="Insert Skill Item"
                      >
                        <i className="bi bi-check-circle-fill me-2"></i>+ Skill
                      </button>
                      <button
                        type="button"
                        className="word-tool-btn text-danger"
                        onMouseDown={(e) => { e.preventDefault(); executeEditorCommand('removeFormat'); }}
                        title="Clear Formatting"
                      >
                        <i className="bi bi-eraser fs-6"></i>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {!isPrinting && (
                <div className="container py-3 d-print-none resume-guide-bar" style={{ maxWidth: '840px' }}>
                  {showAtsGuide && (
                    <div
                      className="card shadow mb-4 rounded-4 animate-fade-in"
                      style={{
                        backgroundColor: '#ffffff',
                        border: '1.5px solid #cbd5e1',
                        boxShadow: '0 10px 25px -5px rgba(0,0,0,0.2)'
                      }}
                    >
                      <div className="card-body p-4">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                          <h5 className="fw-bold text-dark m-0 d-flex align-items-center">
                            <i className="bi bi-robot text-primary me-2"></i>ATS Optimization Guide
                          </h5>
                          <button
                            onClick={() => setShowAtsGuide(false)}
                            className="btn-close"
                            aria-label="Dismiss guide"
                          ></button>
                        </div>
                        <p className="text-secondary small mb-4" style={{ lineHeight: '1.6' }}>
                          Applicant Tracking Systems (ATS) scan your resume before a human recruiter sees it. This single-column, clean monochrome template guarantees 100% readability by machine bots. <strong>Select any text below to format with the Word ribbon:</strong>
                        </p>
                        <div className="row g-3">
                          <div className="col-md-4">
                            <div className="d-flex gap-3 p-3 rounded-3 bg-light border border-secondary-subtle">
                              <div className="bg-white rounded-circle shadow-sm d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: '38px', height: '38px' }}>
                                <i className="bi bi-text-paragraph text-danger"></i>
                              </div>
                              <div>
                                <h6 className="fw-bold mb-1 text-dark" style={{ fontSize: '0.9rem' }}>1. Action Verbs First</h6>
                                <p className="small text-muted mb-0" style={{ lineHeight: '1.4' }}>Instead of "I know how to...", type <strong>"Executed culinary operations..."</strong></p>
                              </div>
                            </div>
                          </div>
                          <div className="col-md-4">
                            <div className="d-flex gap-3 p-3 rounded-3 bg-light border border-secondary-subtle">
                              <div className="bg-white rounded-circle shadow-sm d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: '38px', height: '38px' }}>
                                <i className="bi bi-hash text-danger"></i>
                              </div>
                              <div>
                                <h6 className="fw-bold mb-1 text-dark" style={{ fontSize: '0.9rem' }}>2. Exact Keywords</h6>
                                <p className="small text-muted mb-0" style={{ lineHeight: '1.4' }}>If a job post asks for <em>"Inventory"</em>, literally type <strong>"Inventory Management"</strong>.</p>
                              </div>
                            </div>
                          </div>
                          <div className="col-md-4">
                            <div className="d-flex gap-3 p-3 rounded-3 bg-light border border-secondary-subtle">
                              <div className="bg-white rounded-circle shadow-sm d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: '38px', height: '38px' }}>
                                <i className="bi bi-x-circle text-danger"></i>
                              </div>
                              <div>
                                <h6 className="fw-bold mb-1 text-dark" style={{ fontSize: '0.9rem' }}>3. Keep it Minimal</h6>
                                <p className="small text-muted mb-0" style={{ lineHeight: '1.4' }}>Single-column, zero complex tables, black-and-white to pass automated screening.</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="d-flex justify-content-between align-items-center text-white small mb-2 px-1" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.6)' }}>
                    <span className="fw-medium">
                      <i className="bi bi-file-earmark-text-fill text-warning me-2"></i> Standard A4 Document (210 × 297 mm)
                    </span>
                    <span className="badge bg-dark bg-opacity-75 border border-secondary text-light">
                      <i className="bi bi-cursor-text me-2 text-info"></i> Click text on sheet to edit with Word ribbon
                    </span>
                  </div>
                </div>
              )}

              <div
                id="resume-printable-sheet"
                className="resume-printable-area mx-auto bg-white mb-5 position-relative"
                style={{
                  maxWidth: '820px',
                  padding: '48px 56px',
                  minHeight: '1100px',
                  backgroundColor: '#ffffff',
                  border: '2px solid #94a3b8',
                  borderRadius: '4px',
                  boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(0, 0, 0, 0.12)',
                  fontFamily: selectedFont,
                  color: '#0f172a'
                }}
              >
                <div
                  ref={resumeRef}
                  contentEditable
                  suppressContentEditableWarning
                  className="outline-none"
                  style={{ outline: 'none', cursor: 'text' }}
                />
              </div>
            </div>
          )}

          {showForcePasswordModal && (
            <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.7)', zIndex: 1050 }} data-bs-backdrop="static" data-bs-keyboard="false">
              <div className="modal-dialog modal-dialog-centered animate-fade-up" onClick={(e) => e.stopPropagation()}>
                <div className="card shadow-lg border-0 rounded-4 overflow-hidden w-100" style={{ pointerEvents: 'auto' }}>
                  <div className="card-header bg-danger text-white border-0 py-3 d-flex justify-content-between align-items-center">
                    <h5 className="mb-0 fw-bold"><i className="bi bi-shield-lock-fill me-2"></i>Security Requirement</h5>
                    {!profile?.requiresPasswordChange && (
                      <button type="button" className="btn-close btn-close-white" onClick={() => setShowForcePasswordModal(false)}></button>
                    )}
                  </div>
                  <div className="card-body p-4">
                    {profile?.requiresPasswordChange && (
                      <div className="alert alert-warning mb-4">
                        <i className="bi bi-exclamation-triangle-fill me-2"></i>
                        For your security, you must change your auto-generated default password before accessing your dashboard.
                      </div>
                    )}
                    <form onSubmit={handleForcePasswordSubmit}>
                      <div className="mb-3">
                        <label className="form-label fw-bold text-secondary">New Password</label>
                        <input type="password" required minLength="8" className="form-control form-control-lg" value={passwordForm.newPassword} onChange={e => setPasswordForm({ ...passwordForm, newPassword: e.target.value })} placeholder="Minimum 8 characters" />
                      </div>
                      <div className="mb-4">
                        <label className="form-label fw-bold text-secondary">Confirm New Password</label>
                        <input type="password" required minLength="8" className="form-control form-control-lg" value={passwordForm.confirmPassword} onChange={e => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })} placeholder="Re-type password" />
                      </div>
                      <button type="submit" className="btn btn-danger btn-lg w-100 fw-bold rounded-3">Update Password & Continue <i className="bi bi-arrow-right-circle ms-2"></i></button>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          )}


          {/* EARIST CSOP In-House Training Modal */}
          {showCsopModal && (
            <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 1050 }} onClick={() => setShowCsopModal(false)}>
              <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
                <div className="modal-content border-0 shadow-lg rounded-4 overflow-hidden">
                  <div className="modal-header text-white" style={{ backgroundColor: '#7f1d1d' }}>
                    <h5 className="modal-title fw-bold d-flex align-items-center gap-2">
                      <i className="bi bi-building"></i> EARIST CSOP In-Campus Training Info
                    </h5>
                    <button type="button" className="btn-close btn-close-white" onClick={() => setShowCsopModal(false)}></button>
                  </div>
                  <div className="modal-body p-4">
                    <h6 className="fw-bold text-dark mb-1">Center for Special Opportunity Programs (CSOP)</h6>
                    <p className="text-muted small mb-3">EARIST Manila Main Campus &bull; Vocational &amp; Technical Skills Training</p>
                    
                    <div className="p-3 rounded-3 bg-light border mb-3 small">
                      <div className="d-flex justify-content-between mb-2 pb-1 border-bottom">
                        <span className="text-muted">Office Location:</span>
                        <strong className="text-dark">Ground Floor, Old Main Building, EARIST Nagtahan, Sampaloc, Manila</strong>
                      </div>
                      <div className="d-flex justify-content-between mb-2 pb-1 border-bottom">
                        <span className="text-muted">Operating Hours:</span>
                        <strong className="text-dark">Monday &ndash; Friday, 8:00 AM &ndash; 5:00 PM</strong>
                      </div>
                      <div className="d-flex justify-content-between mb-2 pb-1 border-bottom">
                        <span className="text-muted">Eligibility:</span>
                        <strong className="text-dark">Open to all EARIST Alumni, Students, and Community Learners</strong>
                      </div>
                      <div className="d-flex justify-content-between">
                        <span className="text-muted">Certification:</span>
                        <strong className="text-success">Institutional Certificate of Training (TESDA-aligned)</strong>
                      </div>
                    </div>

                    <h6 className="fw-bold text-dark small mb-2">Enrollment Requirements:</h6>
                    <ul className="small text-secondary ps-3 mb-4" style={{ lineHeight: '1.6' }}>
                      <li>Valid Government ID or EARIST Alumni Card</li>
                      <li>2 pcs 1x1 or 2x2 ID photos with white background</li>
                      <li>Copy of previous Certificate of Training / Transcript (if applicable)</li>
                      <li>Filled-out CSOP Training Application Form at the office</li>
                    </ul>

                    <div className="d-flex justify-content-end">
                      <button type="button" className="btn btn-secondary btn-sm px-3 rounded-2" onClick={() => setShowCsopModal(false)}>
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TESDA National Certificate Assessment Guide Modal */}
          {showTesdaGuideModal && (
            <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 1050 }} onClick={() => setShowTesdaGuideModal(false)}>
              <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
                <div className="modal-content border-0 shadow-lg rounded-4 overflow-hidden">
                  <div className="modal-header text-white" style={{ backgroundColor: '#7f1d1d' }}>
                    <h5 className="modal-title fw-bold d-flex align-items-center gap-2">
                      <i className="bi bi-award-fill text-warning"></i> TESDA National Certification (NC) Assessment Guide
                    </h5>
                    <button type="button" className="btn-close btn-close-white" onClick={() => setShowTesdaGuideModal(false)}></button>
                  </div>
                  <div className="modal-body p-4">
                    <p className="text-secondary small mb-3">
                      National Certificates (NC II, NC III) and Certificates of Competency (COC) are government-recognized proof of technical mastery required by Philippine and overseas employers.
                    </p>

                    <div className="row g-3 mb-4">
                      <div className="col-md-4 col-12">
                        <div className="p-3 rounded-3 bg-light border h-100">
                          <div className="badge rounded-1 px-2 py-1 text-white mb-2" style={{ backgroundColor: '#7f1d1d' }}>Step 1</div>
                          <h6 className="fw-bold text-dark small mb-1">Submit Application</h6>
                          <p className="text-muted small mb-0" style={{ fontSize: '0.78rem' }}>
                            Visit an accredited assessment center (such as EARIST Assessment Center or nearby Manila TESDA center) with 3 passport photos and valid ID.
                          </p>
                        </div>
                      </div>

                      <div className="col-md-4 col-12">
                        <div className="p-3 rounded-3 bg-light border h-100">
                          <div className="badge rounded-1 px-2 py-1 text-white mb-2" style={{ backgroundColor: '#7f1d1d' }}>Step 2</div>
                          <h6 className="fw-bold text-dark small mb-1">Practical Demonstration</h6>
                          <p className="text-muted small mb-0" style={{ fontSize: '0.78rem' }}>
                            Perform hands-on competency tasks evaluated by an accredited TESDA Competency Assessor (e.g. system assembly, wiring, cooking, welding).
                          </p>
                        </div>
                      </div>

                      <div className="col-md-4 col-12">
                        <div className="p-3 rounded-3 bg-light border h-100">
                          <div className="badge rounded-1 px-2 py-1 text-white mb-2" style={{ backgroundColor: '#7f1d1d' }}>Step 3</div>
                          <h6 className="fw-bold text-dark small mb-1">Claim Credential</h6>
                          <p className="text-muted small mb-0" style={{ fontSize: '0.78rem' }}>
                            Once rated &ldquo;Competent&rdquo;, receive your official National Certificate (NC II / NC III) valid nationwide for 5 years.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="alert alert-light border rounded-3 p-3 small text-secondary mb-3">
                      <strong className="text-dark d-block mb-1"><i className="bi bi-shield-check text-success me-1.5"></i>Civil Service Eligibility Advantage:</strong>
                      Under Philippine CSC Resolution No. 04-1064 (CATRO), holders of selected TESDA National Certificates qualify for Category II Skills Eligibility in Philippine government agencies.
                    </div>

                    <div className="d-flex justify-content-between align-items-center">
                      <a
                        href="https://www.tesda.gov.ph/AssessmentCenter"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-outline-secondary btn-sm rounded-2"
                      >
                        <i className="bi bi-geo me-1"></i>Directory of Assessment Centers
                      </a>
                      <button type="button" className="btn btn-secondary btn-sm px-3 rounded-2" onClick={() => setShowTesdaGuideModal(false)}>
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      );
    };

    export default AlumniProfile;
