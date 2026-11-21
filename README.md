# SOPTracer: EARIST SOP Dual-Algorithm Alumni Tracer & Analytics Platform

SOPTracer is a full-stack alumni tracer and decision support platform designed for the **EARIST Special Outreach Program (SOP)**. It pairs historical tracer surveys with a dual-algorithm Machine Learning engine (Random Forest + SentenceTransformers) to evaluate vocational program impact and predict graduate hirability.

---

## 🛠️ System Architecture & Ports

| Service | Technology | Port | Directory |
| :--- | :--- | :--- | :--- |
| **Frontend** | React 19, Vite, Chart.js, Bootstrap 5 | `http://localhost:5173` | `/frontend` |
| **Backend API** | Node.js, Express, Mongoose, JWT | `http://localhost:5000` | `/backend` |
| **Analytics Microservice** | Python 3.10+, FastAPI, Scikit-Learn, PyTorch | `http://127.0.0.1:8000` | `/analytics` |
| **Database** | MongoDB | `mongodb://127.0.0.1:27017` | Local or Atlas |

---

## 🚀 Setup & Installation Guide for Collaborators

On Windows, `start.bat` launches local development at `http://localhost:5173`.
Use `start.bat --public` to build the frontend and serve it with the API at
`http://127.0.0.1:5173`. The production build uses the same origin for API and upload requests
unless `VITE_API_URL` is explicitly set at build time.

The SOPTracer tunnel uses `http://127.0.0.1:5173` as its origin. Stop the existing local development
services before starting public mode on that port. The launcher leaves the tunnel and existing listeners alone.
`/api/health` returns HTTP 503 when MongoDB cannot accept requests.

After switching to the purpose-specific email codes, users with an older code should request
a fresh one in the verification or password-reset screen.

### 1. Prerequisites
Ensure you have the following installed on your machine:
- **Node.js** (v18.0 or higher) & `npm`
- **Python** (v3.10 to v3.12 recommended)
- **MongoDB** Community Server running locally (or MongoDB Compass)

---

### 2. Backend Setup (Node.js / Express)
```bash
# 1. Navigate to backend directory
cd backend

# 2. Install dependencies
npm install

# 3. Create .env file from example
copy .env.example .env     # Windows
# cp .env.example .env      # macOS / Linux

# 4. Start the server
node server.js
```
*Backend runs on `http://localhost:5000`.*

#### Transactional email with Brevo

1. In Brevo, authenticate a sender domain you control under **Settings → Senders, Domains, IPs → Domains**, then add your sender under **Senders**. The sender address is the address recipients see.
2. Open **Settings → SMTP & API → SMTP**. Copy the SMTP login and create an SMTP key for SOPTracer.
3. Update the SMTP values in the server's `backend/.env` using `backend/.env.example` as a reference. Use the Brevo SMTP login for `EMAIL_USER`, the SMTP key for `EMAIL_PASS`, and your verified sender for `EMAIL_FROM`. Port 587 uses STARTTLS and `SMTP_SECURE=false`.
4. Restart the Node backend and test registration with a mailbox you control. Confirm receipt and check Brevo's transactional logs. Keep the SMTP key in the server environment.

For local development without SMTP, `NODE_ENV=development` and `EMAIL_SIMULATION=true`
enable a simulated code in the local UI. Keep simulation off when testing real delivery.

---

### 3. Analytics Microservice Setup (Python / FastAPI)
```bash
# 1. Navigate to analytics directory
cd analytics

# 2. Create a virtual environment
python -m venv venv

# 3. Activate the virtual environment
.\venv\Scripts\activate     # Windows PowerShell / CMD
# source venv/bin/activate  # macOS / Linux

# 4. Install ML & Python dependencies
pip install -r requirements.txt

# 5. Start the analytics server
uvicorn main:app --reload --port 8000
```
> **Note on first startup:** The Python service will automatically download the lightweight `all-MiniLM-L6-v2` embedding model (~90MB) from HuggingFace and cache it locally for offline use.

*Analytics microservice runs on `http://127.0.0.1:8000`.*

Keep analytics on a private interface and route browser requests through Express. Both services read
the same `backend/.env` and use its `JWT_SECRET` for service authentication. Set a unique secret before
starting the stack. Deploy the frontend, backend, and analytics changes together, and keep public ingress
limited to the frontend and Express routes.

Model diagnostics report the number of eligible historical observations and report insufficient data
when the classifier cannot be evaluated. Older spreadsheet imports without source markers may contain
inferred survey fields, so they are omitted from model evaluation until checked against the original
records. Current observations must also meet the model's outcome and completed-program criteria.

---

### 4. Frontend Setup (React / Vite)
```bash
# 1. Navigate to frontend directory
cd frontend

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev
```
*Frontend runs on `http://localhost:5173`.*

---

## 📦 Required Dependencies Summary

### Python (`analytics/requirements.txt`)
- `fastapi` & `uvicorn` (REST API microservice)
- `scikit-learn`, `numpy`, `pandas`, `scipy` (Random Forest and stratified cross-validation)
- `sentence-transformers` & `torch` (Cosine Similarity semantic job embeddings)
- `pymongo` (Real-time MongoDB aggregation)
- `python-dotenv` (Environment configuration)

### Node.js Backend (`backend/package.json`)
- `express`, `cors`, `helmet`, `express-rate-limit`
- `mongoose` (MongoDB Object Modeling)
- `jsonwebtoken`, `bcryptjs` (Auth)
- `axios` (Microservice proxy)
- `multer`, `xlsx` (Excel import)

### Frontend (`frontend/package.json`)
- `react`, `react-dom`, `react-router-dom`
- `chart.js`, `react-chartjs-2`
- `bootstrap`, `bootstrap-icons` (loaded via CDN)
- `axios`, `react-hot-toast`, `lucide-react`
