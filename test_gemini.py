
from app.gemini_client import generate_response

prompt = """
Suggest three inexpensive and safe ways to repair
a small hole in a tin-sheet house roof in India.

Keep the answer simple.
"""

try:
    result = generate_response(prompt)

    print("\nGemini Response:\n")
    print(result)

except Exception as e:
    print("Gemini API Error:", e)
