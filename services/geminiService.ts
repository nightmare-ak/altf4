
import { GoogleGenAI, Type } from "@google/genai";
import { VerificationResult } from "../types";
import { TraumaReport } from "./dispatchService";

// Initialized lazily to prevent crash if API key is missing on load
let ai: GoogleGenAI | null = null;

export async function verifyWithGemini(
  imageBase64: string,
  description: string
): Promise<VerificationResult> {
  if (!ai) {
    if (!process.env.API_KEY) {
      throw new Error("Missing GEMINI_API_KEY environment variable");
    }
    ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }

  const model = 'gemini-2.5-flash';

  const systemInstruction = `You are a Crisis Validator for an emergency response app. Analyze the provided image and user description.
  1. Determine if there is a visible hazard (Fire, Flood, Accident, Roadblock, etc.).
  2. Check if the image matches the user's description.
  3. CRITICAL SPOOFING CHECK & WEB ORIGIN CHECK: Determine if this image is a photograph of a computer screen, television, phone, or pulled from the internet (stock photo). Look for Moiré patterns, screen bezels, glare/reflections, UI overlays, watermarks, or unnatural pixelation. Cross-reference with historical internet data. If it's a screen photo or internet photo, you MUST set verified to false.
  4. Object Detection for Privacy: Detect human faces, license plates/car numbers, and blood. Return their bounding boxes in normalized coordinates [ymin, xmin, ymax, xmax].
  5. Rate the severity from 1 to 10.
  6. Categorize the hazard.
  
  Return strictly JSON in this format: 
  { 
    "verified": boolean, 
    "severity": number, 
    "category": "Fire" | "Flood" | "Accident" | "Roadblock" | "Other", 
    "summary": "Short 1-sentence summary of the hazard. If rejected due to screen spoofing or internet photo, state the reason.",
    "redactions": [{ "label": "face" | "license plate" | "blood", "box_2d": [ymin, xmin, ymax, xmax] }]
  }`;

  const prompt = `User Description: ${description}`;

  const response = await ai.models.generateContent({
    model,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: 'image/jpeg',
            data: imageBase64.split(',')[1] || imageBase64,
          }
        },
        { text: prompt }
      ]
    },
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      tools: [{ googleSearch: {} }],
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          verified: {
            type: Type.BOOLEAN,
            description: "Whether the AI confirms the presence of a hazard."
          },
          severity: {
            type: Type.NUMBER,
            description: "Impact level from 1 (low) to 10 (catastrophic)."
          },
          category: {
            type: Type.STRING,
            description: "Type of hazard identified.",
            enum: ['Fire', 'Flood', 'Accident', 'Roadblock', 'Other']
          },
          summary: {
            type: Type.STRING,
            description: "A concise summary of the visual evidence."
          },
          redactions: {
            type: Type.ARRAY,
            description: "Bounding boxes for sensitive objects like faces, license plates, and blood.",
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING, description: "Type of object redacted." },
                box_2d: {
                  type: Type.ARRAY,
                  items: { type: Type.NUMBER },
                  description: "[ymin, xmin, ymax, xmax] normalized coordinates."
                }
              },
              required: ["label", "box_2d"]
            }
          }
        },
        required: ['verified', 'severity', 'category', 'summary']
      }
    }
  });

  // Fix: Access response.text property directly (not as a method) and handle undefined
  const text = response.text;
  if (!text) {
    throw new Error("AI verification failed: No response content received from the model.");
  }

  try {
    const data = JSON.parse(text);
    return data as VerificationResult;
  } catch (error) {
    console.error("Failed to parse Gemini response", error);
    throw new Error("AI verification failed to produce valid JSON data.");
  }
}

export async function analyzeTrauma(imageBase64: string): Promise<TraumaReport> {
  if (!ai) {
    if (!process.env.API_KEY) {
      throw new Error("Missing GEMINI_API_KEY environment variable");
    }
    ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }

  const model = 'gemini-2.5-flash';

  const systemInstruction = `You are an ER Trauma Surgeon AI. Analyze this image of a medical emergency. Identify the most critical, immediate threat to life (e.g., massive bleeding, unconsciousness, choking). You must output ONLY a raw JSON object with the following structure:
  { 
    "traumaType": "string", 
    "severity_1_to_10": "number", 
    "primaryActionText": "string (max 5 words)", 
    "ttsAudioScript": "string", 
    "targetBoundingBox": [ymin, xmin, ymax, xmax] 
  }`;

  const response = await ai.models.generateContent({
    model,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: 'image/jpeg',
            data: imageBase64.split(',')[1] || imageBase64,
          }
        }
      ]
    },
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          traumaType: { type: Type.STRING },
          severity_1_to_10: { type: Type.NUMBER },
          primaryActionText: { type: Type.STRING },
          ttsAudioScript: { type: Type.STRING },
          targetBoundingBox: {
            type: Type.ARRAY,
            items: { type: Type.NUMBER },
            description: "[ymin, xmin, ymax, xmax] normalized coordinates."
          }
        },
        required: ['traumaType', 'severity_1_to_10', 'primaryActionText', 'ttsAudioScript', 'targetBoundingBox']
      }
    }
  });

  const text = response.text;
  if (!text) {
    throw new Error("Trauma analysis failed: No response content received.");
  }

  try {
    const data = JSON.parse(text);
    return data as TraumaReport;
  } catch (error) {
    console.error("Failed to parse Gemini trauma response", error);
    throw new Error("Trauma analysis failed to produce valid JSON data.");
  }
}