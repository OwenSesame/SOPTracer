from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
from pydantic import BaseModel
from typing import List, Optional
import hashlib
import hmac
from threading import Lock
import re
import numpy as np
import pandas as pd
from sentence_transformers import SentenceTransformer, util
import os
from pymongo import MongoClient
from dotenv import load_dotenv
from model_evaluation import DEFAULT_WEIGHTS, evaluate_model, load_observations, program_features
from career_alignment import alignment_score, competency_evidence, course_relationship, has_name, normalize_name, pathway_guidance

# Ensure we always load the correct .env regardless of starting directory
dotenv_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'backend', '.env')
load_dotenv(dotenv_path=dotenv_path)

MONGO_URI = os.getenv('MONGO_URI', 'mongodb://127.0.0.1:27017/soptracer')

print("Loading all-MiniLM-L6-v2 embedding model...")
# This will download the 90MB model on first run and cache it locally for offline use.
embed_model = SentenceTransformer('all-MiniLM-L6-v2')
print("Model loaded successfully!")

try:
    client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)
    db = client.get_database()
    alumnis_col = db.get_collection('alumnis')
    programs_col = db.get_collection('alumniprograms')
    db_connected = True
except Exception as e:
    print(f"MongoDB connection failed: {e}")
    db_connected = False

@asynccontextmanager
async def lifespan(_app):
    get_role_embeddings()
    get_career_competency_embeddings()
    yield


app = FastAPI(title="SOPTracer Analytics API", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)
service_secret = os.getenv("JWT_SECRET")
service_token = (
    hmac.new(service_secret.encode(), b"soptracer-analytics", hashlib.sha256).hexdigest()
    if service_secret else None
)


@app.middleware("http")
async def require_backend(request: Request, call_next):
    supplied_token = request.headers.get("x-soptracer-service", "").encode()
    if not service_token or not hmac.compare_digest(supplied_token, service_token.encode()):
        return JSONResponse({"detail": "Analytics is available through the SOPTracer API."}, status_code=401)
    return await call_next(request)


model_state = (None, {}, DEFAULT_WEIGHTS, {"status": "unavailable", "last_trained_at": None})
training_lock = Lock()


def get_model_diagnostics_payload():
    _, _, weights, diagnostics = model_state
    return {
        **diagnostics,
        "feature_weights": dict(zip(
            ("employment_yield", "field_alignment", "tesda_value_add", "timeframe_acceleration"),
            (round(float(weight), 3) for weight in weights),
        )),
    }


def train_model_pipeline():
    global model_state
    with training_lock:
        if not db_connected:
            raise RuntimeError("MongoDB is unavailable.")
        rows, registry_count = load_observations(alumnis_col, programs_col)
        model, totals, weights, diagnostics = evaluate_model(rows, registry_count)
        model_state = (model, totals, weights, {
            **diagnostics,
            "retrain_count": model_state[3].get("retrain_count", 0) + 1,
        })
        return get_model_diagnostics_payload()


try:
    train_model_pipeline()
except Exception as exc:
    print(f"Initial evaluation unavailable: {type(exc).__name__}")


class ProgramMetrics(BaseModel):
    program_name: str
    employment_rate: float
    field_alignment: float
    tesda_rate: float
    avg_timeframe: float
    total_takers: Optional[int] = None
    employed_count: Optional[int] = None
    fast_hired_count: Optional[int] = None
    within_6months_count: Optional[int] = None

class AlumniProfile(BaseModel):
    program_name: str
    has_tesda: int
    completed_modules: int
    satisfaction_rating: Optional[float] = 4.0

class RecommendRequest(BaseModel):
    alumni_skills: str
    historical_profiles: List[str] = []

@app.get("/")
def root():
    return {"message": "SOPTracer Analytics Microservice is running."}

# Domain Knowledge Base for Humane Program Explainability & Hiring Insights
PROGRAM_DOMAIN_KNOWLEDGE = {
    "WEB PAGE DEVELOPMENT": {
        "unique_aspects": "Hands-on responsive web architecture, semantic HTML5/CSS3 layout engineering, interactive JavaScript scripting, and live portfolio site deployment.",
        "hiring_advantage": "Tech recruiters and web development agencies prioritized these alumni because they arrived with live code portfolios and could immediately build or maintain web pages without initial company training.",
        "human_advice": "Host at least two responsive projects on GitHub Pages and link them directly on your resume. Tech recruiters prioritize live clickable work over paper degrees."
    },
    "COMPUTER PROGRAMMING": {
        "unique_aspects": "Algorithmic logic design, structured programming, database CRUD operations, and modular software debugging practices.",
        "hiring_advantage": "Software teams and IT support agencies selected alumni because they readily passed technical logic screenings and adapted smoothly to team codebases from day one.",
        "human_advice": "Prepare clean code examples demonstrating database connectivity and error handling; practice walking interviewers through your code structure."
    },
    "COMPUTER SYSTEM SERVICING": {
        "unique_aspects": "Hardware diagnostics, modular PC assembly, structured LAN cabling, crimping, and network router/operating system configuration.",
        "hiring_advantage": "Corporate IT departments and service centers hired graduates because they could immediately diagnose hardware failures and deploy office workstations without supervision.",
        "human_advice": "Obtain your TESDA CSS NC II certificate to qualify immediately for corporate IT Helpdesk and System Support Specialist openings."
    },
    "BASIC COMPUTER": {
        "unique_aspects": "Core digital literacy, office productivity software (spreadsheets, document formatting, presentation decks), and digital file management.",
        "hiring_advantage": "Administrative offices, schools, and business service desks hired alumni for their rapid typing speed, spreadsheet data entry, and dependable document preparation.",
        "human_advice": "Combine your office computer skills with basic bookkeeping or customer service to unlock higher-tier administrative assistant roles."
    },
    "BOOKKEEPING": {
        "unique_aspects": "Double-entry bookkeeping, general ledger balancing, payroll computations, financial statements, and Philippine statutory compliance fundamentals.",
        "hiring_advantage": "SMEs and accounting firms hired alumni because they could maintain immaculate audit-ready books and prevent costly reconciliation discrepancies.",
        "human_advice": "Highlight your hands-on mastery of ledger reconciliation and spreadsheet formulas to accelerate placement into accounting clerk roles."
    },
    "AUTOMOTIVE SERVICING": {
        "unique_aspects": "Engine overhaul procedures, computerized scanner diagnostics, brake and suspension repair, and preventive maintenance service (PMS).",
        "hiring_advantage": "Auto dealerships and commercial repair shops hired alumni because they had genuine shop-floor experience using standard diagnostic equipment and safety gear.",
        "human_advice": "Obtain your Automotive Servicing NC II to enter authorized dealership service centers as a certified technician."
    },
    "MOTORCYCLE AND SMALL ENGINE SERVICING": {
        "unique_aspects": "Four-stroke and two-stroke engine tuning, CVT transmission overhaul, carburetor and fuel injection calibration, and motorcycle electrical systems.",
        "hiring_advantage": "Motorcycle dealerships, logistics courier hubs, and repair franchises hired graduates for rapid-turnaround maintenance on high-mileage delivery fleets.",
        "human_advice": "Specialize in fuel-injected and automatic scooter CVT maintenance, where market demand and shop repair premiums are highest."
    },
    "REFRIGERATION AND AIR - CONDITIONING SERVICES": {
        "unique_aspects": "Copper tube flaring and brazing, refrigerant leak testing and recovery, electrical compressor wiring, and split-type HVAC system installation.",
        "hiring_advantage": "Commercial facilities, malls, and residential service contractors hired alumni immediately to meet continuous demand for HVAC installation and emergency servicing.",
        "human_advice": "Acquire your RAC Servicing NC II; certified HVAC technicians command some of the fastest placement speeds and highest service commission rates."
    },
    "ELECTRICAL INSTALLATION AND MAINTENANCE": {
        "unique_aspects": "Conduit bending and routing, distribution panelboard termination, residential and commercial branch wiring, and Philippine Electrical Code (PEC) compliance.",
        "hiring_advantage": "Construction contractors and plant engineering divisions selected alumni for their ability to read electrical blueprints and execute safe, code-compliant circuitry.",
        "human_advice": "Take the Registered Master Electrician (RME) licensure or EIM NC II assessment to gain legal sign-off privileges and supervisory electrician roles."
    },
    "MOTOR AND MOTOR CONTROL": {
        "unique_aspects": "Magnetic contactor wiring, overload protection calibration, push-button forward/reverse motor circuits, and industrial control panel troubleshooting.",
        "hiring_advantage": "Industrial manufacturing plants and pumping stations hired alumni to service conveyor lines, motor drives, and automated factory machinery.",
        "human_advice": "Showcase your understanding of industrial motor ladder logic and safety interlocks during technical plant interviews."
    },
    "SHIELDED METAL ARC WELDING": {
        "unique_aspects": "Multi-position plate welding (1G to 4G), weld joint beveling, slag control, and visual/bend structural weld penetration inspection.",
        "hiring_advantage": "Steel fabricators, construction contractors, and structural engineering shops hired alumni immediately after standard coupon bend and visual weld tests.",
        "human_advice": "Secure your SMAW NC II certification to qualify for structural steel fabrication and international overseas contractor pipelines."
    },
    "COOKERY": {
        "unique_aspects": "Classical knife techniques, mise en place organization, hot/cold line cooking, mother sauces, and food safety/HACCP temperature controls.",
        "hiring_advantage": "Restaurants, hotel dining rooms, and catering providers hired alumni because they could handle kitchen line pressure and maintain strict sanitary standards.",
        "human_advice": "Demonstrate calm station organization and precise knife cuts during kitchen trials to secure line cook or commis chef placement."
    },
    "ADVANCE BAKING": {
        "unique_aspects": "Artisan sourdough fermentation, laminated pastry doughs (croissants, puff pastry), delicate cake decoration, and commercial oven heat management.",
        "hiring_advantage": "Artisan bakeries, boutique pastry shops, and hotel pastry commissaries hired alumni for their consistent baker's percentage calculations and presentation aesthetics.",
        "human_advice": "Prepare a physical or digital portfolio featuring photos of your crumb structure, laminated layers, and finished decorated cakes."
    },
    "BREAD AND PASTRY PRODUCTION": {
        "unique_aspects": "Commercial yeast bread batching, quick breads, pies, tarts, cookies, and baker's safety and sanitation protocols.",
        "hiring_advantage": "Bakery chains and commissary kitchens hired alumni to run consistent production batches with minimal ingredient wastage.",
        "human_advice": "Obtain your Bread and Pastry Production NC II to qualify for cruise ship dining and commercial bakery supervisor positions."
    },
    "FOOD AND BEVERAGE SERVICES": {
        "unique_aspects": "Banquet table setup styles, sequence of service protocols, guest communication etiquette, wine presentation, and POS order management.",
        "hiring_advantage": "Fine dining establishments, luxury hotels, and event banquet caterers hired alumni because of their refined service floor demeanor and guest handling poise.",
        "human_advice": "Target 4-star and 5-star hotel banquet pools or cruise ship dining teams where F&B NC II credentials are explicitly required."
    },
    "BARTENDING": {
        "unique_aspects": "Classic and contemporary mixology, speed pouring, bar tool techniques, beverage cost control, and responsible service of alcohol.",
        "hiring_advantage": "Cocktail lounges, resort bars, and event caterers hired alumni because they could maintain immaculate bar stations and produce cocktails with speed and flair.",
        "human_advice": "Master 10 classic IBA cocktail recipes and speed pouring techniques to excel during bar trial shifts."
    },
    "FOOD PROCESSING": {
        "unique_aspects": "Thermal food preservation, meat curing, salting, dehydration, aseptic packaging, and Philippine FDA/HACCP regulatory standards.",
        "hiring_advantage": "Food manufacturing plants and agro-industrial enterprises hired alumni to supervise hygienic batch processing and ensure packaged goods shelf-stability.",
        "human_advice": "Highlight your understanding of food microbiology safety and packaging seals to secure quality assurance roles in food manufacturing."
    },
    "HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION": {
        "unique_aspects": "Guestroom cleaning protocols, chemical safety dilution, turn-down service, laundry linen handling, and 5-star room inspection standards.",
        "hiring_advantage": "Hotels, resorts, and serviced residences hired alumni because of their spotless room preparation, speed, and discreet guest relations.",
        "human_advice": "Maintain impeccable presentation and detail-oriented room inspection habits to advance into housekeeping floor supervisor roles."
    },
    "GARMENTS AND FASHION DESIGN": {
        "unique_aspects": "Pattern drafting, flat pattern manipulation, industrial sewing machine mastery, fabric drape analysis, and garment finishing.",
        "hiring_advantage": "Fashion ateliers, garment factories, and bridal studios hired alumni because of their precise seam allowances, clean stitching, and garment fit.",
        "human_advice": "Create a sample book with finished tailored pieces and pattern drafts to present to bespoke studios or launch your own custom tailoring business."
    },
    "BASIC ELECTRONICS": {
        "unique_aspects": "Analog/digital circuit troubleshooting, component soldering/desoldering, multimeter diagnostic signal tracing, and schematic diagram reading.",
        "hiring_advantage": "Electronics service centers, telecommunications subcontractors, and appliance repair firms hired alumni to repair consumer electronics and PCBs.",
        "human_advice": "Demonstrate clean micro-soldering and schematic tracing during practical tests to enter electronics technician positions."
    },
    "ARDUINO PROGRAMMING": {
        "unique_aspects": "Microcontroller C/C++ coding, sensor signal acquisition, actuator/relay control, breadboard prototyping, and IoT logic automation.",
        "hiring_advantage": "Automation shops, smart appliance developers, and STEM maker spaces hired alumni to prototype custom embedded control circuits.",
        "human_advice": "Build an interactive hardware prototype (e.g. automated sensor switch) to demonstrate your combined hardware and software skills to employers."
    },
    "COMPUTER AIDED DESIGN W/ APPLICATION": {
        "unique_aspects": "2D technical drafting, geometric dimensioning and tolerancing, layer architecture, and construction/mechanical blueprint generation.",
        "hiring_advantage": "Architectural firms, civil contractors, and MEP engineering teams hired alumni to turn conceptual design sketches into accurate, submission-ready blueprints.",
        "human_advice": "Compile a digital portfolio with complete floor plans, elevation views, and mechanical details in PDF and DWG formats."
    },
    "REFLEXOLOGY": {
        "unique_aspects": "Foot and hand reflex zone mapping, meridian acupressure therapy, ergonomic therapist posture, and client wellness consultation.",
        "hiring_advantage": "Wellness spas, health resorts, and rehabilitation clinics hired alumni for their therapeutic touch, client comfort, and knowledge of reflexology zones.",
        "human_advice": "Pair your reflexology skills with basic aromatherapy or massage therapy to build a loyal client following and boost earnings."
    },
    "BASIC COMPUTER AIDED DESIGN W/ DRAFTING": {
        "unique_aspects": "Foundational technical lettering, orthographic projection geometry, board drafting transition, and 2D vector CAD submittals.",
        "hiring_advantage": "Design studios and construction contractors hired graduates to assist architects and civil engineers with permit layouts and dimensioning sheets.",
        "human_advice": "Showcase clean orthographic and permit drawing samples in PDF format to enter junior drafting and estimating assistant roles."
    },
    "EVENTS MANAGEMENT": {
        "unique_aspects": "Event concept budgeting, venue floor planning, supplier negotiations, run-of-show scripting, and on-site stage logistics.",
        "hiring_advantage": "Banquet venues, wedding planners, and corporate agencies hired alumni because they executed guest registration and program cues smoothly under pressure.",
        "human_advice": "Document full event timelines and floorplan checklists you coordinated during practicum to stand out with corporate and hotel banquet teams."
    },
    "EMERGENCY SERVICES": {
        "unique_aspects": "Basic Life Support (BLS), CPR with AED operation, trauma wound care, spinal immobilization, and mass-casualty START triage.",
        "hiring_advantage": "LGU DRRMO response units, ambulance operators, and industrial safety teams hired graduates for verified practical emergency readiness.",
        "human_advice": "Keep your BLS/First Aid and EMS NC II credentials current to qualify quickly for ambulance crew and workplace safety officer roles."
    }
}

