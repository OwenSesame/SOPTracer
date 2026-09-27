import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';


const Login = () => {
    const navigate = useNavigate();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    // Announcement states
    const [announcements, setAnnouncements] = useState([]);
    const [currentAnnouncementIndex, setCurrentAnnouncementIndex] = useState(0);
    const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);

    // Slide animation state
    const [isMinimized, setIsMinimized] = useState(false);

    // Import leadership images
    const leaderImg1 = new URL('../assets/leaders/leader1.png', import.meta.url).href;
    const leaderImg2 = new URL('../assets/leaders/leader2.png', import.meta.url).href;
    const leaderImg3 = new URL('../assets/leaders/leader3.png', import.meta.url).href;

    // Selected Program state for immersive expansion
    const [selectedProgram, setSelectedProgram] = useState(null);
    const [selectedLeader, setSelectedLeader] = useState(null);

    const sopPrograms = [
        { id: 'adv_baking', title: 'Advance Baking', icon: 'bi-cake2', brief: 'Master advanced techniques in baking.', details: 'The Advance Baking program focuses on intricate pastry arts, artisan bread making, and advanced dessert presentation. Designed for those seeking careers as professional pastry chefs. Aligned with Bread and Pastry Production NC II.' },
        { id: 'auto_serv', title: 'Automotive Servicing', icon: 'bi-car-front', brief: 'Expertise in vehicle diagnostics and repair.', details: 'This program provides comprehensive training in automotive electrical systems, engine repair, and vehicle maintenance, preparing graduates for the fast-paced automotive service industry. Aligned with Automotive Servicing NC II.' },
        { id: 'bartending', title: 'Bartending', icon: 'bi-cup-straw', brief: 'Art of mixology and beverage preparation.', details: 'Learn the craft of creating classic and modern cocktails. The Bartending program emphasizes beverage knowledge, customer service, and bar operations compliant with international hospitality standards. Aligned with Bartending NC II.' },
        { id: 'basic_comp', title: 'Basic Computer', icon: 'bi-pc-display', brief: 'Fundamental digital literacy skills.', details: 'Designed for beginners, this course covers essential computer operations, internet navigation, and proficiency in standard office productivity software. Aligned with Computer Systems Servicing (CSS) NC II.' },
        { id: 'basic_cad', title: 'Basic Computer Aided Design w/ Drafting', icon: 'bi-vector-pen', brief: 'Introduction to technical drafting.', details: 'Learn the principles of technical drawing and basic CAD software operations, essential for entering fields like architecture, engineering, and industrial design. Aligned with Technical Drafting NC II.' },
        { id: 'basic_elec', title: 'Basic Electronics', icon: 'bi-cpu', brief: 'Core concepts in electronic circuits.', details: 'A foundational program covering circuit fundamentals, electronic component identification, soldering techniques, and basic troubleshooting. Aligned with Electronic Products Assembly and Servicing (EPAS) NC II.' },
        { id: 'bookkeeping', title: 'Bookkeeping', icon: 'bi-journal-check', brief: 'Maintain precise financial records.', details: 'Train in financial transaction recording, ledger management, and financial reporting. This program aligns with industry accounting standards to produce reliable bookkeepers. Aligned with Bookkeeping NC III.' },
        { id: 'bpp', title: 'Bread and Pastry Production', icon: 'bi-cake2', brief: 'Develop baking fundamentals and pastry creation.', details: 'A hands-on program focused on the preparation and presentation of breads, pastries, and other bakery products, adhering to strict hygiene and quality standards. Aligned with Bread and Pastry Production NC II.' },
        { id: 'cad_app', title: 'Computer Aided Design w/ Application', icon: 'bi-bezier2', brief: 'Advanced digital drafting solutions.', details: 'An intensive course focusing on complex 2D and 3D modeling using industry-standard CAD applications, preparing students for professional drafting careers. Aligned with advanced Technical Drafting NC II standards.' },
        { id: 'comp_prog', title: 'Computer Programming', icon: 'bi-code-slash', brief: 'Logic and software development.', details: 'Master core programming languages, algorithms, and software development lifecycles. This program equips learners to build reliable software solutions and is aligned with TESDA Programming NC IV standards.' },
        { id: 'css', title: 'Computer System Servicing', icon: 'bi-motherboard', brief: 'Learn hardware troubleshooting and networking.', details: 'Equips learners with essential skills to install, configure, and troubleshoot computer systems and networks, perfectly aligned with Computer Systems Servicing NC II standards.' },
        { id: 'cookery', title: 'Cookery', icon: 'bi-egg-fried', brief: 'Culinary skills for commercial kitchens.', details: 'Dive into commercial food preparation, hot and cold kitchen operations, and culinary techniques required to thrive in professional culinary environments. Aligned with Cookery NC II.' },
        { id: 'eim', title: 'Electrical Installation and Maintenance', icon: 'bi-lightning-charge', brief: 'Acquire critical skills in electrical safety.', details: 'Provides robust training in residential and commercial electrical wiring. Emphasizes strict safety protocols, circuit installation, and maintenance. Aligned with Electrical Installation and Maintenance NC II.' },
        { id: 'emerg_serv', title: 'Emergency Services', icon: 'bi-heart-pulse', brief: 'First response and disaster management.', details: 'Comprehensive training in basic life support, emergency response, and rescue operations to prepare individuals for high-stakes emergency situations. Aligned with Emergency Medical Services NC II.' },
        { id: 'events_mgt', title: 'Events Management', icon: 'bi-calendar-event', brief: 'Plan and execute successful events.', details: 'Learn the intricacies of event planning, coordination, supplier management, and execution for corporate, social, and public events. Aligned with Events Management Services NC III.' },
        { id: 'fbs', title: 'Food And Beverages Services', icon: 'bi-cup-hot', brief: 'Master hospitality and dining services.', details: 'Trains individuals in delivering excellent dining experiences, covering table setting, order taking, and customer relations for hotels and restaurants. Aligned with Food and Beverage Services NC II.' },
        { id: 'food_proc', title: 'Food Processing', icon: 'bi-box-seam', brief: 'Safe food preservation techniques.', details: 'Focuses on the salting, curing, smoking, and packaging of food products, emphasizing food safety standards and shelf-life extension. Aligned with Food Processing NC II.' },
        { id: 'garments', title: 'Garments and Fashion Design', icon: 'bi-scissors', brief: 'Apparel creation and tailoring.', details: 'A creative program teaching pattern drafting, fabric cutting, sewing techniques, and fashion design principles for the garments industry. Aligned with Dressmaking and Tailoring NC II.' },
        { id: 'housekeeping', title: 'Household Services / Housekeeping', icon: 'bi-house-heart', brief: 'Professional cleaning and maintenance.', details: 'Covers standard procedures for residential and hotel housekeeping, including room preparation, cleaning techniques, and guest relations. Aligned with Housekeeping NC II.' },
        { id: 'motor_control', title: 'Motor and Motor Control', icon: 'bi-gear-wide', brief: 'Industrial motor operations.', details: 'Specialized training in the installation, maintenance, and troubleshooting of electric motors and industrial control systems. Aligned with Mechatronics and Electrical Installation NC II.' },
        { id: 'motorcycle', title: 'Motorcycle Servicing', icon: 'bi-wrench', brief: 'Small engine diagnostics and repair.', details: 'Hands-on training in the repair and maintenance of motorcycles and small engines, focusing on mechanical and electrical systems. Aligned with Motorcycle/Small Engine Servicing NC II.' },
        { id: 'reflexology', title: 'Reflexology', icon: 'bi-person-arms-up', brief: 'Therapeutic massage and wellness.', details: 'Learn traditional and modern reflexology techniques, focusing on pressure points, anatomy, and holistic wellness practices. Aligned with Massage Therapy (Hilot) NC II.' },
        { id: 'rac_serv', title: 'RAC Services', icon: 'bi-snow', brief: 'Refrigeration and Air-Conditioning.', details: 'Trains learners in the installation, servicing, and repair of domestic and commercial refrigeration and air-conditioning units. Aligned with RAC Servicing (DomRAC) NC II.' },
        { id: 'smaw', title: 'SMAW', icon: 'bi-fire', brief: 'Shielded Metal Arc Welding techniques.', details: 'Rigorous industrial training in basic and advanced welding techniques, focusing on structural integrity and safety standards. Aligned with Shielded Metal Arc Welding (SMAW) NC II.' },
        { id: 'web_dev', title: 'Web page Development', icon: 'bi-browser-edge', brief: 'Design and build modern websites.', details: 'Covers front-end and back-end web development, HTML/CSS, UI/UX principles, and responsive design for creating professional websites. Aligned with Web Development NC III.' }
    ];

    useEffect(() => {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                }
            });
        }, { threshold: 0.1 });

        const timer = setTimeout(() => {
            document.querySelectorAll('.aos-element').forEach(el => observer.observe(el));
        }, 100);

        return () => {
            clearTimeout(timer);
            observer.disconnect();
        };
    }, [isMinimized, selectedLeader, selectedProgram, currentAnnouncementIndex]);

    // Fetch announcements on mount
    useEffect(() => {
        const fetchAnnouncements = async () => {
            try {
                const res = await axios.get('http://localhost:5000/api/auth/announcements');
                setAnnouncements(res.data);
            } catch (err) {
                console.error("Failed to load announcements", err);
            }
        };
        fetchAnnouncements();
    }, []);

    const nextAnnouncement = () => {
        setCurrentAnnouncementIndex((prev) => (prev + 1) % announcements.length);
    };

    const prevAnnouncement = () => {
        setCurrentAnnouncementIndex((prev) => (prev - 1 + announcements.length) % announcements.length);
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const res = await axios.post('http://localhost:5000/api/auth/login', {
                username,
                password
            });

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
        <div className="d-flex min-vh-100 flex-column flex-lg-row overflow-hidden position-relative">

            {/* White Gooey Tab (Only visible when minimized) */}
            <div
                className="gooey-tab d-none d-lg-block"
                style={{
                    top: '50%', transform: 'translateY(-50%)',
                    left: isMinimized ? 'calc(100% - 90px)' : 'calc(70% - 45px)',
                    transition: 'left 0.6s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.3s',
                    opacity: isMinimized ? 1 : 0
                }}
            ></div>

            {/* Floating Toggle Button */}
            <button
                onClick={() => setIsMinimized(!isMinimized)}
                className="btn position-fixed rounded-circle d-none d-lg-flex align-items-center justify-content-center"
                style={{
                    width: '56px', height: '56px', zIndex: 1050,
                    top: '50%', transform: 'translateY(-50%)',
                    left: isMinimized ? 'calc(100% - 73px)' : 'calc(70% - 28px)',
                    transition: 'left 0.6s cubic-bezier(0.25, 1, 0.5, 1)',
                    backgroundColor: '#ffc107',
                    border: '4px solid #fff',
                    boxShadow: '0 4px 15px rgba(0,0,0,0.3)' /* Full shadow to highlight the white border against both backgrounds */
                }}
                title={isMinimized ? "Expand Login" : "Minimize Login"}
            >
                <i className={`bi fs-3 text-dark ${isMinimized ? 'bi-chevron-left' : 'bi-chevron-right'}`}></i>
            </button>

            {/* LEFT: Infographic Panel */}
            <div
                className="d-flex flex-column p-4 p-md-5 position-relative overflow-auto custom-scroll"
                style={{
                    backgroundColor: '#991b1b', // Crimson Red
                    color: '#ffffff',
                    width: window.innerWidth >= 992 ? (isMinimized ? '100%' : '70%') : '100%',
                    transition: 'width 0.6s cubic-bezier(0.25, 1, 0.5, 1)',
                    height: '100vh'
                }}
            >
                <div className="position-absolute ambient-glow ambient-gold" style={{ top: '-10%', left: '-10%' }}></div>
                <div className="position-absolute ambient-glow ambient-crimson" style={{ bottom: '20%', right: '-10%' }}></div>
                <div className="watermark-bg"></div>

                <div className="position-relative z-1 w-100 mx-auto" style={{ maxWidth: isMinimized ? '1000px' : '720px', transition: 'max-width 0.6s' }}>

                    <div className="mb-4 d-flex gap-4 align-items-center">
                        <img src="/img/earist.png" alt="EARIST Logo" style={{ height: '70px', width: 'auto', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.3))' }} />
                        <img src="/img/sop.png" alt="SOP Logo" style={{ height: '70px', width: 'auto', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.3))' }} />
                    </div>

                    <h1 className="display-4 fw-bold mb-5" style={{ fontFamily: '"Playfair Display", serif', lineHeight: '1.2', color: '#ffc107' }}>
                        Empowering the Marginalized Through Vocational <em style={{ fontStyle: 'italic', fontWeight: '900' }}>Excellence.</em>
                    </h1>

                    {/* IMMERSIVE ANNOUNCEMENT CAROUSEL */}
                    {isMinimized && announcements.length > 0 && (
                        <div 
                            className="mb-5 position-relative animate-fade-up shadow-lg overflow-hidden d-flex flex-column flex-md-row w-100" 
                            style={{ borderRadius: '15px', backgroundColor: '#d32f2f', minHeight: '320px', cursor: 'pointer' }}
                            onClick={() => {
                                setSelectedAnnouncement(announcements[currentAnnouncementIndex]);
                            }}
                        >
                            {/* Left Side: Content */}
                            <div className="p-4 p-md-5 d-flex flex-column justify-content-center position-relative flex-grow-1" style={{ width: announcements[currentAnnouncementIndex].imagePath ? '45%' : '100%', zIndex: 2 }}>
                                <span className="text-white-50 small fw-bold text-uppercase tracking-wider mb-2 d-block"><i className="bi bi-bell-fill me-2 text-warning"></i>Official Announcement</span>
                                <h2 className="fw-bold text-white mb-4" style={{ fontFamily: '"Playfair Display", serif', textTransform: 'uppercase', lineHeight: '1.2' }}>
                                    {announcements[currentAnnouncementIndex].title}
                                </h2>
                                
                                <div>
                                    <button 
                                        className="btn btn-outline-light rounded-0 fw-bold px-4 py-2 text-uppercase"
                                        style={{ letterSpacing: '1px', border: '2px solid #fff' }}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setSelectedAnnouncement(announcements[currentAnnouncementIndex]);
                                        }}
                                    >
                                        Read Full Announcement
                                    </button>
                                </div>
                            </div>

                            {/* Right Side: Image (if exists) */}
                            {announcements[currentAnnouncementIndex].imagePath ? (
                                <div 
                                    className="d-none d-md-block" 
                                    style={{ 
                                        width: '55%', 
                                        flexShrink: 0,
                                        backgroundImage: `url(${announcements[currentAnnouncementIndex].imagePath})`,
                                        backgroundSize: 'cover',
                                        backgroundPosition: 'center',
                                        backgroundColor: 'rgba(0,0,0,0.1)'
                                    }}
                                ></div>
                            ) : (
                                <div className="d-none d-md-flex align-items-center justify-content-center" style={{ width: '55%', flexShrink: 0, backgroundColor: 'rgba(0,0,0,0.1)' }}>
                                    <i className="bi bi-megaphone text-white" style={{ fontSize: '6rem', opacity: 0.3 }}></i>
                                </div>
                            )}

                            {/* Chevrons & Pagination */}
                            {announcements.length > 1 && (
                                <>
                                    <button onClick={(e) => { e.stopPropagation(); prevAnnouncement(); }} className="btn position-absolute start-0 top-50 translate-middle-y text-white border-0" style={{ fontSize: '2rem', background: 'transparent', zIndex: 10 }}><i className="bi bi-chevron-left text-shadow"></i></button>
                                    <button onClick={(e) => { e.stopPropagation(); nextAnnouncement(); }} className="btn position-absolute end-0 top-50 translate-middle-y text-white border-0" style={{ fontSize: '2rem', background: 'transparent', zIndex: 10 }}><i className="bi bi-chevron-right text-shadow"></i></button>
                                    
                                    <div className="position-absolute bottom-0 start-50 translate-middle-x mb-3 d-flex gap-2" style={{ zIndex: 10 }}>
                                        {announcements.map((_, idx) => (
                                            <div key={idx} style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: idx === currentAnnouncementIndex ? '#fff' : 'rgba(255,255,255,0.4)', transition: 'background-color 0.3s' }}></div>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                    )}

                    {!isMinimized ? (
                        // ORIGINAL STATIC VIEW
                        <div className="animate-fade-up">
                            <div className="mb-5">
                                <h4 className="fw-bold mb-3 text-uppercase tracking-wider" style={{ fontSize: '0.85rem', letterSpacing: '0.1em', color: 'rgba(255,255,255,0.7)' }}>About Us</h4>
                                <p className="lead fw-normal mb-4" style={{ lineHeight: '1.6', fontSize: '1.1rem', color: 'rgba(255,255,255,0.95)' }}>
                                    The <strong>Special Opportunity Program (SOP)</strong> was established by the Eulogio "Amang" Rodriguez Institute of Science and Technology (EARIST) in 1945 as a flagship extension and community development initiative.
                                </p>
                                <p className="mb-4" style={{ lineHeight: '1.7', color: 'rgba(255,255,255,0.85)' }}>
                                    Conceptualized in response to the increasing need for inclusive workforce development, it serves out-of-school youth, unemployed adults, persons with disabilities (PWDs), solo parents, and economically disadvantaged residents within the City of Manila.
                                </p>
                            </div>

                            <div className="row g-4 border-top pt-4" style={{ borderColor: 'rgba(255,255,255,0.15) !important' }}>
                                <div className="col-md-6">
                                    <h4 className="fw-bold mb-2 text-uppercase tracking-wider" style={{ fontSize: '0.85rem', letterSpacing: '0.1em', color: '#ffc107' }}>Abstract of Program</h4>
                                    <p className="small mb-0" style={{ lineHeight: '1.6', color: 'rgba(255,255,255,0.8)' }}>
                                        A high-impact social innovation initiative implemented in partnership with the City Government of Manila. Delivering free, TESDA-aligned skills training to directly address urban poverty and skills mismatch.
                                    </p>
                                </div>
                                <div className="col-md-6">
                                    <h4 className="fw-bold mb-2 text-uppercase tracking-wider" style={{ fontSize: '0.85rem', letterSpacing: '0.1em', color: '#ffc107' }}>Program Rationale</h4>
                                    <p className="small mb-0" style={{ lineHeight: '1.6', color: 'rgba(255,255,255,0.8)' }}>
                                        Anchored on the principle that skills development is the fastest pathway to social mobility. Converting marginalized citizens into productive economic actors, functioning as a high-return social investment.
                                    </p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        // EXPANDED SCROLLING STORYTELLING VIEW
                        <div className="mt-5 animate-fade-up">

                            {/* Section 1: The Mission & History */}
                            <div className="mb-5 p-5 true-glass aos-element" style={{ borderLeft: '6px solid #ffc107' }}>
                                <h2 className="fw-bold mb-4" style={{ fontFamily: '"Playfair Display", serif', color: '#ffc107' }}>Our Roots & Mission</h2>
                                <p className="fs-5" style={{ lineHeight: '1.8', color: 'rgba(255,255,255,0.95)' }}>
                                    The <strong>Eulogio “Amang” Rodriguez Institute of Science and Technology (EARIST)</strong> established the <strong>Special Opportunity Program (SOP)</strong> in 1945 as a flagship community development initiative.
                                </p>
                                <p className="fs-5 mb-0" style={{ lineHeight: '1.8', color: 'rgba(255,255,255,0.85)' }}>
                                    Recognizing the growing demand for industry-ready workers and the barriers that prevent individuals from accessing formal education, SOP was developed as an innovative mechanism for delivering free, competency-based vocational education aligned with TESDA standards.
                                </p>
                            </div>

                            {/* Section 2: The Blueprint */}
                            <div className="mb-5 row g-4 aos-element">
                                <div className="col-lg-6">
                                    <div className="h-100 p-5 true-glass text-center">
                                        <div className="mb-3"><i className="bi bi-journal-text fs-1 text-warning"></i></div>
                                        <h4 className="fw-bold mb-3 text-white">The Abstract</h4>
                                        <p className="mb-0" style={{ color: 'rgba(255,255,255,0.75)', lineHeight: '1.7' }}>
                                            Designed as a scalable government-academe-industry partnership model, the program delivers free, TESDA-aligned skills training to out-of-school youth, unemployed adults, persons with disabilities (PWDs), and solo parents. It integrates community-based delivery with labor-market intelligence.
                                        </p>
                                    </div>
                                </div>
                                <div className="col-lg-6">
                                    <div className="h-100 p-5 true-glass text-center">
                                        <div className="mb-3"><i className="bi bi-lightning-charge-fill fs-1 text-warning"></i></div>
                                        <h4 className="fw-bold mb-3 text-white">The Rationale</h4>
                                        <p className="mb-0" style={{ color: 'rgba(255,255,255,0.75)', lineHeight: '1.7' }}>
                                            Skills development is the fastest pathway to social mobility. By addressing unemployment through competency-based training, the initiative converts marginalized citizens into productive economic actors, functioning as a high-return social investment rather than mere welfare.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Section 3: The Impact Metrics */}
                            {/* Impact Metrics removed per confidentiality request */}

                            {/* Section 4: Goals */}
                            <div className="mb-5 p-5 true-glass aos-element">
                                <h2 className="fw-bold mb-5 text-center" style={{ fontFamily: '"Playfair Display", serif', color: '#ffc107' }}>Vision & Goals</h2>
                                <div className="row g-5">
                                    <div className="col-md-6">
                                        <h5 className="fw-bold text-white mb-4 d-flex align-items-center">
                                            <div className="bg-warning text-dark rounded-circle d-flex align-items-center justify-content-center me-3" style={{ width: '32px', height: '32px' }}><i className="bi bi-flag-fill"></i></div>
                                            Short-Term Goals
                                        </h5>
                                        <ul className="text-white-50 ps-3" style={{ lineHeight: '1.9' }}>
                                            <li className="mb-2">Train & TESDA-certify at least 500 beneficiaries annually.</li>
                                            <li className="mb-2">Introduce 2-3 new market-responsive programs every year.</li>
                                            <li className="mb-2">Achieve an 85% National Certification passing rate.</li>
                                            <li>Strengthen industry partnerships for employment.</li>
                                        </ul>
                                    </div>
                                    <div className="col-md-6">
                                        <h5 className="fw-bold text-white mb-4 d-flex align-items-center">
                                            <div className="bg-warning text-dark rounded-circle d-flex align-items-center justify-content-center me-3" style={{ width: '32px', height: '32px' }}><i className="bi bi-globe-americas"></i></div>
                                            Long-Term Goals
                                        </h5>
                                        <ul className="text-white-50 ps-3" style={{ lineHeight: '1.9' }}>
                                            <li className="mb-2">Institutionalize SOP as a sustainable, permanent initiative.</li>
                                            <li className="mb-2">Expand replicability across LGUs and institutions nationwide.</li>
                                            <li className="mb-2">Ensure 80% of graduates secure gainful employment within 6 months.</li>
                                            <li>Develop a future-ready workforce for emerging tech.</li>
                                        </ul>
                                    </div>
                                </div>
                            </div>

                            {/* Section 5: Leadership */}
                            <h2 className="fw-bold mb-5 text-center mt-5 aos-element" style={{ fontFamily: '"Playfair Display", serif', color: '#ffc107' }}>Program Leadership</h2>
                            <div className="row g-4 mb-5 pb-5 justify-content-center aos-element">
                                {[
                                    { id: 1, name: 'Engr. ROGELIO T. MAMARADLO', role: 'EARIST President', sub: 'SOP Administrator', img: leaderImg1 },
                                    { id: 2, name: 'Prof. RENZ ROBERT E. SALVADOR', role: 'Asst. Admin (Programs)', sub: 'Dir. - Institute Review & Training', img: leaderImg2 },
                                    { id: 3, name: 'Ms. DANA J. ROLDAN', role: 'Asst. Admin (Operations)', sub: '', img: leaderImg3 }
                                ].map(leader => (
                                    <div
                                        key={leader.id}
                                        className={`transition-all ${selectedLeader === leader.id ? 'col-lg-10 col-12' : (selectedLeader ? 'd-none' : 'col-lg-4 col-md-6')}`}
                                    >
                                        <div
                                            className={`true-glass text-center position-relative ${selectedLeader === leader.id ? '' : 'p-4'}`}
                                            style={{
                                                backgroundColor: selectedLeader === leader.id ? 'transparent' : '',
                                                cursor: 'pointer',
                                            }}
                                            onClick={() => setSelectedLeader(selectedLeader === leader.id ? null : leader.id)}
                                            onMouseOver={e => { if (selectedLeader !== leader.id) e.currentTarget.style.transform = 'translateY(-5px)' }}
                                            onMouseOut={e => { if (selectedLeader !== leader.id) e.currentTarget.style.transform = 'translateY(0)' }}
                                        >
                                            {selectedLeader === leader.id && (
                                                <div className="position-absolute top-0 end-0 p-3" style={{ zIndex: 10 }}>
                                                    <i className="bi bi-x-circle-fill text-danger fs-3 shadow-sm bg-white rounded-circle" style={{ cursor: 'pointer' }}></i>
                                                </div>
                                            )}

                                            {/* Normal View */}
                                            <div style={{ display: selectedLeader === leader.id ? 'none' : 'block' }}>
                                                <div className="bg-warning bg-opacity-10 rounded-circle d-inline-flex align-items-center justify-content-center mb-4" style={{ width: '80px', height: '80px', border: '2px solid #ffc107' }}>
                                                    <i className="bi bi-person-fill text-warning fs-1"></i>
                                                </div>
                                                <h5 className="fw-bold text-white mb-2" style={{ fontFamily: '"Playfair Display", serif' }}>{leader.name}</h5>
                                                <p className="text-warning small fw-bold mb-1 text-uppercase tracking-wider">{leader.role}</p>
                                                {leader.sub && <p className="text-white-50 small mb-0">{leader.sub}</p>}
                                            </div>

                                            {/* Expanded View with Provided Card */}
                                            <div className="overflow-hidden transition-all" style={{ maxHeight: selectedLeader === leader.id ? '2000px' : '0px', opacity: selectedLeader === leader.id ? 1 : 0 }}>
                                                <img src={leader.img} alt={leader.name} className="img-fluid rounded-4 shadow-lg w-100" style={{ objectFit: 'contain' }} />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Section 6: Programs Offered */}
                            <h2 className="fw-bold mb-5 text-center mt-5 pt-5 border-top border-warning border-opacity-25" style={{ fontFamily: '"Playfair Display", serif', color: '#ffc107' }}>Programs Offered</h2>
                            <div className="row g-4 mb-5 pb-5">
                                {sopPrograms.map(prog => (
                                    <div className="col-md-6" key={prog.id}>
                                        <div
                                            className="p-4 rounded-4 h-100 position-relative shadow-sm"
                                            style={{
                                                backgroundColor: selectedProgram === prog.id ? 'rgba(255,193,7,0.1)' : 'rgba(0,0,0,0.15)',
                                                border: selectedProgram === prog.id ? '2px solid #ffc107' : '2px solid transparent',
                                                transition: 'all 0.3s ease',
                                                cursor: 'pointer'
                                            }}
                                            onClick={() => setSelectedProgram(selectedProgram === prog.id ? null : prog.id)}
                                            onMouseOver={e => { if (selectedProgram !== prog.id) e.currentTarget.style.borderColor = 'rgba(255,193,7,0.5)'; }}
                                            onMouseOut={e => { if (selectedProgram !== prog.id) e.currentTarget.style.borderColor = 'transparent'; }}
                                        >
                                            <div className="d-flex align-items-center mb-3">
                                                <div className="bg-warning text-dark rounded-circle d-flex align-items-center justify-content-center me-3 flex-shrink-0" style={{ width: '48px', height: '48px' }}>
                                                    <i className={`bi ${prog.icon} fs-4`}></i>
                                                </div>
                                                <h5 className="fw-bold text-white mb-0">{prog.title}</h5>
                                            </div>
                                            <p className="text-white-50 mb-0">{prog.brief}</p>

                                            {/* Expandable Details */}
                                            <div className="overflow-hidden" style={{ maxHeight: selectedProgram === prog.id ? '400px' : '0px', opacity: selectedProgram === prog.id ? 1 : 0, transition: 'all 0.4s cubic-bezier(0.25, 1, 0.5, 1)' }}>
                                                <div className="pt-3 mt-3 border-top border-warning border-opacity-25">
                                                    <p className="text-white fw-light" style={{ lineHeight: '1.7' }}>{prog.details}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                </div>
            </div>

            {/* RIGHT: Login Portal */}
            <div
                className={`position-relative d-flex align-items-center justify-content-center bg-white overflow-hidden ${isMinimized ? 'p-0' : 'p-4 p-md-5'}`}
                style={{
                    width: window.innerWidth >= 992 ? (isMinimized ? '0%' : '30%') : '100%',
                    opacity: isMinimized ? 0 : 1,
                    pointerEvents: isMinimized ? 'none' : 'auto',
                    transition: 'width 0.6s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.4s ease-in-out',
                    height: '100vh',
                    borderLeft: 'none' /* Removed limit to let the button blend seamlessly */
                }}
            >
                {/* We wrap the content in a fixed width div so it doesn't squish during the sliding animation */}
                <div style={{ width: '100%', minWidth: '350px', maxWidth: '420px', transition: 'opacity 0.3s' }}>

                    <div className="mb-5 text-center text-lg-start">
                        <h2 className="fw-bold text-dark mb-2" style={{ fontFamily: '"Playfair Display", serif' }}>Welcome Back</h2>
                        <p className="text-muted">Sign in to the Alumni Tracer Portal to manage your institutional track records.</p>
                    </div>

                    {error && (
                        <div className="alert alert-danger border-0 bg-danger bg-opacity-10 text-danger rounded-3 p-3 mb-4 d-flex align-items-center">
                            <i className="bi bi-exclamation-triangle-fill me-3 fs-5"></i>
                            <div className="small fw-medium">{error}</div>
                        </div>
                    )}

                    <form onSubmit={handleLogin} className="d-flex flex-column gap-4">
                        <div>
                            <label className="form-label small fw-bold text-dark text-uppercase tracking-wider" style={{ letterSpacing: '0.05em' }}>Username</label>
                            <input
                                type="text"
                                className="form-control form-control-lg input-editorial"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="Enter your registered username"
                                required
                                style={{ fontSize: '1.1rem' }}
                            />
                        </div>

                        <div>
                            <label className="form-label small fw-bold text-dark text-uppercase tracking-wider d-flex justify-content-between" style={{ letterSpacing: '0.05em' }}>
                                <span>Password</span>
                            </label>
                            <input
                                type="password"
                                className="form-control form-control-lg input-editorial"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Enter your password"
                                required
                                style={{ fontSize: '1.1rem' }}
                            />
                        </div>

                        <button
                            type="submit"
                            className="btn btn-lg w-100 text-white fw-bold py-3 rounded-3 mt-2 transition-all"
                            style={{ backgroundColor: '#991b1b', border: 'none', boxShadow: '0 4px 14px rgba(153, 27, 27, 0.2)' }}
                            disabled={loading}
                        >
                            {loading ? (
                                <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                            ) : (
                                'Access Portal'
                            )}
                        </button>
                    </form>

                    <div className="mt-5 text-center text-muted small">
                        Don't have an account? <Link to="/register" className="fw-bold text-decoration-none" style={{ color: '#991b1b' }}>Register your Alumni Profile</Link>
                    </div>

                </div>
            </div>

            {/* Expanded Announcement Modal */}
            {selectedAnnouncement && (
                <div className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center" style={{ zIndex: 9999, backgroundColor: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(5px)' }}>
                    <div className="bg-white rounded-4 overflow-hidden shadow-lg mx-3 animate-fade-up" style={{ maxWidth: '600px', width: '100%', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
                        {selectedAnnouncement.imagePath && (
                            <img src={selectedAnnouncement.imagePath} alt={selectedAnnouncement.title} className="w-100" style={{ height: '250px', objectFit: 'cover' }} />
                        )}
                        <div className="p-4 p-md-5 overflow-auto custom-scroll" style={{ flex: 1 }}>
                            <div className="d-flex justify-content-between align-items-start mb-4">
                                <h3 className="fw-bold text-dark m-0">{selectedAnnouncement.title}</h3>
                                <button onClick={() => setSelectedAnnouncement(null)} className="btn-close ms-3"></button>
                            </div>
                            <div className="text-muted small mb-4">
                                <i className="bi bi-calendar3 me-2"></i>
                                {new Date(selectedAnnouncement.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                            </div>
                            <div className="text-secondary" style={{ lineHeight: '1.8', whiteSpace: 'pre-wrap' }}>
                                {selectedAnnouncement.content}
                            </div>
                        </div>
                        <div className="p-3 bg-light border-top d-flex justify-content-end gap-2">
                            {selectedAnnouncement.actionLink && (
                                <a href={selectedAnnouncement.actionLink} target="_blank" rel="noopener noreferrer" className="btn btn-primary fw-medium px-4">Visit Link <i className="bi bi-box-arrow-up-right ms-2"></i></a>
                            )}
                            <button onClick={() => setSelectedAnnouncement(null)} className="btn btn-secondary px-4 fw-medium">Close</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Login;
