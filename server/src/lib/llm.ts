import { env } from './env.js';

/**
 * Thin LLM-calling layer — the "gateway" the Architecture Plan flagged as
 * missing once Base44's built-in AI integration goes away. Talks to the
 * Anthropic Messages API directly (no SDK dependency). One function,
 * `callToolForced`, covers every use in this app: the old edge functions
 * all used a single forced tool-call to get structured JSON back, so that's
 * the only shape this wrapper needs to support.
 */
export async function callToolForced<T>(opts: {
  system: string;
  prompt: string;
  toolName: string;
  toolDescription: string;
  inputSchema: Record<string, unknown>;
  model?: string;
}): Promise<T> {
  if (!env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY not set');

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: opts.model ?? env.ANTHROPIC_MODEL,
      max_tokens: 4096,
      system: opts.system,
      messages: [{ role: 'user', content: opts.prompt }],
      tools: [{ name: opts.toolName, description: opts.toolDescription, input_schema: opts.inputSchema }],
      tool_choice: { type: 'tool', name: opts.toolName },
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`LLM call failed (${res.status}): ${text.slice(0, 500)}`);
  }

  const data = await res.json() as { content: Array<{ type: string; input?: unknown }> };
  const toolUse = data.content.find((b) => b.type === 'tool_use');
  if (!toolUse) throw new Error('LLM did not return a tool call');
  return toolUse.input as T;
}