DEFAULT_PROGRAM_KNOWLEDGE = {
    "unique_aspects": "Hands-on vocational competence, safety protocols, and structured practical shop-floor execution.",
    "hiring_advantage": "Employers selected alumni because of their day-one practical readiness and verified vocational training over purely theoretical applicants.",
    "human_advice": "Combine your technical training with active networking and practical portfolio artifacts to accelerate job placement."
}

def get_program_domain_knowledge(program_name: str):
    clean = (program_name or "").strip().upper()
    code_aliases = {
        "SOP_AB": "ADVANCE BAKING",
        "SOP_AS": "AUTOMOTIVE SERVICING",
        "SOP_BAR": "BARTENDING",
        "SOP_BC": "BASIC COMPUTER",
        "SOP_CAD": "COMPUTER AIDED DESIGN W/ APPLICATION",
        "SOP_BE": "BASIC ELECTRONICS",
        "SOP_BK": "BOOKKEEPING",
        "SOP_BPP": "BREAD AND PASTRY PRODUCTION",
        "SOP_AP": "ARDUINO PROGRAMMING",
        "SOP_CP": "COMPUTER PROGRAMMING",
        "SOP_CSS": "COMPUTER SYSTEM SERVICING",
        "SOP_CK": "COOKERY",
        "SOP_EIM": "ELECTRICAL INSTALLATION AND MAINTENANCE",
        "SOP_EM": "EVENTS MANAGEMENT",
        "SOP_FBS": "FOOD AND BEVERAGE SERVICES",
        "SOP_FPP": "FOOD PROCESSING",
        "SOP_GFD": "GARMENTS AND FASHION DESIGN",
        "SOP_HH": "HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION",
        "SOP_AERAA": "MOTORCYCLE AND SMALL ENGINE SERVICING",
        "SOP_RMT": "REFLEXOLOGY",
        "SOP_RAS": "REFRIGERATION AND AIR - CONDITIONING SERVICES",
        "SOP_SMAW": "SHIELDED METAL ARC WELDING",
        "SOP_WPD": "WEB PAGE DEVELOPMENT",
    }
    if clean in code_aliases and code_aliases[clean] in PROGRAM_DOMAIN_KNOWLEDGE:
        return PROGRAM_DOMAIN_KNOWLEDGE[code_aliases[clean]]
    for key, val in PROGRAM_DOMAIN_KNOWLEDGE.items():
        if key in clean or clean in key:
            return val
    # Handle known aliases
    if "BASIC" in clean and "CAD" in clean:
        return PROGRAM_DOMAIN_KNOWLEDGE["BASIC COMPUTER AIDED DESIGN W/ DRAFTING"]
    if "CAD" in clean:
        return PROGRAM_DOMAIN_KNOWLEDGE["COMPUTER AIDED DESIGN W/ APPLICATION"]
    if "EVENT" in clean:
        return PROGRAM_DOMAIN_KNOWLEDGE["EVENTS MANAGEMENT"]
    if "EMERGENCY" in clean or "EMS" in clean:
        return PROGRAM_DOMAIN_KNOWLEDGE["EMERGENCY SERVICES"]
    if "SMAW" in clean or "WELDING" in clean:
        return PROGRAM_DOMAIN_KNOWLEDGE["SHIELDED METAL ARC WELDING"]
    if "RAC" in clean or "AIR" in clean or "CONDITIONING" in clean:
        return PROGRAM_DOMAIN_KNOWLEDGE["REFRIGERATION AND AIR - CONDITIONING SERVICES"]
    if "EIM" in clean or "ELECTRICAL" in clean:
        return PROGRAM_DOMAIN_KNOWLEDGE["ELECTRICAL INSTALLATION AND MAINTENANCE"]
    if "MMC" in clean or "MOTOR" in clean:
        return PROGRAM_DOMAIN_KNOWLEDGE["MOTOR AND MOTOR CONTROL"]
    if "BAKING" in clean or "PASTRY" in clean:
        return PROGRAM_DOMAIN_KNOWLEDGE["BREAD AND PASTRY PRODUCTION"]
    if "HOUSEKEEPING" in clean or "HOTEL" in clean:
        return PROGRAM_DOMAIN_KNOWLEDGE["HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION"]
    if "F&B" in clean or "BEVERAGE" in clean:
        return PROGRAM_DOMAIN_KNOWLEDGE["FOOD AND BEVERAGE SERVICES"]
    if "CHEF" in clean or "COOK" in clean:
        return PROGRAM_DOMAIN_KNOWLEDGE["COOKERY"]
    if "ARDUINO" in clean:
        return PROGRAM_DOMAIN_KNOWLEDGE["ARDUINO PROGRAMMING"]
    return DEFAULT_PROGRAM_KNOWLEDGE

@app.get("/analytics/model-diagnostics")
def get_model_diagnostics():
    return get_model_diagnostics_payload()

@app.post("/analytics/retrain")
def retrain_model_endpoint():
    try:
        diagnostics = train_model_pipeline()
        return {
            "status": "success",
            "message": diagnostics.get("reason", "Model trained and evaluated on eligible historical records."),
            "diagnostics": diagnostics
        }
    except Exception as e:
        raise HTTPException(status_code=503, detail="Model evaluation is unavailable.") from e

def get_program_tracer_stats(program_name: str):
    """
    Computes real-time empirical tracer metrics for a given SOP program track
    from MongoDB: historical employment rate (Ep), average field relevance (Ap),
    and timeframe-to-employment breakdowns (<3 months, <=6 months).
    """
    clean_prog = program_name.strip() if program_name else ""
    pipeline = [
        {
            "$match": {
                "programTaken": {"$regex": f"^{re.escape(clean_prog)}$", "$options": "i"} if clean_prog else {"$exists": True}
            }
        },
        {
            "$lookup": {
                "from": "alumnis",
                "localField": "alumniId",
                "foreignField": "_id",
                "as": "alumni"
            }
        },
        {"$unwind": "$alumni"},
        {"$match": {"alumni.approvalStatus": "approved", "isCompleted": {"$ne": False}}},
        {
            "$group": {
                "_id": None,
                "total": {"$sum": 1},
                "known_status": {"$sum": {"$cond": [{"$in": ["$alumni.employmentStatus", ["Employed", "Unemployed"]]}, 1, 0]}},
                "employed": {
                    "$sum": {"$cond": [{"$eq": ["$alumni.employmentStatus", "Employed"]}, 1, 0]}
                },
                "avgField": {
                    "$avg": {
                        "$cond": [
                            {"$eq": ["$alumni.employmentStatus", "Employed"]},
                            "$alumni.fieldRelevance",
                            None
                        ]
                    }
                },
                "under1m": {
                    "$sum": {"$cond": [{"$and": [{"$eq": ["$alumni.employmentStatus", "Employed"]}, {"$eq": ["$alumni.timeframeToJob", "<1_month"]}]}, 1, 0]}
                },
                "m1to3": {
                    "$sum": {"$cond": [{"$and": [{"$eq": ["$alumni.employmentStatus", "Employed"]}, {"$eq": ["$alumni.timeframeToJob", "1-3_months"]}]}, 1, 0]}
                },
                "m3to6": {
                    "$sum": {"$cond": [{"$and": [{"$eq": ["$alumni.employmentStatus", "Employed"]}, {"$eq": ["$alumni.timeframeToJob", "3-6_months"]}]}, 1, 0]}
                },
                "tesdaCount": {
                    "$sum": {"$cond": [{"$and": [{"$ne": ["$tesdaCertification", None]}, {"$ne": ["$tesdaCertification", "None"]}, {"$ne": ["$tesdaCertification", ""]}]}, 1, 0]}
                }
            }
        }
    ]
    try:
        agg = list(programs_col.aggregate(pipeline)) if db_connected else []
        if agg and agg[0]["total"] > 0:
            total = agg[0]["total"]
            employed = agg[0]["employed"]
            avg_field = agg[0]["avgField"]
            known_status = agg[0]["known_status"]
            under1m = agg[0].get("under1m", 0)
            m1to3 = agg[0].get("m1to3", 0)
            m3to6 = agg[0].get("m3to6", 0)
            fast_hired = under1m + m1to3
            within_6m = fast_hired + m3to6
            tesda_count = agg[0].get("tesdaCount", 0)
            return {
                "employment_rate": round(employed / known_status, 3) if known_status else None,
                "field_alignment": round(avg_field / 5.0, 3) if avg_field is not None else None,
                "total_graduates": total,
                "employed_count": employed,
                "fast_hired": fast_hired,
                "within_6months": within_6m,
                "fast_pct": round((fast_hired / employed) * 100, 1) if employed > 0 else 0.0,
                "w6_pct": round((within_6m / employed) * 100, 1) if employed > 0 else 0.0,
                "tesda_rate": round(tesda_count / total, 3) if total > 0 else 0.0
            }
    except Exception as e:
        print(f"Error fetching tracer stats for {program_name}: {e}")
        
    return {
        "employment_rate": None,
        "field_alignment": None,
        "total_graduates": 0,
        "employed_count": 0,
        "fast_hired": 0,
        "within_6months": 0,
        "fast_pct": 0.0,
        "w6_pct": 0.0,
        "tesda_rate": 0.0
    }

@app.post("/analytics/program-explainability")
def explain_program(metrics: ProgramMetrics):
    return score_program(metrics, model_state)


