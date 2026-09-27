import os
from dotenv import load_dotenv
import google.generativeai as genai

load_dotenv('c:/Users/dedio/Desktop/SOPTracer/backend/.env')
GEMINI_API_KEY = os.getenv('GEMINI_API_KEY')
print("Key loaded.")
try:
    genai.configure(api_key=GEMINI_API_KEY)
    llm_model = genai.GenerativeModel('gemini-3.8-flash')
    response = llm_model.generate_content("Say hello")
    print("Success:", response.text)
except Exception as e:
    print("Error:", str(e))
