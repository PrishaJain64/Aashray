
import os
from dotenv import load_dotenv
from groq import Groq

load_dotenv()

api_key = os.getenv("GROQ_API_KEY")

if not api_key:
    raise ValueError("GROQ_API_KEY not found in .env")

client = Groq(api_key=api_key)

response = client.chat.completions.create(
    model="qwen/qwen3.8-27b",
    messages=[
        {
            "role": "user",
            "content": "Explain in 3 simple points how to repair a small hole in a tin roof. Mention safety."
        }
    ],
    temperature=0.3,
    max_completion_tokens=500
)

print(response.choices[0].message.content)