def score_program(metrics: ProgramMetrics, scoring_state):
    e = metrics.employment_rate
    a = metrics.field_alignment
    u = metrics.tesda_rate
    t = metrics.avg_timeframe
    
    _, _, (w1, w2, w3, w4), diagnostics = scoring_state
    mcpii_score = (w1 * e) + (w2 * a) + (w3 * u) + (w4 * t)
    counts = (metrics.total_takers, metrics.employed_count, metrics.fast_hired_count, metrics.within_6months_count)
    tracer = get_program_tracer_stats(metrics.program_name) if None in counts else {}
    total_takers = metrics.total_takers if metrics.total_takers is not None else tracer.get("total_graduates", 0)
    employed_count = metrics.employed_count if metrics.employed_count is not None else tracer.get("employed_count", 0)
    fast_hired = metrics.fast_hired_count if metrics.fast_hired_count is not None else tracer.get("fast_hired", 0)
    within_6m = metrics.within_6months_count if metrics.within_6months_count is not None else tracer.get("within_6months", 0)
    
    if employed_count > 0:
        fast_pct = round((fast_hired / employed_count) * 100, 1)
        w6_pct = round((within_6m / employed_count) * 100, 1)
    else:
        fast_pct = tracer.get("fast_pct", 0.0)
        w6_pct = tracer.get("w6_pct", 0.0)

    # 2. Multi-Criteria Pillar Breakdown (Mathematical Proof for Thesis Defense)
    # Explains the mathematical contribution of each variable to the final MCPII score
    p_emp = round(w1 * e * 100, 1)
    p_align = round(w2 * a * 100, 1)
    p_tesda = round(w3 * u * 100, 1)
    p_time = round(w4 * t * 100, 1)

    raw_mcpii_pct = round(mcpii_score * 100, 1)
    tier_code = "high" if raw_mcpii_pct >= 72 else "core" if raw_mcpii_pct >= 55 else "specialized"
    tier = {"high": "Tier 1", "core": "Tier 2", "specialized": "Tier 3"}[tier_code]
    comparative_summary = f"{employed_count} of {total_takers} program records report employment."
    timeframe_stat = f"{fast_hired} program records report finding work within three months."
    info = get_program_domain_knowledge(metrics.program_name)
    human_advice = info["human_advice"]

    return {
        "program_name": metrics.program_name,
        "mcpii_score": raw_mcpii_pct,
        "score_source": "heuristic" if diagnostics.get("status") != "evaluated" else "model_weighted",
        "diagnosis": "Tier based on the weighted MCPII composite score.",
        "impact_tier": f"{tier} · Composite score",
        "tier_badge": tier,
        "tier_code": tier_code,
        "comparative_summary": comparative_summary,



        "pillar_contributions": {
            "employment_yield": p_emp,
            "field_alignment": p_align,
            "tesda_value": p_tesda,
            "timeframe_velocity": p_time
        },

        "explanations": [comparative_summary, timeframe_stat],
        "action_plan": [human_advice],
        "timeframe_stat": timeframe_stat,
        "unique_aspects": info["unique_aspects"],
        "human_advice": human_advice,
        "fast_hired_count": fast_hired,
        "fast_hired_pct": fast_pct,
        "within_6months_pct": w6_pct,
        "employed_count": employed_count,
        "total_takers": total_takers
    }

@app.post("/analytics/batch-program-explainability")
def batch_explain_programs(metrics_list: List[ProgramMetrics]):
    """
    Batched explainability endpoint that evaluates all programs in a single server-to-server request,
    eliminating the N+1 browser network storm.
    """
    scoring_state = model_state
    return [score_program(metrics, scoring_state) for metrics in metrics_list]

@app.post("/analytics/alumni-hirability")
def calculate_personal_hirability(profile: AlumniProfile):
    # 1. Fetch real-time empirical tracer stats for this specific program from MongoDB
    tracer = get_program_tracer_stats(profile.program_name)
    ep = tracer["employment_rate"]
    ap = tracer["field_alignment"]
    if ep is None or ap is None:
        return {"hirability_rate": None, "score_source": "insufficient_data", "recommendations": []}
    modules = max(profile.completed_modules or 1, 1)
    
    model, totals, (w1, w2, w3, w4), _ = model_state
    model_features = program_features(totals, profile.program_name)
    module_factor = min(modules, 3) / 3.0

    def score(has_tesda):
        baseline = w1 * ep + w2 * ap + w3 * has_tesda + w4 * module_factor
        if model is None:
            return baseline * 100
        probability = model.predict_proba([model_features + [has_tesda, modules]])[0][1]
        return (0.60 * baseline + 0.40 * probability) * 100

    current_score = min(max(round(score(profile.has_tesda), 1), 15.0), 98.0)
    recommendations = []
    if profile.has_tesda == 0:
        difference = round(score(1) - score(0), 1)
        recommendations.append({
            "action": f"Explore TESDA National Certification for {profile.program_name}",
            "boost": f"{difference:+.1f} score points",
            "reason": "Estimated change in the scoring formula when certification is selected.",
            "source": "SOPTracer scoring model" if model is not None else "SOPTracer scoring heuristic",
        })

    # Semantic Recommendation using all-MiniLM-L6-v2
    ACTION_DB = [
        {
            "desc": "Food processing, preservation, packaging, culinary, kitchen prep",
            "action": "Acquire Food Processing NC II Certification",
            "reason": "Demonstrates strict adherence to sanitary and quality food production standards.",
            "source": "TESDA National Tracer Study"
        },
        {
            "desc": "Culinary, chef, restaurant, cooking, hospitality, kitchen",
            "action": "Join the LTB Philippines Chefs Association",
            "reason": "Networking with industry professionals dramatically increases high-end hotel placements.",
            "source": "Philippine Culinary Industry Standard"
        },
        {
            "desc": "Basic computer, hardware, networking, troubleshooting, IT",
            "action": "Acquire Computer Systems Servicing NC II",
            "reason": "Mandatory benchmark for entry-level IT hardware support roles.",
            "source": "TESDA National Tracer Study"
        },
        {
            "desc": "Web page development, coding, programming, HTML, CSS, frontend, backend",
            "action": "Build a Public GitHub Portfolio with 3 Live Projects",
            "reason": "Tech recruiters prioritize demonstrable code over academic credentials.",
            "source": "Global Tech Industry Hiring Standards"
        },
        {
            "desc": "Automotive, small engine mechanic, repair, cars",
            "action": "Complete Hybrid/Electric Vehicle Servicing Course",
            "reason": "EV mechanics command a higher starting salary due to transitioning market demands.",
            "source": "Department of Energy (DOE) & TESDA"
        },
        {
            "desc": "Housekeeping, hotel operation, room cleaning, hospitality, service",
            "action": "Complete a Foreign Language Basic Course (e.g., Mandarin or Japanese)",
            "reason": "Bilingual hospitality staff have a significantly higher overseas deployment rate.",
            "source": "POEA / DMW Deployment Statistics"
        },
        {
            "desc": "Electrical, wiring, maintenance, technician",
            "action": "Pass the Registered Master Electrician (RME) Licensure Exam",
            "reason": "Legally permits signing of electrical plans, elevating employment grade.",
            "source": "Professional Regulation Commission (PRC)"
        },
        {
            "desc": "Bookkeeping, accounting, finance, clerical",
            "action": "Acquire Certified Bookkeeper (CB) Designation",
            "reason": "Raises trust for freelance and corporate bookkeeping roles.",
            "source": "National Institute of Accounting Technicians (NIAT)"
        },
        {
            "desc": "Events coordinator, planning, hospitality, management",
            "action": "Learn specialized Event Management CRM Software (e.g., Cvent)",
            "reason": "Digital tool proficiency is highly sought after in modern event planning.",
            "source": "Philippine Association of Convention/Exhibition Organizers (PACEOS)"
        }
    ]
    
    action_descs = [item["desc"] for item in ACTION_DB]
    
    prog_emb = embed_model.encode(profile.program_name, convert_to_tensor=True)
    action_embs = embed_model.encode(action_descs, convert_to_tensor=True)
    
    # Cosine Similarity between Alumni Program and Action Descriptions
    scores = util.cos_sim(prog_emb, action_embs)[0].cpu().numpy()
    best_idx = scores.argmax()
    match_score = float(scores[best_idx])
    best_action = ACTION_DB[best_idx]
    
    
    recommendations.append({
        "action": best_action["action"],
        "boost": None,
        "reason": f"{best_action['reason']} (Curriculum Alignment: {round(match_score * 100, 1)}%)",
        "source": best_action["source"]
    })
    
    return {
        "hirability_rate": round(current_score, 1),
        "score_source": "model_assisted" if model is not None else "heuristic",
        "recommendations": recommendations,
        "program_tracer_stats": tracer
    }

@app.post("/recommend")
def recommend_career(req: RecommendRequest):
    try:
        job_profiles = {
            "Junior Software Developer / Programmer": "COMPUTER PROGRAMMING Java SQL APIs algorithm OOP debugging database associate QA specialist",
            "Frontend Web Developer / UI Designer": "WEB PAGE DEVELOPMENT HTML5 CSS3 JavaScript React web design WordPress responsive website administrator",
            "Computer Systems & Network Technician": "COMPUTER SYSTEM SERVICING hardware assembly OS setup LAN cabling helpdesk IT support computer repair",
            "Data Entry & Digital Office Specialist": "BASIC COMPUTER office productivity spreadsheets Word Excel typing virtual assistant billing clerk",
            "CAD Operator & Architectural Draftsperson": "COMPUTER AIDED DESIGN W/ APPLICATION 2D 3D AutoCAD modeling BIM blueprints architectural mechanical drafting",
            "Drafting Assistant & Layout Aide": "BASIC COMPUTER AIDED DESIGN W/ DRAFTING permit drawing orthographic lettering estimator layout artist",
            "Structural Welder & Metal Fabricator": "SHIELDED METAL ARC WELDING SMAW pipe shipyard steel welding fabrication 1G 4G",
            "Building Electrician & Wiring Contractor": "ELECTRICAL INSTALLATION AND MAINTENANCE PEC conduit panelboard wiring solar PV master electrician trainee",
            "Industrial Motor Control & Automation Tech": "MOTOR AND MOTOR CONTROL magnetic contactors 3-phase motors VFD ladder logic factory maintenance",
            "HVAC-R & Chiller Technician": "REFRIGERATION AND AIR - CONDITIONING SERVICES inverter AC split-type refrigerant brazing cold storage",
            "Consumer Electronics & PCB Repair Tech": "BASIC ELECTRONICS soldering multimeter oscilloscope audio video appliance board smart home sensor",
            "Embedded Systems & Arduino Technician": "ARDUINO PROGRAMMING microcontroller C++ sensor actuator breadboard IoT prototyping",
            "Automotive Diagnostic & Service Mechanic": "AUTOMOTIVE SERVICING engine overhaul OBD2 EFI brake underchassis fleet maintenance mechanic",
            "Motorcycle & Small Engine Mechanic": "MOTORCYCLE AND SMALL ENGINE SERVICING carburetor CVT scooter tuning two-stroke four-stroke generator pump",
            "Commercial Line Cook / Culinary Chef": "COOKERY knife skills HACCP sauces catering kitchen supervisor commissary commis chef",
            "Commercial Baker & Bread Specialist": "BREAD AND PASTRY PRODUCTION artisan bread yeast dough oven bakeshop pastry cook",
            "Specialty Cake Designer & Pastry Sous Chef": "ADVANCE BAKING fondant sculpting ganache tiered cakes gateaux chocolate boutique pastry chef",
            "Dining Room Captain & F&B Server": "FOOD AND BEVERAGE SERVICES banquet hotel dining wine steward host catering operations",
            "Mixologist / Bartender & Specialty Barista": "BARTENDING classic cocktails flair beverage captain coffee barista cruise lounge",
            "Food Processing & QA Technician": "FOOD PROCESSING curing smoking canning vacuum packaging HACCP thermal QA food business",
            "Hotel Room Attendant & Housekeeping Lead": "HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION hotel rooms linen laundry cruise steward",
            "Certified Bookkeeper & Accounting Clerk": "BOOKKEEPING journal ledger trial balance AP AR audit payroll tax compliance accounting aide",
            "Events Coordinator & Banquet Logistics Lead": "EVENTS MANAGEMENT wedding planner corporate conventions stage production exhibition run-of-show",
            "Garment Pattern Maker & Dressmaker": "GARMENTS AND FASHION DESIGN tailoring sewing pattern grading atelier boutique alterations clothing brand",
            "Licensed Wellness Massage & Reflexologist": "REFLEXOLOGY therapeutic hilot acupressure ventosa cupping spa resort rehab wellness practitioner",
            "Emergency Medical Technician & DRRMO Responder": "EMERGENCY SERVICES BLS CPR AED trauma splinting ambulance rescue first aider industrial safety"
        }
        
        job_titles = list(job_profiles.keys())
        job_descriptions = list(job_profiles.values())
            
        alumni_emb = embed_model.encode(req.alumni_skills, convert_to_tensor=True)
        job_embs = embed_model.encode(job_descriptions, convert_to_tensor=True)
        
        cosine_scores = util.cos_sim(alumni_emb, job_embs)[0]
        scores = cosine_scores.cpu().numpy()
        top_indices = scores.argsort()[::-1]
        
        # Elevated threshold (0.35) avoids semantic noise floor of all-MiniLM-L6-v2
        SIMILARITY_THRESHOLD = 0.35
        recommendations = []
        for i in top_indices[:3]: 
            score_val = float(scores[i])
            if score_val >= SIMILARITY_THRESHOLD:
                if score_val >= 0.55:
                    reasoning = f"Direct vocational alignment ({round(score_val * 100, 1)}% semantic affinity) with verified core trade skills."
                elif score_val >= 0.42:
                    reasoning = f"High transferable skill crossover ({round(score_val * 100, 1)}% affinity) to target industrial role."
                else:
                    reasoning = f"Complementary vocational synergy ({round(score_val * 100, 1)}% affinity) suited for entry-level specialization."

                recommendations.append({
                    "profile_index": int(i),
                    "score": round(score_val, 3),
                    "profile_text": job_titles[i],
                    "reason": reasoning
                })
                
        if not recommendations:
            # Academic fallback: Avoid blank/empty UI for non-standard or highly specialized vocational inputs
            best_idx = int(top_indices[0])
            best_score = float(scores[best_idx])
            recommendations.append({
                "profile_index": best_idx,
                "score": round(best_score, 3),
                "profile_text": job_titles[best_idx],
                "reason": "Specialized vocational skill track: direct commercial trade placement or licensed independent contractor pathway recommended."
            })
                
        return {"recommendations": recommendations}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Semantic Job Match & Skill Gap Recommender Engine

