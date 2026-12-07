import { GoogleGenAI } from "@google/genai";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { ChatGoogle } from "@langchain/google";
import { RateGate, upstreamStatus } from "./rate-gate.js";

export interface TextModel {
  generate(system: string, data: string, signal: AbortSignal): Promise<string>;
}

export interface ModelServices {
  text: TextModel;
  chat?: BaseChatModel;
  modelCall: <T>(call: () => Promise<T>, signal: AbortSignal) => Promise<T>;
}

export function createModels(env = process.env): ModelServices {
  const apiKey = env.GEMINI_API_KEY?.trim();
  const model = env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const configuredSpacing = Number(env.GEMINI_MIN_INTERVAL_MS || 4_000);
  const spacing = Number.isSafeInteger(configuredSpacing) && configuredSpacing >= 0
    ? configuredSpacing
    : 4_000;
  const gate = new RateGate(spacing);
  const modelCall: ModelServices["modelCall"] = async (call, signal) => {
    try {
      return await gate.run(call, signal);
    } catch (error) {
      const status = upstreamStatus(error);
      if (status !== 503 && status !== 504) throw error;
      // Retry one transient failure through the same shared quota gate.
      return gate.run(call, signal);
    }
  };

  if (!apiKey) {
    return {
      text: { async generate() { throw new Error("Missing GEMINI_API_KEY"); } },
      modelCall,
    };
  }

  const sdk = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: 25_000, retryOptions: { attempts: 1 } },
  });
  const chat = new ChatGoogle({ apiKey, model, temperature: 0.2, maxOutputTokens: 3_072, maxRetries: 0 });

  return {
    text: {
      async generate(system, data, signal) {
        const result = await modelCall(() => sdk.models.generateContent({
          model,
          contents: data,
          config: {
            systemInstruction: system,
            temperature: 0.25,
            maxOutputTokens: 3_072,
            abortSignal: signal,
          },
        }), signal);
        return result.text ?? "";
      },
    },
    chat,
    modelCall,
  };
}
