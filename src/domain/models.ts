/** All timestamps are milliseconds since the Unix epoch. */
export type Timestamp = number;

export type CountUnit = 'words' | 'characters';
export type AttemptMode = 'practice' | 'exam';
export type AttemptStatus = 'draft' | 'submitted';

export type RoundingMode = 'down' | 'nearest';

/** Configurable rounding rule used by scoring (for example down to 0.5). */
export interface RoundingRule {
  mode: RoundingMode;
  step: number;
}

export interface Criterion {
  id: string;
  name: string;
  /** Short original self-check hints; never copied from official band descriptors. */
  hints: string[];
}

export interface Rubric {
  id: string;
  name: string;
  criteria: Criterion[];
  scaleMin: number;
  scaleMax: number;
  step: number;
  rounding: RoundingRule;
}

export interface WritingType {
  id: string;
  name: string;
  defaultMinutes: number;
  minCount: number;
  countUnit: CountUnit;
  rubricId: string;
}

export interface Question {
  id: string;
  typeId: string;
  title: string;
  prompt: string;
  imageBlob?: Blob;
  tags: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** Copy of the question stored on an attempt so later edits cannot change it. */
export interface QuestionSnapshot {
  title: string;
  prompt: string;
  imageBlob?: Blob;
  tags: string[];
}

/** Copy of the writing type stored on an attempt. */
export type TypeSnapshot = WritingType;

export interface Attempt {
  id: string;
  questionId: string;
  questionSnapshot: QuestionSnapshot;
  typeSnapshot: TypeSnapshot;
  parentAttemptId?: string;
  mode: AttemptMode;
  status: AttemptStatus;
  text: string;
  notes: string;
  count: number;
  startedAt: Timestamp;
  deadlineAt?: Timestamp;
  pausedAt?: Timestamp;
  submittedAt?: Timestamp;
}

export interface Score {
  id: string;
  attemptId: string;
  rubricSnapshot: Rubric;
  /** Band per criterion, keyed by criterion id. */
  values: Record<string, number>;
  /** App estimate for the whole attempt. */
  overall: number;
  /** Notes and evidence per criterion, keyed by criterion id. */
  comments: Record<string, string>;
  errorTags: string[];
  createdAt: Timestamp;
}
