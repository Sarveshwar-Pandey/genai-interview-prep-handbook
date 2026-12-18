export type DifficultyLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';

export type InterviewLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'Senior';

export type CurriculumPhase =
  | 'Foundations'
  | 'ML & Deep Learning'
  | 'LLMs & GenAI Core'
  | 'Agentic & Production AI'
  | 'System Design';

export interface InterviewQuestion {
  id: string;
  level: InterviewLevel;
  question: string;
  directAnswer: string;
  explanation: string;
  codeExample?: string;
  codeLanguage?: string;
  realWorldContext: string;
  followUps: string[];
  commonMistakes: string[];
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  tag: string;
}

export interface Chapter {
  id: string;
  moduleId: string;
  number: string;
  title: string;
  subtitle: string;
  difficulty: DifficultyLevel;
  estimatedMinutes: number;
  prerequisites: string[];
  topicsCovered: string[];
  content: string; // Rich Markdown including Mermaid diagrams, tables, code blocks
  keyConcepts: string[];
  quickRevision: string[];
  commonMistakes: string[];
  realWorldApplications: string[];
  interviewQuestions: InterviewQuestion[];
  quiz: QuizQuestion[];
  flashcards: Flashcard[];
}

export interface Module {
  id: string;
  number: number;
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  phase: CurriculumPhase;
  difficulty: DifficultyLevel;
  estimatedHours: number;
  prerequisites: string[];
  chapters: Chapter[];
}

export interface CodingExample {
  input: string;
  output: string;
  explanation?: string;
}

export interface CodingSolution {
  approach: string;
  code: string;
  timeComplexity: string;
  spaceComplexity: string;
}

export interface CodingProblem {
  id: string;
  number: number;
  title: string;
  category:
    | 'Basic Python'
    | 'Strings'
    | 'Arrays & Lists'
    | 'Dictionaries & Sets'
    | 'Recursion'
    | 'Searching & Sorting'
    | 'Stacks & Queues'
    | 'Linked Lists'
    | 'Trees & Graphs'
    | 'Dynamic Programming'
    | 'OOP & Design'
    | 'File & Async Python'
    | 'Data & ML'
    | 'Embeddings, RAG & Agents';
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  description: string;
  examples: CodingExample[];
  hints: string[];
  bruteForce?: CodingSolution;
  optimal: CodingSolution;
  alternativeApproaches: string[];
  edgeCases: string[];
  followUps: string[];
  aiRelevance: string;
}

export interface ProjectTech {
  name: string;
  role: string;
  justification: string;
}

export interface ProjectStep {
  title: string;
  description: string;
  code?: string;
  language?: string;
}

export interface ProjectSpec {
  id: string;
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced' | 'Senior';
  estimatedHours: number;
  summary: string;
  problemStatement: string;
  requirements: string[];
  architectureMermaid: string;
  techStack: ProjectTech[];
  folderStructure: string;
  implementationSteps: ProjectStep[];
  testingStrategy: string;
  deploymentStrategy: string;
  monitoringStrategy: string;
  improvements: string[];
  challenges: string[];
}

export interface ChecklistItem {
  id: string;
  category: string;
  title: string;
  description: string;
  linkedModuleId?: string;
}
