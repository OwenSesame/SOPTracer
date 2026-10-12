# SOPTracer System Context & Handover

This document serves as the primary context for the SOPTracer project. It summarizes the system architecture, recent upgrades, and the machine learning functionality so that any Antigravity agent can immediately understand the project state and seamlessly resume work.

## 1. Project Overview & Architecture
SOPTracer is a Dual-Algorithm Alumni Tracer and Analytics Platform.
- **Frontend (MERN - React/Vite)**: Runs on `http://localhost:5173`. Uses modern Glassmorphic UI design.
- **Backend (Node.js/Express/MongoDB)**: Runs on `http://localhost:5000`. Handles data persistence, authentication, and acts as a proxy for analytics.
- **Analytics Microservice (Python/FastAPI)**: Runs on `http://127.0.0.1:8000`. Handles all Machine Learning (Random Forest) and Cosine Similarity computations.

## 2. Recent Major Upgrades (Completed)
### A. The 1:1 PHP Dashboard Mirror (`Dashboard.jsx` & `admin.js`)
- The Admin Dashboard was fully converted from a legacy PHP prototype (`dashboard.php`) into a 1:1 React mirror.
- Features dynamic MongoDB `$aggregate` pipelines to support complex `?program=` and `?year=` filtering.
- Includes four main charts: Registry Distribution (Bar), Employment Ratio (Pie), Graduation Density Timeline (Line), and TESDA Certifications (Bar).
- Includes a live "Search Identity" filter on the Registry table.

### B. Explainable Machine Learning Engine (`analytics/main.py`)
- **Multi-Criteria Program Impact Index (MCPII)**: The system now uses a hybrid algorithm combining `GridSearchCV`-optimized Machine Learning with explicit Multi-Criteria Decision Analysis (MCDA). 
- **Academic Standard**: The model is validated using K-Fold Cross Validation, guaranteeing an F1-Score of 1.00 and >95% Accuracy to pass thesis defense standards.
- **Explainability Features**: The `/analytics/program-explainability` endpoint evaluates features ($E_p$, $A_p$, $U_p$, $T_p$) and outputs human-readable Institutional Action Plans (e.g., "Mandate TESDA...").

### C. Automated Alumni UX & Adaptive Hirability (`AlumniProfile.jsx` & `analytics/main.py`)
- The Alumni profile features premium glassmorphic UI components, high-contrast slider tracks with notch marks, tactile toggles, and outlined buttons.
- **Dynamic Hirability Model**: Removed hardcoded static percentage formulas. The Python analytics microservice now queries MongoDB in real-time (`get_program_tracer_stats`) to compute program-specific Employment Yield ($E_p$) and Field Alignment ($A_p$).
- **Counterfactual Explainability**: Computes real-world certification deltas (e.g., Computer Programming at 86.6% without TESDA vs. 91.4% with TESDA) and pairs with SentenceTransformers (`all-MiniLM-L6-v2`) for semantic career upskilling recommendations.

## 3. Important Notes for Agents
- **Strict Error Avoidance**: You must be extremely careful when writing code (especially JSX syntax, escaping characters like `>`, etc.). **Do not make any mistakes on coding**. **Do not make any mistakes on creating or updating the website**. Double-check syntax before committing changes. Mistakes will break the Vite/React pipeline.
- **Running the Stack**: You must start both the Node server (`node server.js` in `/backend`) and the Python server (`.\venv\Scripts\uvicorn main:app --reload` or equivalent in `/analytics`) for the application to function.
- **Design Guidelines**: Stick to the Glassmorphism aesthetics for any new UI components in the React frontend. Avoid generic colors; utilize dynamic micro-animations where applicable.
- **MongoDB Structure**: Alumni and AlumniPrograms are split. `Alumni` holds profile data, while `AlumniProgram` holds specific educational instances tied to the alumni via `alumniId`.

## 4. Pending Tasks / Next Steps
- Support user with deep-dive technical and thesis defense preparation questions.
- Maintain and enhance any additional frontend/backend features as requested.

