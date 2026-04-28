export interface Chunk {
  id: string;
  content: string;
}

export interface KnowledgeBase {
  version: string;
  generatedAt: string;
  chunks: Chunk[];
}
