# CHAPTER 3: METHODOLOGY AND DESIGN

This chapter explains the methods and steps used to develop the proposed system. It covers the technical background, the methodology for building and testing the system, the modules used, requirement analysis, and data gathering. It also presents the system requirements for hardware, software, peopleware, network, and data. Through these parts, it shows how the study was conducted in an organized and structured way.

---

## 3.1 Technical Background

The SOPTrace platform is built upon a robust, dual-algorithm microservice framework designed to move away from static, multiple-choice survey tracking and toward a proactive, data-driven academic tool. The system employs a Client-Server model where the frontend provides an interactive portal, while a hybrid backend manages complex logic and heavy algorithmic calculations.

The core web platform is engineered using the **MERN Stack**, consisting of **MongoDB**, **Express.js**, **React**, and **Node.js**, ensuring high performance and real-time interactivity. **React** (v19), scaffolded with **Vite** (v8) as the build tool, is utilized to provide a dynamic, responsive user interface for seamless alumni engagement and complex administrative data visualization. The backend routing and rapid API requests are governed by **Node.js** and **Express.js**. **MongoDB** acts as the localized database storage cluster to securely retain flexible, document-based data such as variable career timelines, user profiles, program enrollment records, and employment histories.

To bridge the gap in predictive analytics, a dedicated **Python microservice** is integrated via a **FastAPI** server running independently on a separate port (default `http://127.0.0.1:8000`). Utilizing advanced data science libraries — specifically **scikit-learn** for Machine Learning classification, **NumPy** for numerical computation, and **Pandas** for data manipulation — this engine executes two distinct algorithms:

1. **Random Forest Classifier** — A supervised Machine Learning model trained on a synthetic dataset of 1,000 simulated alumni outcomes. The model accepts three numerical features (`has_tesda`, `graduated_recent`, `program_count`) and predicts an alumni's employability status alongside a probability-based employability rate percentage.

2. **Cosine Similarity via TF-IDF Vectorization** — A content-based recommendation engine that mathematically aligns an alumni's SOP program background against a curated dictionary of 12 predefined career clusters (e.g., "Web Developer / IT Specialist," "Culinary Professional / Chef," "Automotive / Small Engine Mechanic"). The TF-IDF vectorizer transforms program names into numerical feature vectors, and cosine similarity scores are computed to surface the top three career path matches.

Communication between the Node.js backend and the Python microservice is achieved through **Axios HTTP proxy calls**, where the Express.js server acts as an intermediary — receiving authenticated requests from the React frontend, formatting the payload, forwarding it to the FastAPI endpoints (`POST /predict` and `POST /recommend`), and returning the aggregated analytics response to the client.

---

## 3.2 Approaches and Techniques

This study strictly utilizes the **Iterative Incremental Model** of the Software Development Life Cycle (SDLC). This approach allows the SOPTrace platform to be developed in successive, manageable stages, with continuous refinement based on user feedback, algorithmic accuracy, and technical performance.

The process begins with gathering institutional requirements, identifying the limitations of existing tracer systems, and aligning the framework with ISO 25010 standards. The system is organized using a modular design approach, dividing it into foundational increments such as the **Verification & Ingestion Pipeline** (authentication, registration, profile management) and the **Dual-Algorithm Forecasting & Alignment Engine** (employability prediction and career recommendations).

On the algorithmic side, each increment builds upon the last — Data Preprocessing and Vectorization format the numerical data, the Machine Learning Classification stage is iteratively trained to calculate employability probabilities, and the Cosine Similarity stage maps career track alignments. Each increment undergoes rigorous testing and refinement, ensuring SOPTrace operates reliably as a research-grade analytics platform before advancing to final deployment.

---

## 3.3 Methodology

This study is anchored in a **Descriptive Research Design** to identify operational inefficiencies and data limitations within current tracer workflows for the EARIST Special Opportunity Program (SOP). This is followed by an **Applied Research Approach** to engineer a practical technological solution for the institution.

