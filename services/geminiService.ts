import { GoogleGenAI } from "@google/genai";

// The API key must be obtained exclusively from the environment variable process.env.API_KEY.
// Assume this variable is pre-configured, valid, and accessible in the execution context.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const getGeminiReply = async (userMessage: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: userMessage,
      config: {
        systemInstruction: "You are a helpful, friendly, and concise AI assistant inside a messaging app similar to WhatsApp. Keep your answers brief, conversational, and helpful. Use emojis occasionally.",
      }
    });

    return response.text || "I'm thinking, but I couldn't find the words.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Sorry, I'm having trouble connecting to my servers right now.";
  }
};