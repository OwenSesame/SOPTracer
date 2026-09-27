import os
from dotenv import load_dotenv
import google.generativeai as genai

dotenv_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'backend', '.env')
load_dotenv(dotenv_path=dotenv_path)
GEMINI_API_KEY = os.getenv('GEMINI_API_KEY')
genai.configure(api_key=GEMINI_API_KEY)
llm_model = genai.GenerativeModel('gemini-3.8-flash')

prompt = f"""
You are an AI Career Counselor for EARIST. 
A student took the program: Computer Systems Servicing. 
They currently have a TESDA certification.

Suggest one highly specific and actionable step they can take right now to boost their employability in their specific field.
Format your response strictly as:
ACTION: [Action statement]
REASON: [Short reasoning]
"""
try:
    response = llm_model.generate_content(prompt)
    print("RAW:", response.text)
    text = response.text
    action_match = text.split('ACTION:')[1].split('REASON:')[0].strip() if 'ACTION:' in text else "Take advanced training in your field."
    reason_match = text.split('REASON:')[1].strip() if 'REASON:' in text else "Increases field adaptability."
    print("ACTION MATCH:", action_match)
    print("REASON MATCH:", reason_match)
except Exception as e:
    print("ERROR:", str(e))
