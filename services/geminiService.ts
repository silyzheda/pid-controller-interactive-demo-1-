import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const explainPIDConfig = async (
  kp: number,
  ki: number,
  kd: number,
  analysisData: {
    overshoot: boolean;
    oscillation: boolean;
    settled: boolean;
    steadyStateError: number;
  }
): Promise<string> => {
  try {
    const model = 'gemini-2.5-flash';
    
    const prompt = `
      As a Control Systems Professor, explain the behavior of a PID controller with the following settings:
      - Kp (Proportional): ${kp}
      - Ki (Integral): ${ki}
      - Kd (Derivative): ${kd}

      Observed System Behavior:
      - Overshoot: ${analysisData.overshoot ? "Yes" : "No"}
      - Oscillation: ${analysisData.oscillation ? "Yes" : "No"}
      - Steady State Error: ${Math.abs(analysisData.steadyStateError) > 0.1 ? "Significant" : "Minimal"}

      Please explain:
      1. What is the dominant effect of the current configuration?
      2. If there are issues (like oscillation or slow response), which parameter causes it?
      3. Suggest how to tune it for a better response.

      Keep the explanation concise (under 150 words), professional yet friendly. 
      Use Markdown. The response MUST be in Chinese.
    `;

    const response = await ai.models.generateContent({
      model: model,
      contents: prompt,
      config: {
        thinkingConfig: { thinkingBudget: 0 } 
      }
    });

    return response.text || "Unable to generate explanation.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "AI service is currently unavailable. Please check your connection or API Key configuration.";
  }
};