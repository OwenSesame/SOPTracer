with open('analytics/main.py', 'r', encoding='utf-8') as f:
    content = f.read()

target = 'elif score_float >= 0.38 or is_allied_match:'
replacement = 'elif score_float >= 0.38:'

assert target in content, "target not found"
content = content.replace(target, replacement, 1)

with open('analytics/main.py', 'w', encoding='utf-8') as f:
    f.write(content)

print("SUCCESS: Cleaned up foundational threshold!")

