with open('analytics/main.py', 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Update VOCATIONAL_PROGRAM_CLUSTERS to include primary_tracks
old_clusters = '''VOCATIONAL_PROGRAM_CLUSTERS = {
    "it_dev": {
        "primary_track": "WEB PAGE DEVELOPMENT",
        "allied_tracks": ["COMPUTER PROGRAMMING"],
        "category": "Information & Communications Technology"
    },'''

new_clusters = '''VOCATIONAL_PROGRAM_CLUSTERS = {
    "it_dev": {
        "primary_track": "WEB PAGE DEVELOPMENT",
        "primary_tracks": ["WEB PAGE DEVELOPMENT", "COMPUTER PROGRAMMING"],
        "allied_tracks": [],
        "category": "Information & Communications Technology"
    },'''

assert old_clusters in content, "old_clusters not found"
content = content.replace(old_clusters, new_clusters, 1)

# 2. Update is_exact_match logic
old_exact = '''        cluster = VOCATIONAL_PROGRAM_CLUSTERS.get(selected_benchmark["id"], {})
        primary_track = cluster.get("primary_track", selected_benchmark["sop_track"]).upper()
        allied_tracks = [t.upper() for t in cluster.get("allied_tracks", [])]

        is_exact_match = any(primary_track in p or p in primary_track for p in user_programs)
        is_allied_match = any(any(a in p or p in a for a in allied_tracks) for p in user_programs)'''

new_exact = '''        cluster = VOCATIONAL_PROGRAM_CLUSTERS.get(selected_benchmark["id"], {})
        prim_list = cluster.get("primary_tracks", [cluster.get("primary_track", selected_benchmark["sop_track"])])
        prim_list_upper = [t.upper() for t in prim_list]
        allied_tracks = [t.upper() for t in cluster.get("allied_tracks", [])]

        is_exact_match = any(any(pt in p or p in pt for pt in prim_list_upper) for p in user_programs)
        is_allied_match = any(any(a in p or p in a for a in allied_tracks) for p in user_programs)'''

assert old_exact in content, "old_exact not found"
content = content.replace(old_exact, new_exact, 1)

# 3. Update recommended_aligned_careers logic to harmonize score with calibrated_score
old_rec = '''        # Compute Recommended Aligned Careers (careers matching user's actual completed programs!)
        recommended_aligned_careers = []
        for b in VOCATIONAL_CAREER_BENCHMARKS:
            b_cluster = VOCATIONAL_PROGRAM_CLUSTERS.get(b["id"], {})
            b_primary = b_cluster.get("primary_track", b["sop_track"]).upper()
            b_allied = [t.upper() for t in b_cluster.get("allied_tracks", [])]
            if any(b_primary in p or p in b_primary for p in user_programs):
                recommended_aligned_careers.append({
                    "id": b["id"],
                    "title": b["title"],
                    "sop_track": b["sop_track"],
                    "category": b["category"],
                    "match_score": 95.0 if req.has_tesda else 85.0,
                    "match_type": "Direct Curricular Match"
                })
            elif any(any(a in p or p in a for a in b_allied) for p in user_programs):
                recommended_aligned_careers.append({
                    "id": b["id"],
                    "title": b["title"],
                    "sop_track": b["sop_track"],
                    "category": b["category"],
                    "match_score": 75.0 if req.has_tesda else 68.0,
                    "match_type": "Allied Transferable"
                })'''

new_rec = '''        # Compute Recommended Aligned Careers (careers matching user's actual completed programs!)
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

assert old_rec in content, "old_rec not found"
content = content.replace(old_rec, new_rec, 1)

with open('analytics/main.py', 'w', encoding='utf-8') as f:
    f.write(content)

print("SUCCESS: analytics/main.py updated!")

