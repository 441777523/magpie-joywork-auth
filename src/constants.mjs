export const PROVIDER = "joywork"
export const PROVIDER_NAME = "JoyAgent Work"
export const NPM = "@ai-sdk/openai-compatible"

export const UPSTREAM_BASE = (
  process.env.JOYWORK_UPSTREAM || "https://joyagent.jd.com/work/api/v1/models/openai-u/v1"
).replace(/\/+$/, "")

export const CHAT_TIMEOUT_MS = 600_000
export const DEFAULT_EXPIRES_MS = 365 * 24 * 60 * 60 * 1000

export const ICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23e11d48'/%3E%3Cstop offset='100%25' stop-color='%239f1239'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' rx='16' fill='url(%23g)'/%3E%3Ctext x='32' y='41' font-size='24' font-weight='700' text-anchor='middle' fill='white' font-family='sans-serif'%3EJW%3C/text%3E%3C/svg%3E"

export const STATIC_MODELS = [
  {
    id: "MiniMax-M3",
    name: "MiniMax M3",
    context: 200_000,
    output: 4_096,
    reasoning: false,
    vision: false,
    toolCall: true,
  },
  {
    id: "jd/deepseek-v4-pro-0813",
    name: "DeepSeek V4 Pro",
    context: 200_000,
    output: 4_096,
    reasoning: true,
    vision: false,
    toolCall: true,
  },
  {
    id: "GLM-5.3",
    name: "GLM 5.3",
    context: 1_000_000,
    output: 4_096,
    reasoning: true,
    vision: false,
    toolCall: true,
  },
  {
    id: "kimi-k3",
    name: "Kimi K3",
    context: 2_000_000,
    output: 4_096,
    reasoning: true,
    vision: false,
    toolCall: true,
  },
]

export function buildStaticModels() {
  const out = {}
  for (const m of STATIC_MODELS) {
    out[m.id] = {
      id: m.id,
      name: m.name,
      api: {
        id: m.id,
        url: UPSTREAM_BASE,
        npm: NPM,
      },
      status: "active",
      limit: {
        context: m.context,
        output: m.output,
      },
      capabilities: {
        temperature: true,
        reasoning: m.reasoning,
        attachment: m.vision,
        toolcall: m.toolCall,
        input: { text: true, image: m.vision, audio: false, video: false, pdf: false },
        output: { text: true, image: false, audio: false, video: false, pdf: false },
        interleaved: false,
      },
      variants: {},
      free: false,
    }
  }
  return out
}
