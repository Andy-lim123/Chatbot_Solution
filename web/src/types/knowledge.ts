export type KnowledgeSourceType = 'website' | 'pdf' | 'text' | 'markdown' | 'docx';
export type KnowledgeStatus = 'active' | 'draft' | 'indexing' | 'indexed' | 'archived' | 'failed' | 'ready' | 'verified' | 'succeeded' | string;

export interface KnowledgeDocument {
  id: string;
  title: string;
  canonicalKey: string;
  sourceType: KnowledgeSourceType;
  source: string;
  activeVersionId?: string;
  versionNumber?: number;
  status: KnowledgeStatus;
  lastIndexedAt?: string;
  chunkCount?: number;
  failureMessage?: string;
  visibility?: 'public' | 'private';
  conflict?: string;
}

export interface KnowledgeVersion {
  id: string;
  documentId: string;
  versionNumber: number;
  status: KnowledgeStatus;
  createdAt?: string;
  indexedAt?: string;
  chunkCount?: number;
  expectedChunkCount?: number;
  error?: string;
  jobId?: string;
  extractedText?: string;
  contentHash?: string;
  source?: string;
}

export interface KnowledgeJob {
  id: string;
  documentId?: string;
  versionId?: string;
  status: KnowledgeStatus;
  step?: string;
  counters?: {
    expectedChunks?: number;
    indexedChunks?: number;
    processedChunks?: number;
    totalChunks?: number;
  };
  error?: string;
  retryable?: boolean;
  vectorMode?: 'demo' | 'qdrant' | string;
  updatedAt?: string;
}

export interface KnowledgeDocumentList {
  documents: KnowledgeDocument[];
  vectorMode?: string;
  providerNotice?: string;
}

export interface KnowledgeMutationResult {
  document?: KnowledgeDocument;
  version?: KnowledgeVersion;
  job?: KnowledgeJob;
  jobId?: string;
  message?: string;
  conflict?: string;
  vectorMode?: string;
}
