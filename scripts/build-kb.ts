import fs from 'fs';
import path from 'path';
import pdfParse from 'pdf-parse';

async function buildKnowledgeBase() {
  const pdfPath = path.resolve('docs/Technical Specifications for VR Gateway - Ver 1.8.pdf');
  const buffer = fs.readFileSync(pdfPath);
  const data = await pdfParse(buffer);
  
  const text = data.text;
  
  // Very simple chunking: split by numbered headers like "1.1", "2.2.1"
  const chunks = text.split(/(?=\n\d+\.\d+(?:\.\d+)?\s+[A-Z])/g)
    .map(chunk => chunk.trim())
    .filter(chunk => chunk.length > 50);

  const kb = {
    version: "1.8",
    generatedAt: new Date().toISOString(),
    chunks: chunks.map((c, i) => ({ id: `chunk_${i}`, content: c }))
  };
  
  const kbPath = path.resolve('src/knowledge/knowledge-base.json');
  fs.mkdirSync(path.dirname(kbPath), { recursive: true });
  fs.writeFileSync(kbPath, JSON.stringify(kb, null, 2));
  console.log('Knowledge base built at src/knowledge/knowledge-base.json');
}

buildKnowledgeBase().catch(console.error);
