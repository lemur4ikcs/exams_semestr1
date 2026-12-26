export type SubjectId = 'physics' | 'analytic-geometry' | 'calculus';

export type PhysicsMode = 'notes' | 'cards' | 'cheat' | 'log';
export type GeometryMode = 'theory' | 'trainer' | 'cheat' | 'gaps';
export type CalculusMode = 'theory' | 'trainers' | 'cheat' | 'gaps';

export type SubjectMode = PhysicsMode | GeometryMode | CalculusMode;

export type ThemePreference = 'system' | 'light' | 'dark';

// Physics
export interface PhysicsSection {
  id: string;
  title: string;
}

export interface PhysicsTicket {
  id: number;
  section: string;
  title: string;
  pages: string;
  status: string;
  search: string;
  bodyHtml: string;
  cardQuestionHtml: string;
  cardAnswerHtml: string;
  logHtml: string;
}

export interface PhysicsDataset {
  sections: PhysicsSection[];
  tickets: PhysicsTicket[];
}

// Analytic Geometry
export interface GeometryBlock {
  type: 'def' | 'thm';
  label: string;
  html: string;
  proof?: string;
}

export interface GeometryQuestion {
  id: number;
  section: string;
  aiAdded: boolean;
  title: string;
  blocks: GeometryBlock[];
  diagrams?: string | string[];
  aiSummary?: string;
}

export interface GeometryFlashcard {
  id: number;
  qId: number;
  front: string;
  back: string;
}

export interface GeometryQuizItem {
  range: string;
  q: string;
  options: string[];
  correct: number;
  exp: string;
}

export interface GeometryDataset {
  diagrams: Record<string, string>;
  questions: GeometryQuestion[];
  flashcards: GeometryFlashcard[];
  quiz: GeometryQuizItem[];
}

// Calculus
export interface CalculusBlock {
  type: string;
  label: string;
  html?: string;
  steps?: string[];
}

export interface CalculusTicket {
  id: number;
  pages: string;
  hasPdfNotes: boolean;
  title: string;
  blocks: CalculusBlock[];
}

export interface CalculusCardItem {
  id: string;
  ticketId: number;
  ticketTitle: string;
  label: string;
  promptTag: string;
  prompt: string;
  answerHtml: string;
  proof: { label: string; steps: string[] } | null;
}

export interface CalculusClozeItem {
  id: string;
  ticketId: number;
  label: string;
  template: string;
}

export interface CalculusProofItem {
  id: string;
  ticketId: number;
  label: string;
  ticketTitle: string;
  statementHtml: string;
  steps: string[];
}

export interface CalculusDataset {
  tickets: CalculusTicket[];
  cardItems: CalculusCardItem[];
  clozeItems: CalculusClozeItem[];
  proofItems: CalculusProofItem[];
}

export interface SearchTicketEntry {
  id: string;
  subject: SubjectId;
  ticketId: number;
  title: string;
  subtitle: string;
  searchText: string;
}
