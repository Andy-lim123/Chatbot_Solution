import type { Citation } from "../knowledge/citations.js";

export interface ActiveKnowledgeSnapshot {
  versionIds: string[];
  capturedAt: Date;
}

export interface RetrievedKnowledge {
  pointId: string;
  versionId: string;
  score: number;
  text: string;
  citation: Citation;
}

export interface RagAnswer {
  answer: string;
  sourceIds: string[];
  needsHuman: boolean;
}

// M3 implementations must filter retrieval by a PostgreSQL active-version snapshot.
export interface RagPipeline {
  answer(question: string, snapshot: ActiveKnowledgeSnapshot): Promise<RagAnswer>;
}
