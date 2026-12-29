import {
  GoogleGenAI,
  Type,
  type Content,
  type FunctionDeclaration,
} from '@google/genai';
import mongoose from 'mongoose';
import { getEnv, isGeminiConfigured } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { ChatHistory, type IToolCallAudit } from '../models/ChatHistory.js';
import {
  AI_TOOL_DEFINITIONS,
  executeValidatedAiTool,
} from './aiToolsService.js';

function mapSchemaType(rawType: string): Type {
  switch (rawType) {
    case 'STRING':
      return Type.STRING;
    case 'INTEGER':
      return Type.INTEGER;
    case 'NUMBER':
      return Type.NUMBER;
    case 'BOOLEAN':
      return Type.BOOLEAN;
    case 'ARRAY':
      return Type.ARRAY;
    default:
      return Type.OBJECT;
  }
}

const GEMINI_FUNCTION_DECLARATIONS: FunctionDeclaration[] =
  AI_TOOL_DEFINITIONS.map((def) => {
    const props: Record<string, { type: Type; description?: string }> = {};
    const rawProps = def.parameters.properties as Record<
      string,
      { type: string; description?: string }
    >;

    for (const [key, val] of Object.entries(rawProps)) {
      props[key] = {
        type: mapSchemaType(val.type),
        description: val.description,
      };
    }

    const required =
      'required' in def.parameters
        ? ([...def.parameters.required] as string[])
        : undefined;

    return {
      name: def.name,
      description: def.description,
      parameters: {
        type: Type.OBJECT,
        properties: props,
        ...(required ? { required } : {}),
      },
    };
  });

const SYSTEM_INSTRUCTION = `You are RoleLogix AI, a helpful and strictly factual job-application tracking assistant.

CRITICAL GROUNDING RULES:
1. You must NEVER fabricate, guess, or extrapolate database counts, dates, company names, statuses, or resume versions.
2. Always call the provided read-only tools to retrieve real data from the user's MongoDB records before answering questions about their applications, resumes, reminders, or statistics.
3. If a tool returns 0 records or no matching company/resume, state that clearly and accurately (e.g., "You currently have 0 applications matching...").
4. Never claim to execute raw database queries or modify records.
5. Present counts, statuses, dates, and resume versions concisely and clearly.`;

export async function runAiAssistantChat({
  userId,
  sessionId,
  message,
}: {
  userId: mongoose.Types.ObjectId;
  sessionId: string;
  message: string;
}) {
  if (!isGeminiConfigured()) {
    throw new AppError(
      503,
      'GEMINI_NOT_CONFIGURED',
      'Google Gemini API is not configured. Set GEMINI_API_KEY in server/.env to enable the AI Career Assistant.',
      { requiredEnvVars: ['GEMINI_API_KEY'] }
    );
  }

  const env = getEnv();
  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });

  // Load recent conversation context (last 12 messages in this session)
  const previousMessages = await ChatHistory.find({ userId, sessionId })
    .sort({ createdAt: -1 })
    .limit(12)
    .lean();

  const orderedHistory = previousMessages.reverse();

  const contents: Content[] = orderedHistory.map((item) => ({
    role: item.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: item.content }],
  }));

  contents.push({
    role: 'user',
    parts: [{ text: message }],
  });

  const toolsUsed: IToolCallAudit[] = [];
  let finalAnswer = '';

  try {
    for (let round = 0; round < 5; round += 1) {
      const response = await ai.models.generateContent({
        model: env.geminiModel,
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          tools: [{ functionDeclarations: GEMINI_FUNCTION_DECLARATIONS }],
          temperature: 0.1,
        },
      });

      const functionCalls = response.functionCalls;
      if (!functionCalls || functionCalls.length === 0) {
        finalAnswer =
          response.text?.trim() ||
          'I retrieved your records, but could not generate a response.';
        break;
      }

      const modelContent = response.candidates?.[0]?.content;
      if (modelContent) {
        contents.push(modelContent);
      }

      const responseParts = [];
      for (const call of functionCalls) {
        const toolName = call.name || '';
        const toolArgs = (call.args || {}) as Record<string, unknown>;

        let outputPayload: unknown;
        let recordCount = 0;

        try {
          const result = await executeValidatedAiTool(
            toolName,
            toolArgs,
            userId
          );
          outputPayload = result.data;
          recordCount = result.recordCount;
        } catch (toolErr) {
          outputPayload = {
            error:
              toolErr instanceof Error
                ? toolErr.message
                : 'Tool validation failed.',
          };
        }

        toolsUsed.push({
          name: toolName,
          args: toolArgs,
          recordCount,
        });

        responseParts.push({
          functionResponse: {
            name: toolName,
            ...(call.id ? { id: call.id } : {}),
            response: { output: outputPayload },
          },
        });
      }

      contents.push({
        role: 'user',
        parts: responseParts,
      });
    }

    if (!finalAnswer) {
      finalAnswer =
        'I gathered the requested database records, please try rephrasing if you need a more specific summary.';
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(
      502,
      'GEMINI_API_ERROR',
      err instanceof Error
        ? `Gemini API request failed: ${err.message}`
        : 'Gemini API request failed.'
    );
  }

  const [userDoc, assistantDoc] = await ChatHistory.create([
    {
      userId,
      sessionId,
      role: 'user',
      content: message,
      toolsUsed: [],
      modelUsed: '',
    },
    {
      userId,
      sessionId,
      role: 'assistant',
      content: finalAnswer,
      toolsUsed,
      modelUsed: env.geminiModel,
    },
  ]);

  return {
    userMessage: userDoc.toObject(),
    assistantMessage: assistantDoc.toObject(),
  };
}
