import { AIMessage, HumanMessage } from "@langchain/core/messages";
import type { StructuredToolInterface } from "@langchain/core/tools";
import { createAgent, createMiddleware, modelCallLimitMiddleware, toolCallLimitMiddleware } from "langchain";
import type { RequestContext } from "./http.js";
import type { ModelServices } from "./models.js";

export async function runAgent(
  models: ModelServices,
  context: RequestContext,
  systemPrompt: string,
  data: unknown,
  tools: StructuredToolInterface[],
) {
  if (!models.chat) throw new Error("Missing GEMINI_API_KEY");

  const agent = createAgent({
    model: models.chat,
    systemPrompt,
    tools,
    middleware: [
      modelCallLimitMiddleware({ runLimit: 6, exitBehavior: "error" }),
      toolCallLimitMiddleware({ runLimit: 10, exitBehavior: "error" }),
      createMiddleware({
        name: "GeminiThrottle",
        wrapModelCall: (request, handler) => models.modelCall(async () => handler(request), context.signal),
      }),
    ],
  });
  const result = await agent.invoke(
    { messages: [new HumanMessage(JSON.stringify(data))] },
    { signal: context.signal, recursionLimit: 36 },
  );
  const final = result.messages.at(-1);
  if (!AIMessage.isInstance(final) || final.tool_calls?.length || !final.text.trim()) {
    throw new Error("Agent did not produce a final answer");
  }
  return final.text.trim();
}
