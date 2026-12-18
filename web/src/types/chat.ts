export interface ChatSource {
  id?: string;
  sourceId?: string;
  title: string;
  url?: string;
  page?: string | number;
  section?: string;
  version?: string | number;
}

export interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  content: string;
  mode?: 'demo' | 'demo-rag' | 'rag';
  status?: 'answered' | 'unavailable';
  errorCode?: string;
  sources?: ChatSource[];
  needsHuman?: boolean;
}

export interface ChatApiResponse {
  answer?: string;
  reply?: string;
  message?: string | { content?: string; answer?: string };
  sessionId?: string;
  sessionToken?: string;
  session?: { id?: string };
  mode?: 'demo' | 'demo-rag' | 'rag';
  status?: 'answered' | 'unavailable';
  sources?: ChatSource[];
  citations?: ChatSource[];
  needsHuman?: boolean;
  error?: { code?: string; message?: string };
}

export interface TicketResult {
  id: string;
  state: string;

}

