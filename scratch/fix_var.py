with open('analytics/main.py', 'r', encoding='utf-8') as f:
    content = f.read()

target = 'is_exact_primary = any(primary_track in p or p in primary_track for p in user_programs)'
replacement = '''prim_list = cluster.get("primary_tracks", [cluster.get("primary_track", selected_benchmark["sop_track"])])
        prim_list_upper = [t.upper() for t in prim_list]
        is_exact_primary = any(any(pt in p or p in pt for pt in prim_list_upper) for p in user_programs)'''

assert target in content, "target not found"
content = content.replace(target, replacement, 1)

with open('analytics/main.py', 'w', encoding='utf-8') as f:
    f.write(content)

print("SUCCESS: Fixed primary_track variable reference!")

