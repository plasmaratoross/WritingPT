import type { Criterion, Rubric, WritingType } from './models';
import { HALF_BAND_DOWN } from './scoring';

/** Official band descriptors live on ielts.org; the app links there. */
export const IELTS_REFERENCE_URL = 'https://ielts.org/';

export const RUBRIC_IDS = {
  ieltsTask1: 'ielts-task-1',
  ieltsTask2: 'ielts-task-2',
  freeWriting: 'free-writing',
} as const;

export const WRITING_TYPE_IDS = {
  academicTask1: 'ielts-academic-task-1',
  generalTrainingTask1: 'ielts-general-training-task-1',
  task2: 'ielts-task-2',
  freeWriting: 'free-writing',
} as const;

/** Free writing time is chosen by the user; 30 minutes is the pre-filled default. */
export const FREE_WRITING_DEFAULT_MINUTES = 30;

// Original self-check hints written for this app. They are not official
// band descriptors and must not be replaced with copied descriptor text.
const TASK_ACHIEVEMENT: Criterion = {
  id: 'task-achievement',
  name: 'Task Achievement',
  hints: [
    'Covers every key feature of the visual, not just one detail.',
    'Includes a clear overview of the main trends or differences.',
    'Supports the main points with accurate figures from the visual.',
  ],
};

const TASK_RESPONSE: Criterion = {
  id: 'task-response',
  name: 'Task Response',
  hints: [
    'Answers every part of the question directly.',
    'States a clear position and keeps it consistent.',
    'Develops main ideas with relevant reasons or examples.',
  ],
};

const COHERENCE_AND_COHESION: Criterion = {
  id: 'coherence-cohesion',
  name: 'Coherence and Cohesion',
  hints: [
    'Uses paragraphs with one clear central idea in each.',
    'Orders ideas logically from introduction to conclusion.',
    'Links ideas smoothly without repeating the same connectors.',
  ],
};

const LEXICAL_RESOURCE: Criterion = {
  id: 'lexical-resource',
  name: 'Lexical Resource',
  hints: [
    'Chooses words precise enough for the topic.',
    'Shows range, including some natural less common vocabulary.',
    'Keeps spelling and word-formation slips from distracting the reader.',
  ],
};

const GRAMMATICAL_RANGE_AND_ACCURACY: Criterion = {
  id: 'grammatical-range-accuracy',
  name: 'Grammatical Range and Accuracy',
  hints: [
    'Uses a mix of simple and complex sentence structures.',
    'Keeps grammar and punctuation errors from distracting the reader.',
    'Writes sentences the reader can follow without effort.',
  ],
};

const CLARITY: Criterion = {
  id: 'clarity',
  name: 'Clarity',
  hints: [
    'Makes the main point easy to find.',
    'Uses words the reader understands without guessing.',
  ],
};

const ORGANISATION: Criterion = {
  id: 'organisation',
  name: 'Organisation',
  hints: [
    'Groups related ideas in a sensible order.',
    'Connects paragraphs so the piece flows.',
  ],
};

const DEVELOPMENT: Criterion = {
  id: 'development',
  name: 'Development',
  hints: [
    'Gives enough detail to support the main idea.',
    'Stays focused on the purpose of the piece.',
  ],
};

const LANGUAGE: Criterion = {
  id: 'language',
  name: 'Language',
  hints: [
    'Varies sentence length and structure naturally.',
    'Leaves few errors that distract the reader.',
  ],
};

const IELTS_SCALE = {
  scaleMin: 0,
  scaleMax: 9,
  step: 1,
  rounding: HALF_BAND_DOWN,
} as const;

export const BUILT_IN_RUBRICS: readonly Rubric[] = [
  {
    id: RUBRIC_IDS.ieltsTask1,
    name: 'IELTS Task 1 rubric',
    criteria: [
      TASK_ACHIEVEMENT,
      COHERENCE_AND_COHESION,
      LEXICAL_RESOURCE,
      GRAMMATICAL_RANGE_AND_ACCURACY,
    ],
    ...IELTS_SCALE,
  },
  {
    id: RUBRIC_IDS.ieltsTask2,
    name: 'IELTS Task 2 rubric',
    criteria: [
      TASK_RESPONSE,
      COHERENCE_AND_COHESION,
      LEXICAL_RESOURCE,
      GRAMMATICAL_RANGE_AND_ACCURACY,
    ],
    ...IELTS_SCALE,
  },
  {
    id: RUBRIC_IDS.freeWriting,
    name: 'Free writing rubric',
    criteria: [CLARITY, ORGANISATION, DEVELOPMENT, LANGUAGE],
    ...IELTS_SCALE,
  },
];

export const BUILT_IN_WRITING_TYPES: readonly WritingType[] = [
  {
    id: WRITING_TYPE_IDS.academicTask1,
    name: 'Academic Task 1 (describe a visual)',
    defaultMinutes: 20,
    minCount: 150,
    countUnit: 'words',
    rubricId: RUBRIC_IDS.ieltsTask1,
  },
  {
    id: WRITING_TYPE_IDS.generalTrainingTask1,
    name: 'General Training Task 1 (letter)',
    defaultMinutes: 20,
    minCount: 150,
    countUnit: 'words',
    rubricId: RUBRIC_IDS.ieltsTask1,
  },
  {
    id: WRITING_TYPE_IDS.task2,
    name: 'Task 2 (essay)',
    defaultMinutes: 40,
    minCount: 250,
    countUnit: 'words',
    rubricId: RUBRIC_IDS.ieltsTask2,
  },
  {
    id: WRITING_TYPE_IDS.freeWriting,
    name: 'Free writing',
    defaultMinutes: FREE_WRITING_DEFAULT_MINUTES,
    minCount: 0,
    countUnit: 'words',
    rubricId: RUBRIC_IDS.freeWriting,
  },
];