To ensure the platform remains responsive to administrative feedback and alumni needs throughout its lifecycle, the researchers utilize the **Iterative Incremental Model**. This methodology transforms empirical data gathered from SOP beneficiaries into a scalable and modular inclusive platform by allowing for continuous refinement based on real-world usage through a repetitive cycle of planning, requirements gathering, design, implementation, testing, and evaluation.

The development process is structured into five distinct phases:

### Phase 1: Initial Planning and Requirements Gathering

In this foundational phase, the researchers formally define the operational boundaries and institutional data limitations affecting the EARIST Special Opportunity Program (SOP). Activities include conducting needs assessments with SOP administrators and beneficiaries, defining the system's dual-algorithm architectural scope, and formulating the analytical constraints required to actively align the platform with Sustainable Development Goals 8 (Decent Work) and 10 (Reduced Inequalities).

### Phase 2: System and Architectural Design

This phase involves conceptualizing the structural blueprint of the platform. Key activities include designing the hybrid microservice architecture (MERN stack + Python FastAPI), drafting the UI layouts in Figma to reduce cognitive load for users across the distinct Admin and Alumni portals, mapping the database schemas for the MongoDB storage cluster (Alumni, AlumniProgram, and Admin collections), and outlining role-based access control (RBAC) alongside JWT-based session management security pipelines.

### Phase 3: Iterative Implementation and Development

During this phase, the actual programming and system integration occur in repeated developmental sprints. Activities include:
- Programming the **Node.js and Express.js** verification and ingestion pipeline (authentication routes, profile CRUD, program management, avatar upload via Multer)
- Integrating the dedicated **Python FastAPI microservice** utilizing advanced data science libraries (scikit-learn, NumPy, Pandas)
- Writing the execution scripts for the **Random Forest classification model** (employability prediction) and the **Cosine Similarity engine** (career alignment via TF-IDF vectorization)
- Building the responsive, web-based frontend utilizing **React 19 and Vite 8**, with Bootstrap 5 for UI components and Chart.js for data visualization (Bar, Pie, and Line charts)

### Phase 4: Testing and Calibration

This phase focuses entirely on algorithmic precision and system stability. Activities include executing rigorous unit and integration testing to ensure the Machine Learning models reliably forecast employability and the Cosine Similarity algorithm accurately maps skillset alignments. Furthermore, researchers actively calibrate the API communication between the Node.js backend and the Python microservice to ensure seamless, real-time data parsing.

### Phase 5: Evaluation and Final Deployment

In the final phase, the refined prototype is packaged for institutional use with EARIST. Activities include deploying the web application for staging tests on Google Chrome and conducting formalized User Acceptance Testing (UAT) with SOP administrators, staff, and alumni. Standardized evaluations are administered to empirically validate the system's overall efficacy, utilizing ISO/IEC 25010 metrics to assess functional suitability, usability, performance efficiency, and data security.

> **Figure 3.1**: Phases of the Iterative Incremental Model — The project begins with an initial planning phase, followed by repeated cycles of planning, requirements, analysis and design, implementation, testing, and evaluation. During each cycle's evaluation, if the predictive models fail to provide accurate employability forecasts, the career alignments lack precision, or the interface lacks usability, the system loops back to the requirements phase for refinement. Once the final iteration successfully meets all strict functional and analytical requirements, the system advances to final deployment.

---

## 3.4 Requirement Analysis

To ensure the effective development of the SOPTrace Alumni Tracer and Analytics Platform, a requirements analysis was conducted to identify the essential needs of EARIST SOP administrators and alumni beneficiaries in managing post-graduation outcomes. This includes evaluating operational challenges such as the reliance on static, multiple-choice surveys, the absence of predictive analytics in current tracer workflows, and the lack of personalized career guidance for recent graduates.

Through this analysis, the features required to support efficient and data-driven alumni tracking were identified, including alumni registration and profile management, SOP program enrollment tracking, employment status monitoring, dual-algorithm career analytics, and a comprehensive administrative dashboard. Both functional and technical requirements were defined to guide the design and development of a centralized, analytics-first system.

### Alumni and Profile Management Requirements

