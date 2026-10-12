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
- `scikit-learn`, `numpy`, `pandas`, `scipy` (Random Forest, GridSearchCV, Cross-Validation)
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
