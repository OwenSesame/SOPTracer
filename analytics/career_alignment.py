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
