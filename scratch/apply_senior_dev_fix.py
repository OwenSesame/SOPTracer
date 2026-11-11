with open('analytics/main.py', 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Ensure VOCATIONAL_PROGRAM_CLUSTERS has primary_track: WEB PAGE DEVELOPMENT and allied_tracks: COMPUTER PROGRAMMING
old_clusters = '''    "it_dev": {
        "primary_track": "WEB PAGE DEVELOPMENT",
        "primary_tracks": ["WEB PAGE DEVELOPMENT", "COMPUTER PROGRAMMING"],
        "allied_tracks": [],
        "category": "Information & Communications Technology"
    },'''

new_clusters = '''    "it_dev": {
        "primary_track": "WEB PAGE DEVELOPMENT",
        "allied_tracks": ["COMPUTER PROGRAMMING"],
        "category": "Information & Communications Technology"
    },'''

if old_clusters in content:
    content = content.replace(old_clusters, new_clusters, 1)

# 2. Replace the scoring block
scoring_target = '''        # Scientific, uninflated calibration formula
        if len(acquired_competencies) == 0:'''

assert scoring_target in content, "scoring_target not found"

parts = content.split(scoring_target)
prefix = parts[0]
suffix = parts[1]

# Find where recommended_aligned_careers starts
rec_target = '# Compute Recommended Aligned Careers (careers matching user\'s actual completed programs!)'
assert rec_target in suffix, "rec_target not found"

rec_parts = suffix.split(rec_target)
scoring_body = rec_parts[0]
remaining_code = rec_target + rec_parts[1]

new_scoring_code = '''        # Multi-Criteria Differential Calibration Formula
        is_exact_primary = any(primary_track in p or p in primary_track for p in user_programs)
        is_allied_match = any(any(a in p or p in a for a in allied_tracks) for p in user_programs)

        if len(acquired_competencies) == 0:
            calibrated_score = 0.0
            tier_badge = "Different Field (0% Overlap)"
            badge_color = "#64748b"
            tier = f"Unrelated Discipline: Your completed training in {', '.join(user_programs) if user_programs else 'your program'} belongs to a different industry cluster than {selected_benchmark['title']}."
            action_plan = f"Cross-Career Pivot: To switch from {user_programs[0] if user_programs else 'your current field'} to {selected_benchmark['title']}, enroll in the EARIST CSOP '{selected_benchmark['sop_track']}' module (120 Hours) to acquire all 6 required trade skills."
        elif len(direct_competencies) == total_comp and is_exact_primary:
            if req.has_tesda:
                calibrated_score = 95.0
                tier_badge = "Certified Specialist (95%)"
                badge_color = "#15803d"
                tier = f"Full Curricular Alignment: Your EARIST coursework in {selected_benchmark['sop_track']} and TESDA National Certification fully qualify you for {selected_benchmark['title']}."
                action_plan = f"You hold both academic completion and TESDA National Certification for {selected_benchmark['title']}. You are industry-ready; feature these verified skills on your resume."
            else:
                calibrated_score = 88.0
                tier_badge = "Academic Training Complete (88%)"
                badge_color = "#15803d"
                tier = f"Direct Curricular Match: Your EARIST courses cover 100% of the primary practical duties for {selected_benchmark['title']}."
                action_plan = f"You have mastered all {total_comp} competencies. Taking the 1-day TESDA assessment will elevate your credentials to 95%."
        else:
            # Multi-Criteria Specialization & Competency Formulation
            comp_ratio = (len(direct_competencies) * 1.0 + len(foundational_competencies) * 0.5) / total_comp
            spec_factor = 1.00 if is_exact_primary else (0.92 if is_allied_match else 0.80)
            base_score = comp_ratio * spec_factor * 88.0
            tesda_bonus = 8.0 if req.has_tesda else 0.0
            calibrated_score = round(min(90.0, base_score + tesda_bonus), 1)

            if calibrated_score >= 70.0:
                tier_badge = f"Allied Competency Transfer ({calibrated_score}%)"
                badge_color = "#15803d" if calibrated_score >= 80.0 else "#b45309"
                tier = f"Transferable Technical Alignment: Your training in {', '.join(user_programs)} covers {len(direct_competencies)} of {total_comp} skills for {selected_benchmark['title']}. Bridge the remaining {len(extension_gaps)} unit(s) to achieve full specialization."
            elif calibrated_score >= 40.0:
                tier_badge = f"Foundational Vocational Overlap ({calibrated_score}%)"
                badge_color = "#b45309"
                tier = f"Transferable Baseline: You have strong foundational skills; practice the remaining {len(extension_gaps)} specialized techniques."
            else:
                tier_badge = f"Partial Trade Overlap ({calibrated_score}%)"
                badge_color = "#64748b"
                tier = f"Limited Curricular Overlap: Focus on acquiring the {len(extension_gaps)} missing competencies."

            if len(extension_gaps) > 0:
                action_plan = f"You cover {len(acquired_competencies)} of {total_comp} skills. Practice '{extension_gaps[0]['competency']}' via EARIST CSOP '{selected_benchmark['sop_track']}' to bridge this gap."
            else:
                action_plan = f"All core competencies covered. Taking the TESDA assessment will confirm your practical industry certification."

        '''

# 3. Also harmonize recommended_aligned_careers with the same logic
old_rec_block = '''        # Compute Recommended Aligned Careers (careers matching user's actual completed programs!)
        recommended_aligned_careers = []
        for b in VOCATIONAL_CAREER_BENCHMARKS:
            b_cluster = VOCATIONAL_PROGRAM_CLUSTERS.get(b["id"], {})
            b_prim_list = b_cluster.get("primary_tracks", [b_cluster.get("primary_track", b["sop_track"])])
            b_prim_upper = [t.upper() for t in b_prim_list]
            b_allied = [t.upper() for t in b_cluster.get("allied_tracks", [])]

            is_b_prim = any(any(pt in p or p in pt for pt in b_prim_upper) for p in user_programs)
            is_b_allied = any(any(a in p or p in a for a in b_allied) for p in user_programs)

            if is_b_prim:
                score = calibrated_score if b["id"] == selected_benchmark["id"] else (95.0 if req.has_tesda else 85.0)
                recommended_aligned_careers.append({
                    "id": b["id"],
                    "title": b["title"],
                    "sop_track": b["sop_track"],
                    "category": b["category"],
                    "match_score": score,
                    "match_type": "Direct Curricular Match"
                })
            elif is_b_allied:
                score = calibrated_score if b["id"] == selected_benchmark["id"] else (75.0 if req.has_tesda else 68.0)
                recommended_aligned_careers.append({
                    "id": b["id"],
                    "title": b["title"],
                    "sop_track": b["sop_track"],
                    "category": b["category"],
                    "match_score": score,
                    "match_type": "Allied Transferable"
                })'''

new_rec_block = '''        # Compute Recommended Aligned Careers (careers matching user's actual completed programs!)
        recommended_aligned_careers = []
        for b in VOCATIONAL_CAREER_BENCHMARKS:
            b_cluster = VOCATIONAL_PROGRAM_CLUSTERS.get(b["id"], {})
            b_primary = b_cluster.get("primary_track", b["sop_track"]).upper()
            b_allied = [t.upper() for t in b_cluster.get("allied_tracks", [])]

            is_b_prim = any(b_primary in p or p in b_primary for p in user_programs)
            is_b_allied = any(any(a in p or p in a for a in b_allied) for p in user_programs)

            if is_b_prim:
                score = calibrated_score if b["id"] == selected_benchmark["id"] else (95.0 if req.has_tesda else 88.0)
                recommended_aligned_careers.append({
                    "id": b["id"],
                    "title": b["title"],
                    "sop_track": b["sop_track"],
                    "category": b["category"],
                    "match_score": score,
                    "match_type": "Direct Curricular Match"
                })
            elif is_b_allied:
                score = calibrated_score if b["id"] == selected_benchmark["id"] else (75.5 if req.has_tesda else 67.5)
                recommended_aligned_careers.append({
                    "id": b["id"],
                    "title": b["title"],
                    "sop_track": b["sop_track"],
                    "category": b["category"],
                    "match_score": score,
                    "match_type": "Allied Transferable"
                })'''

if old_rec_block in remaining_code:
    remaining_code = remaining_code.replace(old_rec_block, new_rec_block, 1)

new_full_content = prefix + new_scoring_code + remaining_code

with open('analytics/main.py', 'w', encoding='utf-8') as f:
    f.write(new_full_content)

print("SUCCESS: analytics/main.py calibrated with Senior Dev defense-proof formula!")

