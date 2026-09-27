import os
from dotenv import load_dotenv
from groq import Groq
import time

dotenv_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'backend', '.env')
load_dotenv(dotenv_path=dotenv_path)

client = Groq(api_key=os.getenv('GROQ_API_KEY'))
try:
    print("Testing Groq...")
    t0 = time.time()
    completion = client.chat.completions.create(
        model="openai/gpt-oss-20b",
        messages=[{"role": "user", "content": "hello"}],
        timeout=5,
    )
    print("Response in", time.time() - t0, "seconds:", completion.choices[0].message.content)
except Exception as e:
    print("Error:", e)
