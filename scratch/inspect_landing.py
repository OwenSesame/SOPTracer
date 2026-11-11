with open('frontend/src/pages/Login.jsx', 'r', encoding='utf-8') as f:
    lines = f.readlines()

for i, l in enumerate(lines):
    if 'id=' in l or 'card ' in l or 'className="container' in l or 'hero' in l.lower():
        if any(keyword in l for keyword in ['id="', "id='", 'card', 'hero', 'container']):
            print(f'{i+1}: {l.strip()[:110]}')

