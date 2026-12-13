import assert from "node:assert/strict";
import test from "node:test";
import { eventsFromGeminiObject, parseGeminiSse } from "../src/llm.js";
import { placeCall } from "../src/calls.js";
import { twilioSignature } from "../src/signature.js";

test("Gemini stream events keep text and tool calls", async () => {
  const payload = [
    `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: "Bonjour. " }] } }] })}`,
    `data: ${JSON.stringify({
      candidates: [{ content: { parts: [{ functionCall: { name: "get_procedure", args: { id: "certificat-residence" } } }] } }],
    })}`,
    "",
  ].join("\n");
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(payload));
      controller.close();
    },
  });
  const events = [];
  for await (const event of parseGeminiSse(stream)) events.push(event);
  assert.deepEqual(events, [
    { type: "text", text: "Bonjour. " },
    { type: "tool", name: "get_procedure", args: { id: "certificat-residence" } },
  ]);
  assert.deepEqual([...eventsFromGeminiObject({})], []);
});

test("outbound calls stay inside the allowlist", async () => {
  const result = await placeCall({
    config: {
      allowlist: ["+212611111111"],
      twilioSid: "AC123",
      twilioToken: "token",
      twilioFrom: "+15550001111",
      publicBaseUrl: "https://example.test",
    },
    to: "+2126 22 22 22 22",
  });
  assert.equal(result.error, "number_not_allowed");
  const signature = twilioSignature("token", "https://example.test/voice/inbound", { From: "+212611111111" });
  assert.equal(typeof signature, "string");
});
