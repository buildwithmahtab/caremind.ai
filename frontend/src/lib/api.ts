import type {
  AIOperationSummary,
  CareTip,
  ChatTurnResponse,
  ConversationTurn,
  EmbeddingIndexResponse,
  EvaluationRunResponse,
  HealthStatus,
  LLMEvaluationResponse,
  Patient,
  PatientAnalysis,
  PatientCreateInput,
  RecommendTipsResponse,
  RetrieveTipsResponse,
  TranscriptionResponse,
} from "@/types/caremind";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
      cache: "no-store",
    });
  } catch {
    throw new Error(
      `Could not reach ${API_BASE}. Ensure the FastAPI backend is running.`
    );
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      detail?: string;
    } | null;
    throw new Error(body?.detail ?? `API request failed (${response.status}).`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const api = {
  health: () => request<HealthStatus>("/health"),
  patients: {
    list: () => request<Patient[]>("/patients"),
    get: (id: string) => request<Patient>(`/patients/${encodeURIComponent(id)}`),
    create: (payload: PatientCreateInput) =>
      request<Patient>("/patients", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    delete: (id: string) =>
      request<void>(`/patients/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    analyze: (id: string) =>
      request<PatientAnalysis>(`/patients/${encodeURIComponent(id)}/analyze`, {
        method: "POST",
      }),
    getAnalysis: (id: string) =>
      request<PatientAnalysis>(`/patients/${encodeURIComponent(id)}/analysis`),
    retrieveTips: (id: string, topK = 5) =>
      request<RetrieveTipsResponse>(
        `/patients/${encodeURIComponent(id)}/retrieve-tips`,
        {
          method: "POST",
          body: JSON.stringify({ top_k: topK }),
        }
      ),
    recommend: (id: string, topK = 5, candidatePoolSize = 10) =>
      request<RecommendTipsResponse>(
        `/patients/${encodeURIComponent(id)}/recommend`,
        {
          method: "POST",
          body: JSON.stringify({
            top_k: topK,
            candidate_pool_size: candidatePoolSize,
          }),
        }
      ),
    chat: (id: string, message: string, languageHint = "hinglish") =>
      request<ChatTurnResponse>(`/patients/${encodeURIComponent(id)}/chat`, {
        method: "POST",
        body: JSON.stringify({ message, language_hint: languageHint }),
      }),
    chatHistory: (id: string) =>
      request<ConversationTurn[]>(
        `/patients/${encodeURIComponent(id)}/chat/history`
      ),
  },
  voice: {
    transcribe: async (audioBlob: Blob): Promise<TranscriptionResponse> => {
      const formData = new FormData();
      formData.append("audio", audioBlob, "recording.webm");
      const response = await fetch(`${API_BASE}/voice/transcribe`, {
        method: "POST",
        body: formData,
        cache: "no-store",
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          detail?: string;
        } | null;
        throw new Error(
          body?.detail ?? `Voice transcription failed (${response.status}).`
        );
      }
      return response.json() as Promise<TranscriptionResponse>;
    },
  },
  careTips: {
    list: (category?: string) => {
      const qs =
        category && category !== "All categories"
          ? `?category=${encodeURIComponent(category)}`
          : "";
      return request<CareTip[]>(`/care-tips${qs}`);
    },
    get: (id: string) => request<CareTip>(`/care-tips/${encodeURIComponent(id)}`),
    indexEmbeddings: () =>
      request<EmbeddingIndexResponse>("/care-tips/index-embeddings", {
        method: "POST",
      }),
  },
  evaluation: {
    run: (k = 5, randomSeed = 42) =>
      request<EvaluationRunResponse>("/evaluation/run", {
        method: "POST",
        body: JSON.stringify({ k, random_seed: randomSeed }),
      }),
    runLlm: () =>
      request<LLMEvaluationResponse>("/evaluation/llm-run", {
        method: "POST",
      }),
  },
  observability: {
    summary: () => request<AIOperationSummary>("/observability/summary"),
  },
};
