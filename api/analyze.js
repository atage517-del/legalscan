import { GoogleGenerativeAI } from '@google/generative-ai';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Please use POST.' });
  }

  try {
    const { docType, docLang, userRole, outLang, documentText } = req.body;

    if (!documentText) {
      return res.status(400).json({ error: 'No document text provided.' });
    }

    const API_KEY = process.env.GEMINI_API_KEY;
    if (!API_KEY || API_KEY === "your_gemini_api_key_here") {
      throw new Error("Gemini API Key is missing on the server. Please set GEMINI_API_KEY environment variable.");
    }

    const genAI = new GoogleGenerativeAI(API_KEY);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const prompt = `
You are an expert legal advisor. I need you to review the following document.
Document Type: ${docType}
Original Language: ${docLang !== 'auto' ? docLang : 'Automatically detect'}
My Position/Perspective: ${userRole === 'receiving' ? 'I am receiving this document' : 'I am the creator of this document'}
Output Language: I specifically need your final analysis strictly in this language code: ${outLang}

Please output your response strictly as a JSON object with the following schema:
{
  "riskLevel": "high", // MUST be exactly one of: "high", "middle", "low" based on the overall riskiness
  "summary": "A concise 2-3 sentence summary of what this document is and its main purpose.",
  "isClean": false, // set to true ONLY if there are no major problems or clauses that put me at a disadvantage
  "cleanMessage": "If isClean is true, write a highly reassuring evaluation here (in the requested output language) stating that the document has no major issues. If false, leave empty.",
  "risks": [
    "Risk point 1 with reasoning and clause reference if any",
    "Risk point 2"
  ] // If 'isClean' is true, this array should be empty
}

Only return the JSON. No Markdown formatting or backticks around the JSON.

--- Document Text Start ---
${documentText.substring(0, 50000)} 
--- Document Text End ---
    `;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    let parsedResponse;
    try {
      const cleanedStr = responseText.replace(/```json/gi, '').replace(/```/g, '').trim();
      parsedResponse = JSON.parse(cleanedStr);
    } catch (parseErr) {
      console.error("Failed to parse JSON", responseText);
      throw new Error("The AI returned an invalid format.");
    }

    return res.status(200).json(parsedResponse);
  } catch (error) {
    console.error("Error in API handler:", error);
    return res.status(500).json({ error: error.message });
  }
}