VOCATIONAL_CAREER_BENCHMARKS = [
    {
        "id": "it_dev",
        "psoc_code": "PSOC-2512: Software & Web Developers",
        "tesda_tr_code": "TESDA TR-WEB311 (Web Development NC III)",
        "title": "Frontend Web Developer & UI Specialist",
        "sop_track": "WEB PAGE DEVELOPMENT",
        "category": "Information & Communications Technology",
        "sop_credential": "EARIST Certificate of Training: Web Page Development",
        "aligned_jobs": [
            "Frontend Web Developer",
            "UI/UX Web Designer",
            "WordPress / Webflow Specialist",
            "Website Administrator",
            "E-Commerce Web Technician",
            "Responsive Web Support Specialist"
        ],
        "core_competencies": [
            "HTML5 / CSS3 Responsive Layouts",
            "JavaScript & Frontend Component Architecture",
            "Database Design & SQL/NoSQL Queries",
            "RESTful API Development & Web Service Integration",
            "Git Version Control & Deployment Automation",
            "Web Application Security & OWASP Sanitization"
        ],
        "keywords": "web development frontend ui ux designer wordpress webflow website administrator e-commerce responsive javascript react html css",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Web Application & Responsive UI Track",
            "earist_location": "SOP Computer Laboratory 304, Manila Campus Main",
            "open_courseware_title": "MDN Web Docs & Industry Full-Stack Standards",
            "open_courseware_url": "https://developer.mozilla.org/en-US/docs/Learn"
        }
    },
    {
        "id": "software_dev",
        "psoc_code": "PSOC-2514: Application Programmers",
        "tesda_tr_code": "TESDA TR-PRG311 (Programming Java NC III)",
        "title": "Junior Software & Database Programmer",
        "sop_track": "COMPUTER PROGRAMMING",
        "category": "Information & Communications Technology",
        "sop_credential": "EARIST Certificate of Training: Computer Programming",
        "aligned_jobs": [
            "Junior Software Developer",
            "Java Application Programmer",
            "Technical QA Specialist",
            "Database Associate",
            "Backend API Support Developer",
            "Systems Analyst Trainee"
        ],
        "core_competencies": [
            "HTML5 / CSS3 Responsive Layouts",
            "JavaScript & Frontend Component Architecture",
            "Database Design & SQL/NoSQL Queries",
            "RESTful API Development & Web Service Integration",
            "Git Version Control & Deployment Automation",
            "Software Logic & Object-Oriented Programming (OOP)",
            "Algorithm Design, Testing & Code Debugging"
        ],
        "keywords": "computer programming software developer java python backend api qa testing database sql nosql oop systems analyst",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Object-Oriented Programming & SQL Database Lab",
            "earist_location": "SOP Computer Laboratory 304, Manila Campus Main",
            "open_courseware_title": "Open Computer Science & Java Backend Curriculum",
            "open_courseware_url": "https://developer.mozilla.org/en-US/docs/Learn"
        }
    },
    {
        "id": "it_support",
        "psoc_code": "PSOC-7422: ICT & Network Technicians",
        "tesda_tr_code": "TESDA TR-CSS211 (Computer Systems Servicing NC II)",
        "title": "Computer Systems & Network Technician",
        "sop_track": "COMPUTER SYSTEM SERVICING",
        "category": "Information & Communications Technology",
        "sop_credential": "EARIST Certificate of Training: Computer Servicing",
        "aligned_jobs": [
            "Computer Systems Technician",
            "IT Support Helpdesk Associate",
            "Network Cabling Installer",
            "Computer Repair Entrepreneur",
            "Desktop Hardware Field Engineer",
            "Office LAN Support Specialist"
        ],
        "core_competencies": [
            "Hardware Assembly & Component Diagnostic Testing",
            "Operating System Installation & Driver Provisioning",
            "LAN Cable Termination & Network Patching",
            "Router & Switch Configuration Protocols",
            "Preventive Computer Maintenance & Malware Remediation",
            "Server Setup & Domain Directory Administration"
        ],
        "keywords": "computer system servicing hardware networking css technician helpdesk lan cabling router repair field engineer",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Hardware Servicing & Local Area Networking Workshop",
            "earist_location": "Engineering Technology Building, 2nd Floor, Hardware Lab",
            "open_courseware_title": "Cisco Skills For All / Hardware & Network Diagnostics",
            "open_courseware_url": "https://skillsforall.com/"
        }
    },
    {
        "id": "office_ict",
        "psoc_code": "PSOC-4132: Data Entry & Office Support Clerks",
        "tesda_tr_code": "TESDA TR-ICT111 (Basic Computer & Office Productivity)",
        "title": "Data Entry & Digital Office Specialist",
        "sop_track": "BASIC COMPUTER",
        "category": "Information & Communications Technology",
        "sop_credential": "EARIST Certificate of Training: Basic Computer Operations",
        "aligned_jobs": [
            "Data Entry Specialist",
            "Administrative Office Assistant",
            "Virtual Assistant Associate",
            "Billing Clerk",
            "Records Encoding Officer",
            "Frontline Document Specialist"
        ],
        "core_competencies": [
            "Computer Hardware Operations & Peripheral Setup",
            "Operating System Navigation & File Management",
            "Office Productivity Software (Word, Excel, PowerPoint)",
            "Internet Navigation, Email & Cybersecurity Awareness",
            "Basic Preventive Maintenance & Troubleshooting"
        ],
        "keywords": "basic computer data entry administrative office assistant virtual assistant billing clerk encoding document spreadsheet excel word",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Digital Literacy & Office Productivity Suite",
            "earist_location": "SOP Digital Literacy Lab 102, Manila Campus",
            "open_courseware_title": "GCFLearnFree Digital Office & Spreadsheet Essentials",
            "open_courseware_url": "https://edu.gcfglobal.org/en/"
        }
    },
    {
        "id": "cad_drafting",
        "psoc_code": "PSOC-3118: Technical Draughtspersons",
        "tesda_tr_code": "TESDA TR-CAD211 (Technical Drafting NC II)",
        "title": "Architectural & Mechanical CAD Draftsman",
        "sop_track": "COMPUTER AIDED DESIGN W/ APPLICATION",
        "category": "Engineering & Technology",
        "sop_credential": "EARIST Certificate of Training: Technical CAD Drafting",
        "aligned_jobs": [
            "Junior CAD Operator",
            "Architectural Draftsperson",
            "Engineering Assistant",
            "3D Modeler",
            "BIM & CAD Detailer",
            "Structural Blueprint Designer"
        ],
        "core_competencies": [
            "2D Orthographic & Sectional Drawing Drafting",
            "3D Isometric Solid Modeling & Rendering",
            "Layer Management, Dimensioning & Annotation Standards",
            "Architectural Floor Plans & Elevation Generation",
            "Mechanical Component Tolerancing & Assembly Layouts",
            "Plotter Scaling & Technical File Export (DWG, PDF)"
        ],
        "keywords": "cad drafting computer aided design autocad architectural draftsperson 3d modeler bim detailer structural blueprint engineering",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Computer-Aided Technical Drafting Lab",
            "earist_location": "Architecture & Engineering CAD Lab, 4th Floor Tech Center",
            "open_courseware_title": "Autodesk Design Academy & Engineering Drafting Standards",
            "open_courseware_url": "https://www.autodesk.com/education"
        }
    },
    {
        "id": "basic_drafting",
        "psoc_code": "PSOC-3118: Junior Technical Drafting Aides",
        "tesda_tr_code": "TESDA TR-CAD111 (Technical Drafting NC II Foundational)",
        "title": "Technical Drafting Assistant & Layout Artist",
        "sop_track": "BASIC COMPUTER AIDED DESIGN W/ DRAFTING",
        "category": "Engineering & Technology",
        "sop_credential": "EARIST Certificate of Training: Basic CAD Drafting",
        "aligned_jobs": [
            "Drafting Assistant",
            "Permit Drawing Aide",
            "Technical Estimator Trainee",
            "Junior Layout Artist",
            "Architectural Shop Drawing Aide",
            "Survey Plotting Clerk"
        ],
        "core_competencies": [
            "Basic Technical Drawing & Geometry Construction",
            "2D Computer-Aided Drafting Tools & Commands",
            "Orthographic Projection & Sectional Views",
            "Dimensioning Styles & Blueprint Layout Preparation"
        ],
        "keywords": "basic cad drafting assistant permit drawing technical estimator layout artist shop drawing survey plotting blueprint",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Foundational Board & 2D Vector Drafting",
            "earist_location": "Architecture & Engineering Drafting Studio, Tech Building",
            "open_courseware_title": "Autodesk Drafting Basics & Blueprint Standards",
            "open_courseware_url": "https://www.autodesk.com/education"
        }
    },
    {
        "id": "welding_smaw",
        "psoc_code": "PSOC-7212: Welders & Flamecutters",
        "tesda_tr_code": "TESDA TR-WLD211 (Shielded Metal Arc Welding NC II)",
        "title": "Structural Welder & Metal Fabricator",
        "sop_track": "SHIELDED METAL ARC WELDING",
        "category": "Industrial & Automotive Trades",
        "sop_credential": "EARIST Certificate of Training: SMAW Welding",
        "aligned_jobs": [
            "Structural Welder (Local/Overseas)",
            "Pipe Fabrication Welder",
            "Metal Shop Fabricator",
            "Shipyard Welder",
            "Construction Steel Welder",
            "Heavy Equipment Repair Welder"
        ],
        "core_competencies": [
            "1G to 4G Groove & Fillet Weld Execution",
            "Oxy-Acetylene Cutting & Joint Beveling",
            "Weld Quality Inspection & Defect Evaluation",
            "Engineering Blueprint & Welding Symbol Reading",
            "PPE & Industrial Shopfloor Safety Compliance",
            "Electrode Selection (E6011, E7018) & Amperage Setting"
        ],
        "keywords": "shielded metal arc welding smaw structural welder pipe fabrication metal shop shipyard steel heavy equipment",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Heavy Metal Fabrication & Welding Facility",
            "earist_location": "Industrial Trades Compound, Welding Booths 1-12",
            "open_courseware_title": "American Welding Society (AWS) Technical Safety Standards",
            "open_courseware_url": "https://www.aws.org/"
        }
    },
    {
        "id": "electrical_inst",
        "psoc_code": "PSOC-7411: Building Electricians",
        "tesda_tr_code": "TESDA TR-EIM211 (Electrical Installation & Maintenance NC II)",
        "title": "Building Electrical Wiring & Solar Technician",
        "sop_track": "ELECTRICAL INSTALLATION AND MAINTENANCE",
        "category": "Electrical & Electronics",
        "sop_credential": "EARIST Certificate of Training: Electrical Installation",
        "aligned_jobs": [
            "Licensed Master Electrician Trainee",
            "Building Maintenance Electrician",
            "Residential Wiring Contractor",
            "Electrical Estimator",
            "Commercial Panel Installer",
            "Solar PV Wiring Technician"
        ],
        "core_competencies": [
            "Residential & Commercial Conduit Bending",
            "Breaker Panel Board Sizing & Installation",
            "Single-Phase & Three-Phase Motor Control Circuits",
            "Multimeter Circuit Testing & Ground Fault Tracing",
            "Philippine Electrical Code (PEC) Adherence",
            "Lighting Controls & Auxiliary System Integration"
        ],
        "keywords": "electrical installation maintenance electrician master electrician building wiring panel installer estimator solar pv conduit pec",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Building Electrical Wiring & PEC Laboratory",
            "earist_location": "Electrical Technology Building, Lab 201",
            "open_courseware_title": "Philippine Electrical Code (PEC) Standards & Safety",
            "open_courseware_url": "https://open.umn.edu/opentextbooks"
        }
    },
    {
        "id": "motor_control",
        "psoc_code": "PSOC-7412: Industrial Motor & Control Mechanics",
        "tesda_tr_code": "TESDA TR-MMC211 (Industrial Automation & Motor Control)",
        "title": "Industrial Motor Control & Automation Technician",
        "sop_track": "MOTOR AND MOTOR CONTROL",
        "category": "Electrical & Electronics",
        "sop_credential": "EARIST Certificate of Training: Motor & Control Systems",
        "aligned_jobs": [
            "Industrial Automation Technician",
            "Motor Control Specialist",
            "Plant Electro-Mechanical Aide",
            "Factory Maintenance Crew",
            "Rewinding & Starter Technician",
            "Conveyor Controls Technician"
        ],
        "core_competencies": [
            "AC/DC Electric Motor Assembly & Rewinding Inspection",
            "Magnetic Contactor, Overload Relay & Pushbutton Wiring",
            "Forward-Reverse & Wye-Delta Motor Starter Installation",
            "Variable Frequency Drive (VFD) Parameter Configuration",
            "Industrial Ladder Diagram & Control Circuit Troubleshooting",
            "Multimeter Circuit Testing & Ground Fault Tracing"
        ],
        "keywords": "motor control industrial automation contactor electro-mechanical plant factory maintenance rewinding starter conveyor vfd",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Three-Phase Motor Drives & Ladder Control Lab",
            "earist_location": "Industrial Automation & Electro-Mechanical Lab, CIT Wing",
            "open_courseware_title": "Industrial Motor Controls & Automation Open Reference",
            "open_courseware_url": "https://open.umn.edu/opentextbooks"
        }
    },
    {
        "id": "hvac_r",
        "psoc_code": "PSOC-7127: Refrigeration & AC Mechanics",
        "tesda_tr_code": "TESDA TR-RAC211 (RAC Servicing NC II)",
        "title": "Refrigeration & Air-Conditioning Technician",
        "sop_track": "REFRIGERATION AND AIR - CONDITIONING SERVICES",
        "category": "Industrial & Automotive Trades",
        "sop_credential": "EARIST Certificate of Training: RAC Servicing",
        "aligned_jobs": [
            "HVAC-R Certified Technician",
            "Commercial Chiller Service Tech",
            "Appliance Service Shop Owner",
            "Cooling System Installer",
            "Inverter Split-AC Specialist",
            "Cold Storage Maintenance Tech"
        ],
        "core_competencies": [
            "Split-Type & Inverter AC Unit Installation",
            "System Evacuation, Leak Detection & Pressure Testing",
            "Refrigerant Recovery, Charging (R32, R410A) & Vacuuming",
            "Compressor Electrical Testing & Capacitor Replacement",
            "Copper Tubing Flaring, Swaging & Silver Brazing",
            "Preventive Chemical Cleaning & Airflow Optimization"
        ],
        "keywords": "refrigeration air conditioning hvac rac chiller cooling inverter split ac cold storage compressor refrigerant",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Inverter Air Conditioning & Refrigeration Bay",
            "earist_location": "CIT HVAC Testing Center, Ground Floor Annex",
            "open_courseware_title": "ASHRAE Refrigeration & Air Conditioning Principles",
            "open_courseware_url": "https://open.umn.edu/opentextbooks"
        }
    },
    {
        "id": "electronics_tech",
        "psoc_code": "PSOC-7421: Electronics Mechanics & Servicers",
        "tesda_tr_code": "TESDA TR-ELX211 (Consumer Electronics Servicing NC II)",
        "title": "Consumer Electronics & PCB Service Technician",
        "sop_track": "BASIC ELECTRONICS",
        "category": "Electrical & Electronics",
        "sop_credential": "EARIST Certificate of Training: Basic Electronics",
        "aligned_jobs": [
            "Consumer Electronics Technician",
            "Audio/Video Service Specialist",
            "PCB Assembly Operator",
            "Bench Repair Tech",
            "Appliance Board Diagnostic Tech",
            "Smart Home Sensor Installer"
        ],
        "core_competencies": [
            "Electronic Component Identification & Color Coding",
            "Soldering & Desoldering Techniques",
            "Multimeter Voltage, Current & Resistance Testing",
            "Circuit Schematic Reading & Breadboard Prototyping",
            "DC Power Supply & Basic PCB Assembly"
        ],
        "keywords": "basic electronics arduino consumer electronics audio video pcb assembly bench repair appliance board soldering smart home sensor",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Micro-Soldering & Electronic Diagnostics Lab",
            "earist_location": "Electronics Bench & Circuit Lab, CIT 2nd Floor",
            "open_courseware_title": "MIT OpenCourseWare Circuits & Electronics Fundamentals",
            "open_courseware_url": "https://ocw.mit.edu/"
        }
    },
    {
        "id": "automotive_mech",
        "psoc_code": "PSOC-7231: Motor Vehicle Mechanics",
        "tesda_tr_code": "TESDA TR-ATS211 (Automotive Servicing NC II)",
        "title": "Automotive Diagnostic & Service Technician",
        "sop_track": "AUTOMOTIVE SERVICING",
        "category": "Industrial & Automotive Trades",
        "sop_credential": "EARIST Certificate of Training: Automotive Servicing",
        "aligned_jobs": [
            "Certified Automotive Mechanic",
            "Underchassis Specialist",
            "Service Center Diagnostic Technician",
            "Fleet Maintenance Officer",
            "Auto Electrical & EFI Tech",
            "Lube & Brake Bay Specialist"
        ],
        "core_competencies": [
            "Engine Overhaul & Cylinder Compression Testing",
            "Brake System Service, Bleeding & Rotor Lathing",
            "OBD-II Computer Diagnostic Scanner Interpretation",
            "Automotive Electrical Circuit Troubleshooting",
            "Suspension Geometry & Wheel Alignment",
            "Transmission Servicing & Fluid Dynamics"
        ],
        "keywords": "automotive servicing mechanic underchassis diagnostic technician fleet maintenance auto electrical efi brake car engine obd",
        "upskilling_pathways": {
            "earist_offering": "EARIST College of Industrial Technology - Automotive Service Bay",
            "earist_location": "CIT Heavy Automotive Workshop, Grounds Complex",
            "open_courseware_title": "Automotive Engineering Fundamentals & Diagnostics",
            "open_courseware_url": "https://open.umn.edu/opentextbooks"
        }
    },
    {
        "id": "motorcycle_mech",
        "psoc_code": "PSOC-7234: Motorcycle & Small Engine Mechanics",
        "tesda_tr_code": "TESDA TR-MES211 (Motorcycle/Small Engine Servicing NC II)",
        "title": "Motorcycle & Small Engine Master Mechanic",
        "sop_track": "MOTORCYCLE AND SMALL ENGINE SERVICING",
        "category": "Industrial & Automotive Trades",
        "sop_credential": "EARIST Certificate of Training: Motorcycle Servicing",
        "aligned_jobs": [
            "Motorcycle Master Mechanic",
            "Small Engine Repair Technician",
            "Motorcycle Dealership Service Crew",
            "Independent Shop Owner",
            "CVT & Scooter Tune-Up Specialist",
            "Generator & Pump Mechanic"
        ],
        "core_competencies": [
            "Four-Stroke & Two-Stroke Engine Tuning & Disassembly",
            "Carburetor Tuning & Electronic Fuel Injection (EFI) Diagnostics",
            "Motorcycle Electrical Systems & Magneto Stator Testing",
            "Clutch, Gearbox & Drive Chain Maintenance",
            "Hydraulic Disc Brake Bleeding & Caliper Overhaul"
        ],
        "keywords": "motorcycle small engine mechanic dealership cvt scooter tune up generator pump carburetor efi clutch drive chain",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Motorcycle EFI & CVT Diagnostics Workshop",
            "earist_location": "Motorcycle Pit & Small Engine Lab, CIT Compound",
            "open_courseware_title": "Small Engine Systems & Four-Stroke Overhaul Guides",
            "open_courseware_url": "https://open.umn.edu/opentextbooks"
        }
    },
    {
        "id": "culinary_chef",
        "psoc_code": "PSOC-5120: Commercial Cooks & Caterers",
        "tesda_tr_code": "TESDA TR-CKR211 (Cookery NC II)",
        "title": "Commercial Cook & Kitchen Supervisor",
        "sop_track": "COOKERY",
        "category": "Culinary & Food Services",
        "sop_credential": "EARIST Certificate of Training: Commercial Cookery",
        "aligned_jobs": [
            "Line Cook / Commis Chef",
            "Restaurant Kitchen Supervisor",
            "Catering Kitchen Lead",
            "Culinary Entrepreneur",
            "Hotel Hot Kitchen Chef",
            "Commissary Prep Specialist"
        ],
        "core_competencies": [
            "Commercial Food Preparation & Mis En Place",
            "Hot & Cold Kitchen Line Station Operations",
            "HACCP Food Safety & Kitchen Sanitation Standards",
            "Food Portion Control & Recipe Cost Calculation",
            "Meat, Poultry & Seafood Fabrication Techniques",
            "Plating Aesthetics & Kitchen Expediting"
        ],
        "keywords": "cookery line cook commis chef kitchen supervisor catering culinary entrepreneur hotel hot kitchen commissary prep",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Culinary Arts & Commercial Food Preparation",
            "earist_location": "Hospitality Management Demonstration Kitchen, Main Building",
            "open_courseware_title": "Culinary Arts & Food Hygiene Open Curriculum",
            "open_courseware_url": "https://open.umn.edu/opentextbooks"
        }
    },
    {
        "id": "baking_pastry",
        "psoc_code": "PSOC-7512: Bakers & Pastry Makers",
        "tesda_tr_code": "TESDA TR-BPP211 (Bread and Pastry Production NC II)",
        "title": "Artisan Baker & Pastry Production Lead",
        "sop_track": "BREAD AND PASTRY PRODUCTION",
        "category": "Culinary & Food Services",
        "sop_credential": "EARIST Certificate of Training: Bread & Pastry",
        "aligned_jobs": [
            "Commercial Baker",
            "Pastry Cook",
            "Bakeshop Operations Lead",
            "Home Bakery Entrepreneur",
            "Artisan Dough Specialist",
            "Hotel Morning Bake Crew"
        ],
        "core_competencies": [
            "Yeast Dough Fermentation & Artisan Bread Baking",
            "Pastry Crusts, Shortbread & Laminated Doughs",
            "Sponge, Chiffon & Custom Layer Cakes",
            "Frosting, Fondant & Confectionery Finishing",
            "Commercial Deck & Convection Oven Calibration",
            "Bakery Ingredient Scaling & Standard Batch Formulations"
        ],
        "keywords": "bread pastry commercial baker pastry cook bakeshop operations bakery artisan dough morning bake bread production",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Artisan Baking & Pastry Production Center",
            "earist_location": "Baking Technology Laboratory, Hospitality Wing",
            "open_courseware_title": "Artisan Baking Science & Pastry Production Guides",
            "open_courseware_url": "https://open.umn.edu/opentextbooks"
        }
    },
    {
        "id": "advance_baking",
        "psoc_code": "PSOC-7512: Specialty Confectioners & Pastry Chefs",
        "tesda_tr_code": "TESDA TR-BPP211 (Bread & Pastry Production NC II Advanced)",
        "title": "Specialty Cake Designer & Pastry Sous Chef",
        "sop_track": "ADVANCE BAKING",
        "category": "Culinary & Food Services",
        "sop_credential": "EARIST Certificate of Training: Advance Baking & Confectionery",
        "aligned_jobs": [
            "Custom Cake Designer",
            "Pastry Sous Chef",
            "Specialty Dessert Caterer",
            "Boutique Pastry Chef",
            "Confectionery & Chocolate Artisan",
            "Hotel Garde Manger & Dessert Lead"
        ],
        "core_competencies": [
            "Artisan Sourdough & Specialty Yeast Fermentation",
            "Advanced French Pastries & Laminated Viennoiserie",
            "Chocolate Tempering, Ganache & Confectionery Sculpting",
            "Wedding Cake Tiering, Gum Paste & Royal Icing",
            "Bakery Cost Accounting, Yield Optimization & Production Management",
            "HACCP Food Safety & Kitchen Sanitation Standards"
        ],
        "keywords": "advance baking custom cake designer pastry sous chef dessert caterer boutique pastry chocolate artisan garde manger fondant ganache",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Confectionery Arts & Tiered Cake Studio",
            "earist_location": "Specialty Baking Technology Lab, Hospitality Wing",
            "open_courseware_title": "Patisserie Technique & Confectionery Chemistry Guides",
            "open_courseware_url": "https://open.umn.edu/opentextbooks"
        }
    },
    {
        "id": "fb_hospitality",
        "psoc_code": "PSOC-5131: Food & Beverage Attendants",
        "tesda_tr_code": "TESDA TR-FBS211 (Food & Beverage Services NC II)",
        "title": "Food & Beverage Service Captain",
        "sop_track": "FOOD AND BEVERAGE SERVICES",
        "category": "Hospitality & Tourism",
        "sop_credential": "EARIST Certificate of Training: F&B Services",
        "aligned_jobs": [
            "Dining Room Captain",
            "Hotel Banquet Server",
            "F&B Operations Associate",
            "Catering Operations Crew",
            "Restaurant Host / Sommelier Aide",
            "Cruise Ship Dining Steward"
        ],
        "core_competencies": [
            "Formal Dining Table Setup & Gueridon Service",
            "Guest Reservation & Seating Etiquette",
            "Order Taking & POS System Operation",
            "Beverage Pairing & Wine Presentation",
            "Customer Dispute Resolution & Service Recovery",
            "Banquet & Buffet Layout Coordination"
        ],
        "keywords": "food beverage services dining room captain banquet server f&b operations catering host sommelier cruise dining steward",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Food & Beverage Banquet Management",
            "earist_location": "Hotel & Restaurant Management Training Hall",
            "open_courseware_title": "Dining Room Service & Hospitality Management Guidelines",
            "open_courseware_url": "https://open.umn.edu/opentextbooks"
        }
    },
    {
        "id": "mixologist_bar",
        "psoc_code": "PSOC-5132: Bartenders & Mixologists",
        "tesda_tr_code": "TESDA TR-BAR211 (Bartending NC II)",
        "title": "Mixologist & Bar Operations Lead",
        "sop_track": "BARTENDING",
        "category": "Hospitality & Tourism",
        "sop_credential": "EARIST Certificate of Training: Bartending",
        "aligned_jobs": [
            "Professional Bartender / Mixologist",
            "Beverage Bar Captain",
            "Cruise Ship Bar Crew",
            "Mobile Bar Entrepreneur",
            "Specialty Coffee & Mocktail Barista",
            "Hotel Lounge Beverage Supervisor"
        ],
        "core_competencies": [
            "Classic & Contemporary Cocktail Mixing",
            "Bar Station Setup, Inventory & Glassware Sanitization",
            "Liquor Classification & Flavor Profiling",
            "Flair Bartending & Visual Presentation",
            "Alcohol Service Compliance & Guest Safety",
            "Coffee Brewing & Specialty Barista Skills"
        ],
        "keywords": "bartending bartender mixologist beverage bar captain cruise bar mobile bar coffee mocktail barista hotel lounge",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Beverage Mixing & Professional Bartending Workshop",
            "earist_location": "Bar Technology Simulation Laboratory, CAS Ground Floor",
            "open_courseware_title": "Beverage Formulation & Professional Bar Service Manual",
            "open_courseware_url": "https://open.umn.edu/opentextbooks"
        }
    },
    {
        "id": "food_processing",
        "psoc_code": "PSOC-7515: Food & Beverage Tasters & Processors",
        "tesda_tr_code": "TESDA TR-FPR211 (Food Processing NC II)",
        "title": "Food Processing & Quality Assurance Technician",
        "sop_track": "FOOD PROCESSING",
        "category": "Culinary & Food Services",
        "sop_credential": "EARIST Certificate of Training: Food Processing & Preservation",
        "aligned_jobs": [
            "Food Processing Technician",
            "Meat Plant Quality Inspector",
            "Preserved Goods Producer",
            "Food Business Proprietor",
            "Canning & Thermal QA Aide",
            "Cold-Chain Packaging Coordinator"
        ],
        "core_competencies": [
            "Food Curing, Salting & Smoking Techniques",
            "Thermal Food Processing, Canning & Jar Sterilization",
            "Sugar Concentration & Fruit Jelly/Jam Formulation",
            "Food Dehydration, Vacuum Sealing & Packaging",
            "HACCP Food Safety & Laboratory Quality Control"
        ],
        "keywords": "food processing meat plant quality inspector preserved goods proprietor canning thermal qa cold chain packaging curing smoking",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Thermal Preservation & HACCP Quality Control Lab",
            "earist_location": "Food Technology & Preservation Lab, Hospitality Wing",
            "open_courseware_title": "Philippine FDA & HACCP Food Manufacturing Guidelines",
            "open_courseware_url": "https://open.umn.edu/opentextbooks"
        }
    },
    {
        "id": "hotel_housekeeping",
        "psoc_code": "PSOC-5152: Housekeeping & Hospitality Supervisors",
        "tesda_tr_code": "TESDA TR-HSK211 (Housekeeping NC II)",
        "title": "Hotel Housekeeping & Linen Operations Lead",
        "sop_track": "HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION",
        "category": "Hospitality & Tourism",
        "sop_credential": "EARIST Certificate of Training: Hotel Housekeeping Operations",
        "aligned_jobs": [
            "Hotel Room Attendant",
            "Cruise Ship Housekeeping Crew",
            "Public Area Cleaner",
            "Executive Housekeeper Trainee",
            "Hotel Laundry & Linen Supervisor",
            "Hospitality Stewarding Specialist"
        ],
        "core_competencies": [
            "Guest Room Bed Making & Linen Sanitization",
            "Bathroom Deep Cleaning & Chemical Disinfection",
            "Floor Stripping, Buffing & Surface Care",
            "Laundry Washing, Ironing & Pressing Standards",
            "Guest Relations & Hotel Hospitality Protocol"
        ],
        "keywords": "household services housekeeping hotel room attendant cruise housekeeping public area cleaner executive housekeeper laundry linen stewarding",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Hotel Accommodation & Floor Operations Suite",
            "earist_location": "Hotel Suite Simulation Room, Hospitality Wing",
            "open_courseware_title": "Hospitality Housekeeping & Sanitation Standards",
            "open_courseware_url": "https://open.umn.edu/opentextbooks"
        }
    },
    {
        "id": "bookkeeping_acc",
        "psoc_code": "PSOC-3313: Accounting Associate Professionals",
        "tesda_tr_code": "TESDA TR-BKP311 (Bookkeeping NC III)",
        "title": "Certified Bookkeeper & Accounting Associate",
        "sop_track": "BOOKKEEPING",
        "category": "Business, Finance & Events",
        "sop_credential": "EARIST Certificate of Training: Bookkeeping & Accounting",
        "aligned_jobs": [
            "Certified Bookkeeper",
            "Accounts Payable/Receivable Clerk",
            "Audit Assistant",
            "Freelance Accounting Aide",
            "Payroll & Tax Compliance Associate",
            "SME Financial Records Officer"
        ],
        "core_competencies": [
            "Journal Entry Recording & General Ledger Posting",
            "Trial Balance Preparation & Financial Adjusting Entries",
            "Bank Reconciliation Statement Preparation",
            "Payroll Computation & Withholding Tax Deductions",
            "Financial Statement Compilation (Balance Sheet, Income Statement)"
        ],
        "keywords": "bookkeeping certified bookkeeper accounts payable receivable audit assistant freelance accounting payroll tax compliance sme financial records",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Financial Ledger & Tax Reconciliation Studio",
            "earist_location": "Business & Accounting Simulation Suite, Main Campus",
            "open_courseware_title": "Principles of Financial Accounting & Bookkeeping Open Text",
            "open_courseware_url": "https://open.umn.edu/opentextbooks"
        }
    },
    {
        "id": "events_mgmt",
        "psoc_code": "PSOC-3332: Conference & Event Planners",
        "tesda_tr_code": "TESDA TR-EVM311 (Events Management Services NC III)",
        "title": "Events Coordinator & Production Logistics Lead",
        "sop_track": "EVENTS MANAGEMENT",
        "category": "Business, Finance & Events",
        "sop_credential": "EARIST Certificate of Training: Events Management Services",
        "aligned_jobs": [
            "Event Coordinator",
            "Wedding Planner Associate",
            "Corporate Function Organizer",
            "Exhibition Officer",
            "Stage & Production Logistics Lead",
            "Conventions & Banquets Officer"
        ],
        "core_competencies": [
            "Event Concept Inception, Budgeting & Timeline Scheduling",
            "Venue Layout Design, Floor Planning & Audio-Visual Setup",
            "Vendor Contracting, Catering & Supplier Negotiation",
            "Guest Registration, RSVP Management & Protocol Coordination",
            "Post-Event Evaluation & Client Feedback Analysis"
        ],
        "keywords": "events management event coordinator wedding planner corporate function exhibition stage production logistics conventions banquets",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Conference, Banquet & Stage Production Workshop",
            "earist_location": "Events Planning Conference Suite, Main Building",
            "open_courseware_title": "Event Operations, Production & Venue Management Guide",
            "open_courseware_url": "https://open.umn.edu/opentextbooks"
        }
    },
    {
        "id": "garment_design",
        "psoc_code": "PSOC-7531: Tailors & Dressmakers",
        "tesda_tr_code": "TESDA TR-DRS211 (Dressmaking NC II)",
        "title": "Garment Pattern Maker & Apparel Designer",
        "sop_track": "GARMENTS AND FASHION DESIGN",
        "category": "Creative & Design Trades",
        "sop_credential": "EARIST Certificate of Training: Garments Design",
        "aligned_jobs": [
            "Professional Dressmaker / Tailor",
            "Garment Factory Sample Maker",
            "Fashion Atelier Assistant",
            "Clothing Brand Entrepreneur",
            "Pattern Grading Technician",
            "Boutique Alterations Specialist"
        ],
        "core_competencies": [
            "Body Measurement Taking & Sloper Drafting",
            "Flat Pattern Grading & Fabric Layout Efficiency",
            "High-Speed Industrial Sewing Machine Operation",
            "Fabric Classification, Draping & Grainline Cutting",
            "Garment Finishing, Hemming & Zipper Assembly",
            "Fashion Sketching & Technical Specification Sheets"
        ],
        "keywords": "garments fashion design dressmaker tailor garment factory sample maker fashion atelier clothing brand pattern grading alterations",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Garments Technology & High-Speed Sewing Workshop",
            "earist_location": "Garments & Textile Center, CIT 3rd Floor",
            "open_courseware_title": "Industrial Apparel Pattern Making & Construction Guides",
            "open_courseware_url": "https://open.umn.edu/opentextbooks"
        }
    },
    {
        "id": "wellness_reflexology",
        "psoc_code": "PSOC-3255: Wellness & Therapeutic Massage Practitioners",
        "tesda_tr_code": "TESDA TR-HWM211 (Massage Therapy / Hilot Wellness NC II)",
        "title": "Licensed Massage & Reflexology Practitioner",
        "sop_track": "REFLEXOLOGY",
        "category": "Healthcare & Wellness Services",
        "sop_credential": "EARIST Certificate of Training: Reflexology & Hilot Wellness",
        "aligned_jobs": [
            "Licensed Massage Therapist",
            "Spa Wellness Practitioner",
            "Resort Therapist (Local/Overseas)",
            "Independent Wellness Specialist",
            "Holistic Hilot Practitioner",
            "Clinic Rehab Wellness Aide"
        ],
        "core_competencies": [
            "Foot & Hand Anatomy Pressure Point Identification",
            "Swedish, Shiatsu & Reflex Zone Massage Techniques",
            "Client Consultation, Health Screening & Contraindication Assessment",
            "Essential Oil Blending & Aromatherapy Applications",
            "Hygiene, Ergonomics & Therapeutic Sanitation"
        ],
        "keywords": "reflexology massage therapist spa wellness resort therapist hilot holistic clinic rehab acupressure ventosa cupping",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Therapeutic Massage & Holistic Hilot Clinic",
            "earist_location": "Holistic Wellness & Therapy Studio, Main Campus",
            "open_courseware_title": "DOH Massage Therapy & Clinical Anatomy Guidelines",
            "open_courseware_url": "https://open.umn.edu/opentextbooks"
        }
    },
    {
        "id": "emergency_ems",
        "psoc_code": "PSOC-3258: Ambulance & Emergency Medical Technicians",
        "tesda_tr_code": "TESDA TR-EMS211 (Emergency Medical Services NC II)",
        "title": "Emergency Medical Technician & DRRMO Responder",
        "sop_track": "EMERGENCY SERVICES",
        "category": "Healthcare & Wellness Services",
        "sop_credential": "EARIST Certificate of Training: Emergency Medical Services",
        "aligned_jobs": [
            "Emergency Medical Technician (EMT)",
            "Disaster Response Officer (LGU)",
            "Industrial First Aider",
            "Ambulance Crew Member",
            "Workplace Safety & BLS Marshal",
            "Barangay DRRMO First Responder"
        ],
        "core_competencies": [
            "Basic Life Support (BLS) & Cardiopulmonary Resuscitation (CPR)",
            "First Aid Treatment for Trauma, Burns, Fractures & Shock",
            "Patient Spine Immobilization & Emergency Extrication",
            "Disaster Triage, Incident Command & Evacuation Protocol",
            "Emergency Vehicle Operation & Medical Equipment Prep"
        ],
        "keywords": "emergency services emt emergency medical technician disaster response lgu industrial first aider ambulance bls safety marshal drrmo cpr",
        "upskilling_pathways": {
            "earist_offering": "EARIST CSOP - Trauma Rescue, BLS & Ambulance Simulation",
            "earist_location": "First Response & Rescue Simulation Center, Main Campus",
            "open_courseware_title": "NHTSA EMT Curriculum & Philippine DRRMO First Response Standards",
            "open_courseware_url": "https://open.umn.edu/opentextbooks"
        }
    }
]

