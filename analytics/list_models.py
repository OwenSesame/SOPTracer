import os, requests
from dotenv import load_dotenv
dotenv_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'backend', '.env')
load_dotenv(dotenv_path=dotenv_path)

key = os.getenv('GROQ_API_KEY')
response = requests.get('https://api.groq.com/openai/v1/models', headers={'Authorization': f'Bearer {key}'})
data = response.json()
if 'data' in data:
    for m in data['data']:
        print(m['id'])
else:
    print(data)
