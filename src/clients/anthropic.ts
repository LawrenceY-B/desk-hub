import Anthropic from '@anthropic-ai/sdk';
import { env } from '@/config/env.js';

export const JARVIS_MODEL = 'claude-haiku-5-5';

export function createAnthropicClient(): Anthropic | null {
  if (!env.ANTHROPIC_API_KEY) return null;
  return new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
}