# Lazy pre-computed embeddings for instant inference
_ROLE_EMBEDDINGS = None
_COMPETENCY_EMBEDDINGS = None

def get_role_embeddings():
    global _ROLE_EMBEDDINGS
    if _ROLE_EMBEDDINGS is None:
        role_texts = [
            f"{b['title']} {b['sop_track']} {' '.join(b.get('aligned_jobs', []))} {b['keywords']}"
            for b in VOCATIONAL_CAREER_BENCHMARKS
        ]
        _ROLE_EMBEDDINGS = embed_model.encode(role_texts, convert_to_tensor=True)
    return _ROLE_EMBEDDINGS

def get_career_competency_embeddings():
    global _COMPETENCY_EMBEDDINGS
    if _COMPETENCY_EMBEDDINGS is None:
        skills = [skill for benchmark in VOCATIONAL_CAREER_BENCHMARKS for skill in benchmark['core_competencies']]
        _COMPETENCY_EMBEDDINGS = embed_model.encode(skills, convert_to_tensor=True)
    return _COMPETENCY_EMBEDDINGS

class CareerMatchRequest(BaseModel):
    alumni_skills: str
    target_career_id: Optional[str] = None
    target_career_title: Optional[str] = None
    programs_taken: List[str] = []
    curriculum_competencies: List[str] = []
    matching_certification_courses: List[str] = []

