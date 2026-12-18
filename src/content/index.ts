import type { Chapter, Flashcard, Module } from '../types/curriculum';
import { module01Python } from './modules/m01-python';
import { module02Dsa } from './modules/m02-dsa';
import { module03Math } from './modules/m03-math';
import { module04SqlDb } from './modules/m04-sql-db';
import { module05Ml } from './modules/m05-ml';
import { module06Dl } from './modules/m06-dl';
import { module07Nlp } from './modules/m07-nlp';
import { module08GenaiLlms } from './modules/m08-genai-llms';
import { module09PromptContext } from './modules/m09-prompt-context';
import { module10EmbeddingsVectordb } from './modules/m10-embeddings-vectordb';
import { module11Rag } from './modules/m11-rag';
import { module12Langchain } from './modules/m12-langchain';
import { module13Langgraph } from './modules/m13-langgraph';
import { module14Agents } from './modules/m14-agents';
import { module15Finetuning } from './modules/m15-finetuning';
import { module16Mcp } from './modules/m16-mcp';
import { module17BackendFastapi } from './modules/m17-backend-fastapi';
import { module18AwsCloud } from './modules/m18-aws-cloud';
import { module19DockerK8sCicd } from './modules/m19-docker-k8s-cicd';
import { module20MlopsLlmops } from './modules/m20-mlops-llmops';
import { module21EvalSecurity } from './modules/m21-eval-security';
import { module22SystemDesign } from './modules/m22-system-design';

export { ALL_CODING_PROBLEMS } from './coding-problems';
export { ALL_PROJECTS } from './projects';
export { INTERVIEW_CHECKLIST } from './checklist';

export const ALL_MODULES: Module[] = [
  module01Python,
  module02Dsa,
  module03Math,
  module04SqlDb,
  module05Ml,
  module06Dl,
  module07Nlp,
  module08GenaiLlms,
  module09PromptContext,
  module10EmbeddingsVectordb,
  module11Rag,
  module12Langchain,
  module13Langgraph,
  module14Agents,
  module15Finetuning,
  module16Mcp,
  module17BackendFastapi,
  module18AwsCloud,
  module19DockerK8sCicd,
  module20MlopsLlmops,
  module21EvalSecurity,
  module22SystemDesign,
];

export interface ChapterRef {
  module: Module;
  chapter: Chapter;
}

export function getAllChapters(): ChapterRef[] {
  const out: ChapterRef[] = [];
  for (const mod of ALL_MODULES) {
    for (const ch of mod.chapters) {
      out.push({ module: mod, chapter: ch });
    }
  }
  return out;
}

export function findChapter(moduleSlug: string, chapterId: string): ChapterRef | undefined {
  const mod = ALL_MODULES.find((m) => m.slug === moduleSlug);
  if (!mod) return undefined;
  const ch = mod.chapters.find((c) => c.id === chapterId);
  if (!ch) return undefined;
  return { module: mod, chapter: ch };
}

export function getAdjacentChapters(chapterId: string): {
  prev?: ChapterRef;
  next?: ChapterRef;
} {
  const all = getAllChapters();
  const idx = all.findIndex((x) => x.chapter.id === chapterId);
  if (idx === -1) return {};
  return {
    prev: idx > 0 ? all[idx - 1] : undefined,
    next: idx < all.length - 1 ? all[idx + 1] : undefined,
  };
}

export function getTotalInterviewQuestions(): number {
  return ALL_MODULES.reduce(
    (sum, mod) => sum + mod.chapters.reduce((s, c) => s + c.interviewQuestions.length, 0),
    0
  );
}

export function getAllFlashcards(): Flashcard[] {
  const cards: Flashcard[] = [];
  for (const mod of ALL_MODULES) {
    for (const ch of mod.chapters) {
      for (const f of ch.flashcards) {
        cards.push({
          ...f,
          tag: `M${mod.number}: ${f.tag}`,
        });
      }
    }
  }
  return cards;
}
