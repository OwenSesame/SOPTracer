def calculate_match(user_programs, direct_count, foundational_count, total_comp, has_tesda, role_id):
    primary_track = "WEB PAGE DEVELOPMENT"
    allied_tracks = ["COMPUTER PROGRAMMING"]
    
    is_exact_primary = any(primary_track in p or p in primary_track for p in user_programs)
    is_allied_match = any(any(a in p or p in a for a in allied_tracks) for p in user_programs)
    
    if direct_count + foundational_count == 0:
        return 0.0, "Different Field (0% Overlap)"
    elif direct_count == total_comp and is_exact_primary:
        if has_tesda:
            return 95.0, "Certified Specialist (95%)"
        else:
            return 88.0, "Academic Training Complete (88%)"
    else:
        comp_ratio = (direct_count * 1.0 + foundational_count * 0.5) / total_comp
        spec_factor = 1.00 if is_exact_primary else (0.92 if is_allied_match else 0.80)
        base_score = comp_ratio * spec_factor * 88.0
        tesda_bonus = 8.0 if has_tesda else 0.0
        score = round(min(90.0, base_score + tesda_bonus), 1)
        return score, f"Allied Competency Transfer ({score}%)"

# Case 1: Owen (Programmer with TESDA, 5/6 skills)
score1, tier1 = calculate_match(['COMPUTER PROGRAMMING', 'COMPUTER SYSTEM SERVICING'], 5, 0, 6, True, 'it_dev')
print(f"Case 1 (Owen - Programmer + TESDA): {score1}% | {tier1}")

# Case 2: Pure Web Dev Graduate with TESDA (6/6 skills)
score2, tier2 = calculate_match(['WEB PAGE DEVELOPMENT'], 6, 0, 6, True, 'it_dev')
print(f"Case 2 (Web Dev Graduate + TESDA): {score2}% | {tier2}")

# Case 3: Pure Web Dev Graduate without TESDA (6/6 skills)
score3, tier3 = calculate_match(['WEB PAGE DEVELOPMENT'], 6, 0, 6, False, 'it_dev')
print(f"Case 3 (Web Dev Graduate, No TESDA): {score3}% | {tier3}")

# Case 4: Programmer without TESDA (5/6 skills)
score4, tier4 = calculate_match(['COMPUTER PROGRAMMING'], 5, 0, 6, False, 'it_dev')
print(f"Case 4 (Programmer, No TESDA): {score4}% | {tier4}")

# Case 5: Unaligned (Cookery)
score5, tier5 = calculate_match(['COOKERY'], 0, 0, 6, False, 'it_dev')
print(f"Case 5 (Cookery): {score5}% | {tier5}")