@app.get("/analytics/career-benchmarks")
def get_career_benchmarks():
    return {
        "benchmarks": [
            {
                "id": b["id"],
                "title": b["title"],
                "category": b["category"],
                "sop_track": b["sop_track"],
                "sop_credential": b["sop_credential"],
                "psoc_code": b.get("psoc_code", ""),
                "tesda_tr_code": b.get("tesda_tr_code", ""),
                "aligned_jobs": b.get("aligned_jobs", []),
                "competency_count": len(b["core_competencies"])
            }
            for b in VOCATIONAL_CAREER_BENCHMARKS
        ]
    }


VOCATIONAL_PROGRAM_CLUSTERS = {
    "it_dev": {
        "primary_track": "WEB PAGE DEVELOPMENT",
        "allied_tracks": ["COMPUTER PROGRAMMING"],
        "category": "Information & Communications Technology"
    },
    "software_dev": {
        "primary_track": "COMPUTER PROGRAMMING",
        "allied_tracks": ["WEB PAGE DEVELOPMENT", "BASIC COMPUTER", "ARDUINO PROGRAMMING"],
        "category": "Information & Communications Technology"
    },
    "it_support": {
        "primary_track": "COMPUTER SYSTEM SERVICING",
        "allied_tracks": ["BASIC COMPUTER", "BASIC ELECTRONICS", "ARDUINO PROGRAMMING"],
        "category": "Information & Communications Technology"
    },
    "office_ict": {
        "primary_track": "BASIC COMPUTER",
        "allied_tracks": ["BOOKKEEPING", "COMPUTER SYSTEM SERVICING", "EVENTS MANAGEMENT"],
        "category": "Information & Communications Technology"
    },
    "cad_drafting": {
        "primary_track": "COMPUTER AIDED DESIGN W/ APPLICATION",
        "allied_tracks": ["BASIC COMPUTER AIDED DESIGN W/ DRAFTING"],
        "category": "Engineering & Technology"
    },
    "basic_drafting": {
        "primary_track": "BASIC COMPUTER AIDED DESIGN W/ DRAFTING",
        "allied_tracks": ["COMPUTER AIDED DESIGN W/ APPLICATION"],
        "category": "Engineering & Technology"
    },
    "welding_smaw": {
        "primary_track": "SHIELDED METAL ARC WELDING",
        "allied_tracks": ["AUTOMOTIVE SERVICING"],
        "category": "Industrial & Automotive Trades"
    },
    "electrical_inst": {
        "primary_track": "ELECTRICAL INSTALLATION AND MAINTENANCE",
        "allied_tracks": ["MOTOR AND MOTOR CONTROL", "BASIC ELECTRONICS"],
        "category": "Electrical & Electronics"
    },
    "motor_control": {
        "primary_track": "MOTOR AND MOTOR CONTROL",
        "allied_tracks": ["ELECTRICAL INSTALLATION AND MAINTENANCE", "BASIC ELECTRONICS"],
        "category": "Electrical & Electronics"
    },
    "hvac_r": {
        "primary_track": "REFRIGERATION AND AIR - CONDITIONING SERVICES",
        "allied_tracks": ["BASIC ELECTRONICS", "ELECTRICAL INSTALLATION AND MAINTENANCE"],
        "category": "Industrial & Automotive Trades"
    },
    "electronics_tech": {
        "primary_track": "BASIC ELECTRONICS",
        "allied_tracks": ["ARDUINO PROGRAMMING", "COMPUTER SYSTEM SERVICING", "MOTOR AND MOTOR CONTROL"],
        "category": "Electrical & Electronics"
    },
    "automotive_mech": {
        "primary_track": "AUTOMOTIVE SERVICING",
        "allied_tracks": ["MOTORCYCLE AND SMALL ENGINE SERVICING"],
        "category": "Industrial & Automotive Trades"
    },
    "motorcycle_mech": {
        "primary_track": "MOTORCYCLE AND SMALL ENGINE SERVICING",
        "allied_tracks": ["AUTOMOTIVE SERVICING"],
        "category": "Industrial & Automotive Trades"
    },
    "culinary_chef": {
        "primary_track": "COOKERY",
        "allied_tracks": ["COMMERCIAL COOKING", "FOOD PROCESSING", "BREAD AND PASTRY PRODUCTION"],
        "category": "Culinary & Food Services"
    },
    "baking_pastry": {
        "primary_track": "BREAD AND PASTRY PRODUCTION",
        "allied_tracks": ["ADVANCE BAKING", "COOKERY"],
        "category": "Culinary & Food Services"
    },
    "advance_baking": {
        "primary_track": "ADVANCE BAKING",
        "allied_tracks": ["BREAD AND PASTRY PRODUCTION", "COOKERY"],
        "category": "Culinary & Food Services"
    },
    "fb_hospitality": {
        "primary_track": "FOOD AND BEVERAGE SERVICES",
        "allied_tracks": ["BARTENDING", "HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION", "EVENTS MANAGEMENT"],
        "category": "Hospitality & Tourism"
    },
    "mixologist_bar": {
        "primary_track": "BARTENDING",
        "allied_tracks": ["FOOD AND BEVERAGE SERVICES", "EVENTS MANAGEMENT"],
        "category": "Hospitality & Tourism"
    },
    "food_processing": {
        "primary_track": "FOOD PROCESSING",
        "allied_tracks": ["COOKERY", "BREAD AND PASTRY PRODUCTION"],
        "category": "Culinary & Food Services"
    },
    "hotel_housekeeping": {
        "primary_track": "HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION",
        "allied_tracks": ["FOOD AND BEVERAGE SERVICES", "EVENTS MANAGEMENT"],
        "category": "Hospitality & Tourism"
    },
    "bookkeeping_acc": {
        "primary_track": "BOOKKEEPING",
        "allied_tracks": ["BASIC COMPUTER", "EVENTS MANAGEMENT"],
        "category": "Business, Finance & Events"
    },
    "events_mgmt": {
        "primary_track": "EVENTS MANAGEMENT",
        "allied_tracks": ["FOOD AND BEVERAGE SERVICES", "BOOKKEEPING", "BARTENDING"],
        "category": "Business, Finance & Events"
    },
    "garment_design": {
        "primary_track": "GARMENTS AND FASHION DESIGN",
        "allied_tracks": [],
        "category": "Creative & Design Trades"
    },
    "wellness_reflexology": {
        "primary_track": "REFLEXOLOGY",
        "allied_tracks": ["EMERGENCY SERVICES"],
        "category": "Healthcare & Wellness Services"
    },
    "emergency_ems": {
        "primary_track": "EMERGENCY SERVICES",
        "allied_tracks": ["REFLEXOLOGY"],
        "category": "Healthcare & Wellness Services"
    }
}


