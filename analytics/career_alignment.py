PLACEHOLDER_NAMES = {"", "N/A", "NA", "NONE", "NULL", "UNKNOWN"}


def normalize_name(value):
    return " ".join(value.upper().split())


def has_name(value):
    return isinstance(value, str) and normalize_name(value) not in PLACEHOLDER_NAMES


def course_relationship(benchmark, cluster, courses):
    primary = {normalize_name(name) for name in cluster.get("primary_tracks", [cluster.get("primary_track", benchmark["sop_track"])])}
    allied = {normalize_name(name) for name in cluster.get("allied_tracks", [])}
    return courses & primary, bool(courses & allied)


def competency_evidence(competency, similarity, curriculum, reported):
    normalized = normalize_name(competency)
    if normalized in curriculum:
        return "curriculum", "Mapped curriculum", "Listed in the curriculum for a recorded course"
    if normalized in reported:
        return "reported", "Self-reported skill", "Reported by the alumnus"
    if similarity >= 0.58:
        return "semantic", "Strong text similarity", "Suggested by text similarity"
    if similarity >= 0.38:
        return "foundational", "Transferable similarity", "Possible transferable skill"
    return "gap", "Evidence gap", "No matching competency evidence found"


def pathway_guidance(matches, gaps):
    evidence_priority = ("curriculum", "reported", "semantic", "foundational")
    evidence = max(matches, key=lambda match: (
        -evidence_priority.index(match["evidence_source"]), match["affinity_score"]
    ))
    next_skill = max(gaps, key=lambda gap: gap["affinity_score"], default=evidence)
    return {
        "evidence": {
            "competency": evidence["competency"],
            "source": evidence["evidence_source"],
            "label": evidence["tier_badge"]
        },
        "next_step": {
            "kind": "build" if gaps else "practice",
            "competency": next_skill["competency"]
        }
    }


WORK_SAMPLE_IDEAS = {
    "software_dev": "Build a small inventory or task tracker app. Add screenshots and a short README to your GitHub portfolio explaining what the app does, how the database schema works, and how to run it.",
    "it_dev": "Build a responsive website for a fictional local enterprise and test that it renders cleanly on mobile, tablet, and desktop screens.",
    "office_ict": "Create an automated spreadsheet template using formulas (VLOOKUP, IF, PivotTables) to track and summarize fictional office purchase requisitions.",
    "it_support": "Draft a standard operating procedure (SOP) troubleshooting checklist for resolving common local area network (LAN) connectivity and IP configuration issues.",
    "cad_drafting": "Draft a complete 2D architectural floor plan with scaled dimensions and annotations, then render a sample 3D isometric view to include in your design portfolio.",
    "basic_drafting": "Draw a standard 3-view orthographic projection of a mechanical part with proper title block, dimension tolerances, and manual technical lettering.",
    "welding_smaw": "Document a completed fillet or groove test weld with clean close-up photos demonstrating uniform bead appearance, proper penetration, and slag removal.",
    "electrical_inst": "Sketch a residential single-line wiring schematic following Philippine Electrical Code (PEC) standards, detailing breaker sizing and conduit routing.",
    "motor_control": "Draw a schematic ladder diagram for an industrial magnetic motor starter circuit with start/stop pushbuttons and thermal overload protection.",
    "hvac_r": "Create a preventive maintenance service log sheet detailing manifold gauge pressure checks, leak detection steps, and filter cleaning for split-type AC units.",
    "electronics_tech": "Assemble and solder a regulated DC power supply circuit on a protoboard, recording multi-meter voltage verification at each test point.",
    "automotive_mech": "Complete a 25-point vehicle inspection checklist (fluid conditions, brake pad thickness, battery voltage test) and document recommendations in a mock repair order.",
    "motorcycle_mech": "Document a step-by-step carburetor cleaning and valve clearance adjustment procedure with before-and-after photo evidence.",
    "culinary_chef": "Prepare a 3-course commercial menu plan complete with standardized recipe costing cards, allergen notices, and HACCP food safety checkpoints.",
    "baking_pastry": "Bake a batch of standard yeast rolls or decorative pastries, documenting dough temperature, proofing duration, and baking yield results.",
    "advance_baking": "Create a tiered specialty cake or laminated puff pastry showcase, documenting crust structure, crumb texture, and decorative piping techniques.",
    "fb_hospitality": "Draft a restaurant service sequence manual outlining American and Russian table setup standards and handling customer dietary requests.",
    "mixologist_bar": "Design a 5-drink signature mocktail/cocktail recipe guide with glassware pairings, garnish specifications, and pour-cost calculations.",
    "food_processing": "Draft a standard thermal processing and packaging log for canned or cured food products detailing sterilization time and seal inspection.",
    "hotel_housekeeping": "Develop an executive guestroom inspection checklist covering bed-making standards, bathroom sanitization, and room turnover workflows.",
    "bookkeeping_acc": "Set up a complete general ledger, journal entries, and trial balance sheet for a sole proprietorship's monthly operating cycle in Excel.",
    "events_mgmt": "Create a comprehensive corporate event execution plan including run-of-show timeline, floor layout diagram, and contingency risk matrix.",
    "garment_design": "Construct a tailored garment from a master pattern, documenting seam allowances, dart placements, and final fitting adjustments on a dress form.",
    "wellness_reflexology": "Create a client intake chart and anatomical reflex zone diagram mapping pressure-point protocols for relaxation and stress relief.",
    "emergency_ems": "Outline a rapid triage and first-aid response protocol for workplace emergency scenarios following standard Red Cross / EMT guidelines."
}


def suggested_steps(benchmark, matches, gaps):
    if not matches:
        return []
    focus = pathway_guidance(matches, gaps)["next_step"]["competency"]
    sample = WORK_SAMPLE_IDEAS.get(benchmark["id"])
    practice = (
        f"Try a short exercise in {focus}."
        if gaps else f"Use {focus} in a realistic task and check your result."
    )
    sample = sample or f"Make a small work sample that shows how you used {focus}. Include the steps and your finished result."
    prep = (
        "Practice a two-minute walkthrough. Explain one decision you made and one thing you would improve."
        if not gaps else "Ask a classmate or instructor to review your work sample. Use their feedback to improve it before sharing it."
    )
    return [
        {"label": "Practice a skill", "text": practice},
        {"label": "Build a work sample", "text": sample},
        {"label": "Prepare to share it", "text": prep},
    ]


def alignment_score(strong_count, foundational_count, total, direct, allied, credential):
    if not total or not (strong_count or foundational_count):
        return 0.0, 0.0
    if direct and strong_count == total:
        return (95.0, 7.0) if credential else (88.0, 0.0)
    coverage = (strong_count + 0.5 * foundational_count) / total
    relation_factor = 1.0 if direct else 0.92 if allied else 0.80
    base = coverage * relation_factor * 88.0
    score = min(90.0, base + (8.0 if credential else 0.0))
    return round(score, 1), round(score - base, 1)