The system must allow alumni to register accounts with auto-generated credentials (default password derived from uppercase last name), manage personal profiles (name, email, contact, birthday, profile photo), and self-report employment status (Employed/Unemployed), employment form (Government/Private/Freelancer), and employment scope (Local/Abroad). Alumni must also be able to submit personal testimonials and register multiple SOP program completions with associated TESDA certifications and graduation years.

### Administrative Dashboard Requirements

The system must provide SOP administrators with a comprehensive analytics dashboard featuring aggregate metrics (total alumni, employed count, unemployed count), four distinct chart visualizations (Program Distribution bar chart, Employment Ratio pie chart, Graduation Timeline line chart, TESDA Certification Status bar chart), dynamic program and year filters for metric aggregation, and a searchable alumni registry with multi-column filtering (search by name/email/username, filter by employment status, form, stage, and program). Administrators must also have the ability to delete alumni records.

### Dual-Algorithm Analytics Requirements

The system must integrate a dedicated Python microservice that provides: (1) a **Random Forest-based employability prediction** that returns a predicted employment status and a percentage-based employability rate for each alumni based on their TESDA certification status, graduation recency, and program count; and (2) **Cosine Similarity-based career recommendations** that return the top three career path matches with percentage scores and matched keyword reasoning, computed by vectorizing the alumni's SOP program history against predefined career cluster profiles.

---

### Table 3.1: Functional Requirements

| FR | Requirement | Description |
|----|-------------|-------------|
| 1 | Alumni Registration | Alumni register with personal details; system auto-generates a default password from the uppercase last name. |
| 2 | User Login | Both Admin and Alumni authenticate via username/password; system returns a JWT token for session management. |
| 3 | Role-Based Access Control (RBAC) | Alumni restricted from admin dashboard; admins restricted from alumni profile. JWT middleware enforces role verification on every protected endpoint. |
| 4 | Secure Sessions | Maintain authenticated user sessions via JWT tokens stored in `localStorage`, with 10-hour expiration. |
| 5 | Alumni Profile Management | Alumni view and update their employment status (Employed/Unemployed), employment form (Government/Private/Freelancer), and employment scope (Local/Abroad). |
| 6 | Profile Photo Upload | Alumni upload profile pictures (JPEG/PNG) via a Multer-based file upload pipeline; images stored in `uploads/profile/{userId}/`. |
| 7 | Testimonial Management | Alumni submit, edit, or clear personal testimonials displayed on their profile card. |
| 8 | SOP Program Registration | Alumni register completed SOP programs by selecting from a predefined list of 24 program tracks, specifying graduation year and mapped TESDA certification. |
| 9 | Program Removal | Alumni remove previously registered program entries to correct data-entry errors. |
| 10 | TESDA Auto-Mapping | When an alumni selects a program track, the system auto-populates the corresponding TESDA certification from a hardcoded lookup dictionary (e.g., "COOKERY" → "Cookery NC II"). |
| 11 | Admin Dashboard — Metrics | Administrators view aggregate counts: total filtered alumni, employed graduates, and unemployed graduates. |
| 12 | Admin Dashboard — Charts | Four chart visualizations: Program Distribution (Bar), Employment Ratio (Pie), Graduation Timeline (Line), and TESDA Certification Status (Bar), powered by Chart.js. |
| 13 | Admin Dashboard — Filters | Dynamic program track and graduation year dropdown filters that re-aggregate all dashboard metrics and chart data in real time. |
| 14 | Admin Alumni Registry | Tabular registry of all alumni with columns: profile, email/contact, testimonial, programs, years, TESDA certifications, employment status/form/stage, and a delete action. |
| 15 | Registry Search & Filtering | Multi-field search (name, email, username) with dropdown filters for employment status, form, stage, and program track. |
| 16 | Admin Record Deletion | Administrators permanently delete an alumni record along with all associated program entries. Admin account is protected from deletion. |
| 17 | Career Recommendations | Cosine Similarity engine surfaces the top 3 career path matches with percentage scores and matched-keyword reasoning, displayed on the alumni profile. |
| 18 | Employability Prediction | Random Forest model returns a predicted employment status and a percentage-based employability rate, displayed via a circular gauge widget on the alumni profile. |