SOP_CURRICULUM_COMPETENCY_REGISTRY = {
    'COMPUTER PROGRAMMING': [
        'HTML5 / CSS3 Responsive Layouts',
        'JavaScript & Frontend Component Architecture',
        'Database Design & SQL/NoSQL Queries',
        'RESTful API Development & Web Service Integration',
        'Git Version Control & Deployment Automation',
        'Software Logic & Object-Oriented Programming (OOP)',
        'Algorithm Design, Testing & Code Debugging'
    ],
    'WEB PAGE DEVELOPMENT': [
        'HTML5 / CSS3 Responsive Layouts',
        'JavaScript & Frontend Component Architecture',
        'Database Design & SQL/NoSQL Queries',
        'RESTful API Development & Web Service Integration',
        'Git Version Control & Deployment Automation',
        'Web Application Security & OWASP Sanitization'
    ],
    'COMPUTER SYSTEM SERVICING': [
        'Hardware Assembly & Component Diagnostic Testing',
        'Operating System Installation & Driver Provisioning',
        'LAN Cable Termination & Network Patching',
        'Router & Switch Configuration Protocols',
        'Preventive Computer Maintenance & Malware Remediation',
        'Server Setup & Domain Directory Administration'
    ],
    'BASIC COMPUTER': [
        'Computer Hardware Operations & Peripheral Setup',
        'Operating System Navigation & File Management',
        'Office Productivity Software (Word, Excel, PowerPoint)',
        'Internet Navigation, Email & Cybersecurity Awareness',
        'Basic Preventive Maintenance & Troubleshooting'
    ],
    'BASIC ELECTRONICS': [
        'Electronic Component Identification & Color Coding',
        'Soldering & Desoldering Techniques',
        'Multimeter Voltage, Current & Resistance Testing',
        'Circuit Schematic Reading & Breadboard Prototyping',
        'DC Power Supply & Basic PCB Assembly'
    ],
    'ARDUINO PROGRAMMING': [
        'C++ Microcontroller Programming & Syntax',
        'Sensor Interfacing (Ultrasonic, Temperature, PIR)',
        'Actuator & Motor Control Circuit Design',
        'Embedded Hardware Prototyping & Soldering',
        'Serial Communication & Signal Debugging'
    ],
    'COMPUTER AIDED DESIGN W/ APPLICATION': [
        '2D Orthographic & Sectional Drawing Drafting',
        '3D Isometric Solid Modeling & Rendering',
        'Layer Management, Dimensioning & Annotation Standards',
        'Architectural Floor Plans & Elevation Generation',
        'Mechanical Component Tolerancing & Assembly Layouts',
        'Plotter Scaling & Technical File Export (DWG, PDF)'
    ],
    'BASIC COMPUTER AIDED DESIGN W/ DRAFTING': [
        'Basic Technical Drawing & Geometry Construction',
        '2D Computer-Aided Drafting Tools & Commands',
        'Orthographic Projection & Sectional Views',
        'Dimensioning Styles & Blueprint Layout Preparation'
    ],
    'COOKERY': [
        'Commercial Food Preparation & Mis En Place',
        'Hot & Cold Kitchen Line Station Operations',
        'HACCP Food Safety & Kitchen Sanitation Standards',
        'Food Portion Control & Recipe Cost Calculation',
        'Meat, Poultry & Seafood Fabrication Techniques',
        'Plating Aesthetics & Kitchen Expediting'
    ],
    'BREAD AND PASTRY PRODUCTION': [
        'Yeast Dough Fermentation & Artisan Bread Baking',
        'Pastry Crusts, Shortbread & Laminated Doughs',
        'Sponge, Chiffon & Custom Layer Cakes',
        'Frosting, Fondant & Confectionery Finishing',
        'Commercial Deck & Convection Oven Calibration',
        'Bakery Ingredient Scaling & Standard Batch Formulations',
        'HACCP Food Safety & Kitchen Sanitation Standards'
    ],
    'ADVANCE BAKING': [
        'Artisan Sourdough & Specialty Yeast Fermentation',
        'Advanced French Pastries & Laminated Viennoiserie',
        'Chocolate Tempering, Ganache & Confectionery Sculpting',
        'Wedding Cake Tiering, Gum Paste & Royal Icing',
        'Bakery Cost Accounting, Yield Optimization & Production Management',
        'HACCP Food Safety & Kitchen Sanitation Standards'
    ],
    'FOOD PROCESSING': [
        'Food Curing, Salting & Smoking Techniques',
        'Thermal Food Processing, Canning & Jar Sterilization',
        'Sugar Concentration & Fruit Jelly/Jam Formulation',
        'Food Dehydration, Vacuum Sealing & Packaging',
        'HACCP Food Safety & Laboratory Quality Control'
    ],
    'FOOD AND BEVERAGE SERVICES': [
        'Formal Dining Table Setup & Gueridon Service',
        'Guest Reservation & Seating Etiquette',
        'Order Taking & POS System Operation',
        'Beverage Pairing & Wine Presentation',
        'Customer Dispute Resolution & Service Recovery',
        'Banquet & Buffet Layout Coordination'
    ],
    'BARTENDING': [
        'Classic & Contemporary Cocktail Mixing',
        'Bar Station Setup, Inventory & Glassware Sanitization',
        'Liquor Classification & Flavor Profiling',
        'Flair Bartending & Visual Presentation',
        'Alcohol Service Compliance & Guest Safety',
        'Coffee Brewing & Specialty Barista Skills'
    ],
    'AUTOMOTIVE SERVICING': [
        'Engine Overhaul & Cylinder Compression Testing',
        'Brake System Service, Bleeding & Rotor Lathing',
        'OBD-II Computer Diagnostic Scanner Interpretation',
        'Automotive Electrical Circuit Troubleshooting',
        'Suspension Geometry & Wheel Alignment',
        'Transmission Servicing & Fluid Dynamics'
    ],
    'MOTORCYCLE AND SMALL ENGINE SERVICING': [
        'Four-Stroke & Two-Stroke Engine Tuning & Disassembly',
        'Carburetor Tuning & Electronic Fuel Injection (EFI) Diagnostics',
        'Motorcycle Electrical Systems & Magneto Stator Testing',
        'Clutch, Gearbox & Drive Chain Maintenance',
        'Hydraulic Disc Brake Bleeding & Caliper Overhaul'
    ],
    'SHIELDED METAL ARC WELDING': [
        '1G to 4G Groove & Fillet Weld Execution',
        'Oxy-Acetylene Cutting & Joint Beveling',
        'Weld Quality Inspection & Defect Evaluation',
        'Engineering Blueprint & Welding Symbol Reading',
        'PPE & Industrial Shopfloor Safety Compliance',
        'Electrode Selection (E6011, E7018) & Amperage Setting'
    ],
    'ELECTRICAL INSTALLATION AND MAINTENANCE': [
        'Residential & Commercial Conduit Bending',
        'Breaker Panel Board Sizing & Installation',
        'Single-Phase & Three-Phase Motor Control Circuits',
        'Multimeter Circuit Testing & Ground Fault Tracing',
        'Philippine Electrical Code (PEC) Adherence',
        'Lighting Controls & Auxiliary System Integration'
    ],
    'MOTOR AND MOTOR CONTROL': [
        'AC/DC Electric Motor Assembly & Rewinding Inspection',
        'Magnetic Contactor, Overload Relay & Pushbutton Wiring',
        'Forward-Reverse & Wye-Delta Motor Starter Installation',
        'Variable Frequency Drive (VFD) Parameter Configuration',
        'Industrial Ladder Diagram & Control Circuit Troubleshooting',
        'Multimeter Circuit Testing & Ground Fault Tracing'
    ],
    'REFRIGERATION AND AIR - CONDITIONING SERVICES': [
        'Split-Type & Inverter AC Unit Installation',
        'System Evacuation, Leak Detection & Pressure Testing',
        'Refrigerant Recovery, Charging (R32, R410A) & Vacuuming',
        'Compressor Electrical Testing & Capacitor Replacement',
        'Copper Tubing Flaring, Swaging & Silver Brazing',
        'Preventive Chemical Cleaning & Airflow Optimization'
    ],
    'GARMENTS AND FASHION DESIGN': [
        'Body Measurement Taking & Sloper Drafting',
        'Flat Pattern Grading & Fabric Layout Efficiency',
        'High-Speed Industrial Sewing Machine Operation',
        'Fabric Classification, Draping & Grainline Cutting',
        'Garment Finishing, Hemming & Zipper Assembly',
        'Fashion Sketching & Technical Specification Sheets'
    ],
    'BOOKKEEPING': [
        'Journal Entry Recording & General Ledger Posting',
        'Trial Balance Preparation & Financial Adjusting Entries',
        'Bank Reconciliation Statement Preparation',
        'Payroll Computation & Withholding Tax Deductions',
        'Financial Statement Compilation (Balance Sheet, Income Statement)'
    ],
    'HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION': [
        'Guest Room Bed Making & Linen Sanitization',
        'Bathroom Deep Cleaning & Chemical Disinfection',
        'Floor Stripping, Buffing & Surface Care',
        'Laundry Washing, Ironing & Pressing Standards',
        'Guest Relations & Hotel Hospitality Protocol'
    ],
    'REFLEXOLOGY': [
        'Foot & Hand Anatomy Pressure Point Identification',
        'Swedish, Shiatsu & Reflex Zone Massage Techniques',
        'Client Consultation, Health Screening & Contraindication Assessment',
        'Essential Oil Blending & Aromatherapy Applications',
        'Hygiene, Ergonomics & Therapeutic Sanitation'
    ],
    'EMERGENCY SERVICES': [
        'Basic Life Support (BLS) & Cardiopulmonary Resuscitation (CPR)',
        'First Aid Treatment for Trauma, Burns, Fractures & Shock',
        'Patient Spine Immobilization & Emergency Extrication',
        'Disaster Triage, Incident Command & Evacuation Protocol',
        'Emergency Vehicle Operation & Medical Equipment Prep'
    ],
    'EVENTS MANAGEMENT': [
        'Event Concept Inception, Budgeting & Timeline Scheduling',
        'Venue Layout Design, Floor Planning & Audio-Visual Setup',
        'Vendor Contracting, Catering & Supplier Negotiation',
        'Guest Registration, RSVP Management & Protocol Coordination',
        'Post-Event Evaluation & Client Feedback Analysis'
    ]
}


