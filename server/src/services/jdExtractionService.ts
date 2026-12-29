import { GoogleGenAI, Type } from '@google/genai';
import { getEnv, isGeminiConfigured } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

export async function extractSkillsFromJobDescription(rawText: string): Promise<{
  skills: string[];
  modelUsed: string;
}> {
  if (!isGeminiConfigured()) {
    throw new AppError(
      503,
      'GEMINI_NOT_CONFIGURED',
      'Google Gemini API is not configured. Set GEMINI_API_KEY in server/.env to enable AI skill extraction.',
      { requiredEnvVars: ['GEMINI_API_KEY'] }
    );
  }

  const env = getEnv();
  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });

  try {
    const response = await ai.models.generateContent({
      model: env.geminiModel,
      contents: `Extract the technical skills, frameworks, tools, cloud platforms, and core competencies explicitly required or strongly preferred in this job description. Return concise canonical skill names (max 25 items, deduplicated).\n\nJOB DESCRIPTION:\n${rawText.slice(0, 15000)}`,
      config: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            skills: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['skills'],
        },
      },
    });

    const text = response.text?.trim() || '{}';
    const parsed = JSON.parse(text) as { skills?: unknown };
    const rawSkills = Array.isArray(parsed.skills) ? parsed.skills : [];
    const deduped = Array.from(
      new Set(
        rawSkills
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim())
          .filter((item) => item.length > 0 && item.length <= 60)
      )
    ).slice(0, 25);

    return {
      skills: deduped,
      modelUsed: env.geminiModel,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(
      502,
      'GEMINI_API_ERROR',
      err instanceof Error
        ? `Failed to extract skills with Gemini: ${err.message}`
        : 'Failed to extract skills with Gemini.'
    );
  }
}
