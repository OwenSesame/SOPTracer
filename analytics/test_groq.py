import os
from dotenv import load_dotenv
from groq import Groq

dotenv_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'backend', '.env')
load_dotenv(dotenv_path=dotenv_path)

GROQ_API_KEY = os.getenv('GROQ_API_KEY')
print("Key found:", GROQ_API_KEY is not None)

client = Groq(api_key=GROQ_API_KEY)
prompt = """
You are an AI Career Counselor for EARIST. 
A student took the program: Computer Systems Servicing. 
They currently have a TESDA certification.

Suggest one highly specific and actionable step they can take right now to boost their employability in their specific field.
Format your response strictly as:
ACTION: [Action statement]
REASON: [Short reasoning]
"""
try:
    completion = client.chat.completions.create(
        model="openai/gpt-oss-20b",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.7,
    )
    print("Raw Output:")
    print(completion.choices[0].message.content.encode('utf-8').decode('cp1252', 'ignore'))
except Exception as e:
    print("Error:", e)