@app.post("/analytics/career-match")
def analyze_career_match(req: CareerMatchRequest):
    courses = {normalize_name(name) for name in req.programs_taken if has_name(name)}
    reported = {normalize_name(skill) for skill in req.alumni_skills.split(",") if has_name(skill)}
    if not courses and not reported:
        return {"status": "insufficient_profile"}

    curriculum = {normalize_name(skill) for skill in req.curriculum_competencies if has_name(skill)}
    for name in courses:
        curriculum.update(normalize_name(skill) for skill in SOP_CURRICULUM_COMPETENCY_REGISTRY.get(name, []))
    credential_courses = {normalize_name(name) for name in req.matching_certification_courses if has_name(name)}

    benchmarks = VOCATIONAL_CAREER_BENCHMARKS
    if req.target_career_id and not any(benchmark["id"] == req.target_career_id for benchmark in benchmarks):
        raise HTTPException(status_code=422, detail="Career benchmark not found.")

    role_embeddings = get_role_embeddings()
    profile_text = " ".join(sorted(courses) + sorted(curriculum) + sorted(reported))
    profile_embedding = embed_model.encode(profile_text, convert_to_tensor=True)
    role_similarities = util.cos_sim(profile_embedding, role_embeddings)[0].cpu().numpy()
    similarities = util.cos_sim(profile_embedding, get_career_competency_embeddings())[0].cpu().numpy()

    candidates = []
    offset = 0
    for benchmark, raw_match in zip(benchmarks, role_similarities):
        skills = benchmark["core_competencies"]
        primary, allied = course_relationship(benchmark, VOCATIONAL_PROGRAM_CLUSTERS.get(benchmark["id"], {}), courses)
        direct = bool(primary)
        credential = bool(primary & credential_courses)
        strong, foundational, gaps = [], [], []
        for skill, similarity in zip(skills, similarities[offset:offset + len(skills)]):
            source, label, description = competency_evidence(skill, similarity, curriculum, reported)
            group, tier, color = (
                (gaps, "Industry Gap", "#475569") if source == "gap" else
                (foundational, "Foundational", "#b45309") if source == "foundational" else
                (strong, "Strong Match", "#15803d")
            )
            group.append({
                "competency": skill,
                "affinity_score": round(max(0.0, float(similarity)) * 100, 1),
                "tier": tier,
                "tier_badge": label,
                "badge_color": color,
                "status": description,
                "evidence_source": source
            })
        offset += len(skills)

        match_score, bonus = alignment_score(len(strong), len(foundational), len(skills), direct, allied, credential)
        recommendation = {
            "id": benchmark["id"], "title": benchmark["title"], "sop_track": benchmark["sop_track"],
            "category": benchmark["category"], "psoc_code": benchmark.get("psoc_code", ""),
            "match_score": match_score,
            "match_type": "Direct Curricular Match" if direct else "Allied Transferable" if allied else "Exploratory"
        }
        candidates.append({
            "benchmark": benchmark, "recommendation": recommendation, "score": match_score,
            "raw": float(raw_match), "direct": direct, "allied": allied, "strong": strong,
            "foundational": foundational, "gaps": gaps, "bonus": bonus, "credential": credential
        })

    ranked = sorted(candidates, key=lambda item: (
        0 if item["direct"] else 1 if item["allied"] else 2,
        -item["score"], -item["raw"], item["benchmark"]["id"]
    ))
    scoring_matches = [item for item in ranked if item["score"] > 0]
    featured = next(iter(scoring_matches), None)
    selected = featured
    if req.target_career_id:
        selected = next(item for item in candidates if item["benchmark"]["id"] == req.target_career_id)
    elif req.target_career_title and (title := req.target_career_title.strip().lower()):
        words = [word for word in title.replace("/", " ").split() if len(word) >= 3]
        query_embedding = embed_model.encode(title, convert_to_tensor=True)
        query_scores = util.cos_sim(query_embedding, role_embeddings)[0].cpu().numpy()

        def title_relevance(item, cosine):
            benchmark = item["benchmark"]
            jobs = " ".join(benchmark.get("aligned_jobs", [])).lower()
            track = f"{benchmark['title']} {benchmark['sop_track']}".lower()
            keywords = benchmark.get("keywords", "").lower()
            return float(cosine) * 2 + (10 if title in jobs or title in track else 0) + sum(
                3 if word in jobs or word in track else 1 if word in keywords else 0 for word in words
            )

        selected = max(zip(candidates, query_scores), key=lambda pair: title_relevance(*pair))[0]

    if selected is None:
        return {"status": "no_matching_careers", "user_programs": sorted(courses)}

    benchmark = selected["benchmark"]
    strong, foundational, gaps = selected["strong"], selected["foundational"], selected["gaps"]
    acquired = strong + foundational
    if not acquired:
        badge = "No matching competency evidence found"
        action = "Review the listed competencies or explore a role closer to your recorded training."
        color = "#64748b"
    elif gaps:
        badge = selected["recommendation"]["match_type"]
        action = f"Explore training or practice for {gaps[0]['competency']}."
        color = "#15803d" if selected["direct"] else "#b45309"
    else:
        badge = selected["recommendation"]["match_type"]
        action = "Review the source of each match and compare it with the role’s documented requirements."
        color = "#15803d" if selected["direct"] else "#b45309"

    return {
        "target_role": {
            **{key: benchmark.get(key, "") for key in ("id", "title", "category", "sop_track", "sop_credential", "psoc_code", "tesda_tr_code")},
            "aligned_jobs": benchmark.get("aligned_jobs", [])
        },
        "direct_competencies": strong,
        "foundational_competencies": foundational,
        "extension_gaps": gaps,
        "direct_count": len(strong),
        "foundational_count": len(foundational),
        "extension_count": len(gaps),
        "threshold_rationale": "Course mappings, reported skills, and text similarity are scored separately from employment outcomes.",
        "match_percentage": selected["score"],
        "raw_cosine_similarity": round(selected["raw"], 4),
        "embedding_model": "SentenceTransformer all-MiniLM-L6-v2",
        "formula_breakdown": {
            "curriculum_matches": sum(skill["evidence_source"] == "curriculum" for skill in strong),
            "self_reported_matches": sum(skill["evidence_source"] == "reported" for skill in strong),
            "semantic_matches": sum(skill["evidence_source"] == "semantic" for skill in strong),
            "foundational_matches": len(foundational),
            "tesda_bonus_points": selected["bonus"],
            "related_certification_recorded": selected["credential"],
            "scoring_rule": "full_direct" if selected["direct"] and len(strong) == len(benchmark["core_competencies"]) else "weighted_coverage"
        },
        "alignment_tier": f"{len(acquired)} of {len(benchmark['core_competencies'])} competencies have some matching evidence.",
        "tier_badge": badge,
        "badge_color": color,
        "acquired_competencies": acquired,
        "skill_gaps": gaps,
        "acquired_count": len(acquired),
        "total_competencies": len(benchmark["core_competencies"]),
        "action_plan": action,
        "upskilling_pathways": benchmark.get("upskilling_pathways", {}),
        "featured_pathway": {
            "role": featured["recommendation"],
            **pathway_guidance(featured["strong"] + featured["foundational"], featured["gaps"])
        } if featured else None,
        "alternative_pathways": [item["recommendation"] for item in scoring_matches if item is not selected][:3],
        "recommended_aligned_careers": [
            item["recommendation"] for item in scoring_matches if item["direct"] or item["allied"]
        ],
        "is_exact_match": selected["direct"],
        "is_allied_match": selected["allied"],
        "user_programs": sorted(courses)
    }
