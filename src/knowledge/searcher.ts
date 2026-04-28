import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { KnowledgeBase, Chunk } from './kb.types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read the KB at startup
const kbPath = path.resolve(process.cwd(), 'src/knowledge/knowledge-base.json');
const kbData = JSON.parse(fs.readFileSync(kbPath, 'utf8')) as KnowledgeBase;

export const knowledgeBase = kbData;

export function searchKnowledge(query: string, topK = 3): Chunk[] {
  const tokens = query.toLowerCase().split(/\s+/).filter(t => t.length > 2);
  
  const scoredChunks = kbData.chunks.map(chunk => {
    const text = chunk.content.toLowerCase();
    let score = 0;
    for (const token of tokens) {
      if (text.includes(token)) score++;
    }
    return { chunk, score };
  });

  return scoredChunks
    .filter(sc => sc.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map(sc => sc.chunk);
}