---

### Table 3.2: Non-Functional Requirements

| NFR | Requirement | Description |
|-----|-------------|-------------|
| 1 | Password Security | All passwords hashed using bcrypt with a salt round of 10 before storage. Default passwords are never stored in plaintext. |
| 2 | JWT Authentication | Stateless token-based authentication with 10-hour expiration. Tokens validated on every protected API request via Express middleware. |
| 3 | Input Validation | Server-side validation on all registration and profile update endpoints to prevent malformed data ingestion. |
| 4 | Data Privacy | Alumni profile data protected behind authenticated endpoints. Data Privacy Consent required during registration. |
| 5 | Microservice Resilience | Frontend gracefully handles Python microservice unavailability — profile and program features remain fully functional; analytics sections display loading spinners and fallback placeholders. |
| 6 | Instant Profile Loading | Alumni profile pre-populated from localStorage cache upon login, eliminating loading spinners for previously authenticated sessions. |
| 7 | Responsive Design | Bootstrap 5 grid system ensures consistent rendering across desktop, tablet, and mobile viewports. |
| 8 | UI Aesthetics | Clean, professional interface utilizing Inter font family, shadow-based card layouts, and micro-interactions (hover transforms, progress bar animations). |
| 9 | Performance | Dashboard and profile pages render within 2 seconds on local network. Vite HMR provides sub-second development feedback cycles. |
| 10 | Database Flexibility | MongoDB document-based storage accommodates variable-length program arrays, optional fields (testimonial, imagePath), and unstructured career data. |
| 11 | Scalability | Modular Express.js route architecture (auth, alumni, admin) supports horizontal feature expansion. Python microservice independently scalable. |
| 12 | Tech Stack Compliance | MERN Stack (MongoDB, Express.js v4, React v19, Node.js) + Python FastAPI + scikit-learn v1.9. |

---

## 3.5 System Architecture

The SOPTrace platform employs a **three-tier hybrid microservice architecture** consisting of:

1. **Presentation Tier (Frontend)** — A React 19 single-page application (SPA) built with Vite 8, utilizing React Router v7 for client-side routing, Axios for HTTP communication, Bootstrap 5 for responsive layouts, Lucide React for iconography, and Chart.js (via react-chartjs-2) for data visualization. The frontend implements two protected route trees: the Admin Dashboard (`/`) and the Alumni Profile (`/profile`), enforced by a `PrivateRoute` component that validates JWT tokens and role claims from `localStorage`.

2. **Application Tier (Backend)** — A Node.js/Express.js RESTful API server running on port 5000. The server is organized into three route modules:
   - `routes/auth.js` — Handles alumni registration (with auto-generated passwords) and dual-role login (Admin or Alumni authentication via bcrypt comparison and JWT signing).
   - `routes/alumni.js` — Manages alumni profile CRUD, avatar upload (via Multer disk storage), program enrollment/deletion, and proxies analytics requests to the Python microservice.
   - `routes/admin.js` — Provides aggregate metrics with dynamic program/year filters, alumni registry with `$lookup` aggregation, and record deletion.
   - `middleware/auth.js` — JWT verification middleware that extracts and validates Bearer tokens on every protected endpoint.

3. **Analytics Tier (Python Microservice)** — A FastAPI application (`analytics/main.py`) running on port 8000 via Uvicorn. Exposes two POST endpoints:
   - `POST /predict` — Accepts `has_tesda`, `graduated_recent`, and `program_count` features; returns `predicted_status` and `employability_rate` from a pre-trained Random Forest Classifier (50 estimators, max depth 5).
   - `POST /recommend` — Accepts `alumni_skills` text and `historical_profiles` array; returns top 3 career matches with cosine similarity scores computed via TF-IDF vectorization against 12 predefined job cluster profiles.

### Database Schema

The MongoDB database (`soptracer`) contains three collections:

| Collection | Key Fields | Purpose |
|------------|-----------|---------|
| `alumni` | `username`, `firstName`, `lastName`, `email`, `contactNumber`, `birthday`, `password`, `employmentStatus`, `employmentForm`, `employmentStage`, `testimonial`, `imagePath` | Stores alumni profile data and credentials |
| `alumniprograms` | `alumniId` (ObjectId ref), `programTaken`, `tesdaCertification`, `yearGraduated`, `addedAt` | Stores program enrollment records linked to alumni |
| `admins` | `username`, `password` | Stores admin credentials |

---

## 3.6 Data Gathering

Data for the SOPTrace platform is gathered through two primary mechanisms:

1. **Self-Reported Alumni Data** — Alumni register through the web portal and self-report personal information (name, email, contact, birthday), employment status and details, SOP program completions with graduation years, and personal testimonials. This data forms the primary dataset for all dashboard analytics and algorithmic processing.

2. **Synthetic Training Data** — The Random Forest employability prediction model is trained on a programmatically generated dataset of 1,000 simulated alumni outcomes. Features are randomly sampled with weighted probabilities reflecting real-world patterns: TESDA certification presence increases employability probability by +0.40, recent graduation by +0.20, and each additional program by +0.05. Gaussian noise (σ=0.10) is added to simulate real-world variance. This synthetic approach ensures the model provides meaningful predictions from day one without requiring a historical dataset.

3. **Predefined Career Cluster Dictionary** — The Cosine Similarity recommendation engine operates against a curated dictionary of 12 career clusters manually mapped to SOP program keywords. This dictionary was constructed by the researchers based on TESDA qualification frameworks and common employment outcomes for vocational training graduates in the Philippines.

---

## 3.7 Hardware and Software Requirements

### Table 3.3: Hardware Requirements

| Component | Minimum Specification |
|-----------|----------------------|
| Processor | Intel Core i3 / AMD Ryzen 3 or equivalent |
| RAM | 4 GB (8 GB recommended) |
| Storage | 500 MB free disk space for application; 1 GB recommended for database growth |
| Network | Localhost (127.0.0.1) for development; LAN for institutional deployment |
| Display | 1366×768 minimum resolution |

### Table 3.4: Software Requirements

| Component | Technology | Version |
|-----------|-----------|---------|
| Operating System | Windows 10/11, macOS, or Linux | — |
| Web Browser | Google Chrome (primary target) | Latest stable |
| Runtime Environment | Node.js | v18+ |
| Package Manager | npm | v9+ |
| Frontend Framework | React | v19.2 |
| Build Tool | Vite | v8.1 |
| UI Framework | Bootstrap | v5.x (via CDN) |
| Chart Library | Chart.js + react-chartjs-2 | v4.5 / v5.3 |
| Icon Library | Lucide React | v1.23 |
| HTTP Client | Axios | v1.18 |
| Routing | React Router DOM | v7.18 |
| Backend Framework | Express.js | v4.x |
| Database | MongoDB (Community Server) | v7+ |
| ODM Library | Mongoose | v8.x |
| Authentication | jsonwebtoken (JWT) | Latest |
| Password Hashing | bcryptjs | Latest |
| File Upload | Multer | Latest |
| Python Runtime | Python | v3.10+ |
| Python API Framework | FastAPI | v0.139 |
| ASGI Server | Uvicorn | v0.50 |
| ML Library | scikit-learn | v1.9 |
| Numerical Computing | NumPy | v2.5 |
| Data Manipulation | Pandas | v3.0 |
| IDE | Visual Studio Code | Latest |

### Table 3.5: Peopleware Requirements

| Role | Responsibility |
|------|---------------|
| SOP Administrator | Manages the admin dashboard; monitors alumni metrics, employment analytics, and registry records; deletes outdated or erroneous entries. |
| SOP Alumni | Registers on the platform; maintains personal profile and employment status; enrolls completed SOP programs; views career recommendations and employability predictions. |
| System Developer | Develops, tests, and maintains the MERN stack application, Python microservice, and database infrastructure. |
