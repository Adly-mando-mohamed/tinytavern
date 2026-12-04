import { ChatResponse, OpenAIModel } from '../types';

const DEFAULT_TIMEOUT_MS = 120000;
const MODELS_TIMEOUT_MS = 15000;
// Keep the local prompt bounded on phones while retaining every character/system instruction.
const MAX_LOCAL_HISTORY_MESSAGES = 24;

export class LocalModelService {
  private readonly baseUrl: string;
  private readonly apiKey?: string;

  constructor(baseUrl: string, apiKey?: string) {
    this.baseUrl = LocalModelService.validateBaseUrl(baseUrl);
    this.apiKey = apiKey?.trim() || undefined;
  }

  private static validateBaseUrl(value: string): string {
    const input = value.trim();
    if (!input) throw new Error('Enter the local server URL.');
    let url: URL;
    try {
      url = new URL(input);
    } catch {
      throw new Error('Invalid URL. Example: http://127.0.0.1:9931/v1');
    }
    if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(url.hostname.toLowerCase())) {
      throw new Error('For privacy, Local Model accepts only http://127.0.0.1 or localhost addresses.');
    }
    if (url.username || url.password || url.search || url.hash) {
      throw new Error('The local server URL must not contain credentials, query parameters, or a fragment.');
    }
    let path = url.pathname.replace(/\/+$/, '');
    if (!path.endsWith('/v1')) path = `${path}/v1`;
    return `${url.origin}${path}`;
  }

  private async request(path: string, init: RequestInit = {}, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    };
    if (this.apiKey) headers.Authorization = `Bearer ${this.apiKey}`;
    try {
      return await fetch(`${this.baseUrl}${path}`, { ...init, headers, signal: controller.signal });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('The local model server took too long to respond. Check that the model is loaded and try again.');
      }
      throw new Error('Could not reach the local model server. Start llama-server in Termux and check its address and port.');
    } finally {
      clearTimeout(timeout);
    }
  }

  async getModels(): Promise<OpenAIModel[]> {
    const response = await this.request('/models', { method: 'GET' }, MODELS_TIMEOUT_MS);
    if (!response.ok) throw new Error(`Local server model list failed (HTTP ${response.status}). Check the server URL and optional API key.`);
    const payload = await response.json();
    const items = Array.isArray(payload?.data) ? payload.data : [];
    return items.filter((item: any) => typeof item?.id === 'string' && item.id.length > 0).map((item: any) => ({
      id: item.id,
      object: item.object || 'model',
      created: typeof item.created === 'number' ? item.created : 0,
      owned_by: item.owned_by || 'local',
    }));
  }

  async sendMessage(model: string, messages: Array<{ role: string; content: string }>, systemPrompt?: string): Promise<ChatResponse> {
    if (!model.trim()) throw new Error('Choose a local model in Providers settings first.');
    const systemMessages = messages.filter(message => message.role === 'system');
    const conversationMessages = messages.filter(message => message.role !== 'system');
    const recentMessages = conversationMessages.slice(-MAX_LOCAL_HISTORY_MESSAGES);
    const allMessages = [
      ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
      ...systemMessages,
      ...recentMessages,
    ];
    const response = await this.request('/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages: allMessages, temperature: 0.7, max_tokens: 1000, stream: false }),
    });
    if (!response.ok) throw new Error(`Local model request failed (HTTP ${response.status}). Check that the selected model is loaded and supports chat completions.`);
    const payload = await response.json();
    if (!Array.isArray(payload?.choices) || !payload.choices[0]?.message?.content) {
      throw new Error('The local server returned an unsupported or empty chat response.');
    }
    return payload as ChatResponse;
  }
}
