import { GoogleGenAI } from "@google/genai";
import { AI_ASSISTANT_ID } from '../constants';

// Initialize the client using process.env.API_KEY as per coding guidelines.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const getGeminiReply = async (userMessage: string): Promise<string> => {
  try {
    const model = 'gemini-3-flash-preview';
    const response = await ai.models.generateContent({
      model: model,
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