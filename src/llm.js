import { createMockLlm } from "./mock-llm.js";
import { DECLARATIONS } from "./tools.js";

export function createLlm(config) {
  if (config.llmProvider === "gemini" && config.geminiKey) return createGemini(config);
  return createMockLlm();
}

export function createGemini(config) {
  return {
    provider: "gemini",
    async *streamTurn({ system, history, signal }) {
      const body = {
        systemInstruction: { parts: [{ text: system }] },
        contents: history,
        tools: [{ functionDeclarations: DECLARATIONS }],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 280,
          thinkingConfig: { thinkingBudget: 0 },
        },
      };
      yield* streamGemini(config, body, signal);
    },
  };
}

async function* streamGemini(config, body, signal) {
  let response = await postGemini(config, body, signal);
  if (response.status === 400 && body.generationConfig.thinkingConfig) {
    const { thinkingConfig, ...generationConfig } = body.generationConfig;
    response = await postGemini(config, { ...body, generationConfig }, signal);
  }
  if (!response.ok) {
    const error = new Error(`gemini_${response.status}`);
    error.name = "GeminiError";
    throw error;
  }
  yield* parseGeminiSse(response.body);
}

async function postGemini(config, body, signal) {
  return fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel)}:streamGenerateContent?alt=sse`,
    {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": config.geminiKey,
      },
      body: JSON.stringify(body),
    },
  );
}

export async function* parseGeminiSse(stream) {
  if (!stream) return;
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newline = buffer.indexOf("\n");
    while (newline >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      newline = buffer.indexOf("\n");
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      yield* eventsFromGeminiObject(JSON.parse(data));
    }
  }
}

export function* eventsFromGeminiObject(payload) {
  const parts = payload?.candidates?.[0]?.content?.parts || [];
  for (const part of parts) {
    if (part.text) yield { type: "text", text: part.text };
    if (part.functionCall?.name) {
      yield { type: "tool", name: part.functionCall.name, args: part.functionCall.args || {} };
    }
  }
}
