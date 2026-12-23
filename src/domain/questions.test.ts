import { describe, expect, it } from 'vitest';
import type { Question } from './models';
import {
  MAX_QUESTION_IMAGE_BYTES,
  draftFromForm,
  filterQuestions,
  formatTags,
  hasFormErrors,
  parseTags,
  validateQuestionForm,
  validateQuestionImage,
} from './questions';

function makeQuestion(overrides: Partial<Question> & Pick<Question, 'id'>): Question {
  return {
    typeId: 'ielts-task-2',
    title: 'Some title',
    prompt: 'Some prompt',
    tags: [],
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  };
}

const QUESTIONS: Question[] = [
  makeQuestion({
    id: 'q1',
    typeId: 'ielts-academic-task-1',
    title: 'Coffee sales line graph',
    prompt: 'The graph shows coffee sales in three cities between 2010 and 2020.',
    tags: ['chart', 'line graph'],
  }),
  makeQuestion({
    id: 'q2',
    typeId: 'ielts-task-2',
    title: 'University education should be free',
    prompt: 'Some people believe university education should be free for everyone. Discuss both views.',
    tags: ['education', 'opinion'],
  }),
  makeQuestion({
    id: 'q3',
    typeId: 'ielts-general-training-task-1',
    title: 'Letter to a neighbour about noise',
    prompt: 'Write a letter to your neighbour complaining about late-night noise.',
    tags: ['letter', 'Tiếng Việt'],
  }),
];

describe('parseTags', () => {
  it('splits on commas, trims and drops empty entries', () => {
    expect(parseTags(' chart , line graph ,,  ')).toEqual(['chart', 'line graph']);
  });

  it('deduplicates tags ignoring case and collapses inner spaces', () => {
    expect(parseTags('Chart, chart,  CHART , line   graph')).toEqual([
      'Chart',
      'line graph',
    ]);
  });

  it('returns an empty list for empty input', () => {
    expect(parseTags('')).toEqual([]);
    expect(parseTags(' , , ')).toEqual([]);
  });

  it('formats tags back into an editable list', () => {
    expect(formatTags(['chart', 'line graph'])).toBe('chart, line graph');
    expect(formatTags([])).toBe('');
  });
});

describe('filterQuestions', () => {
  it('returns everything with no filters', () => {
    expect(filterQuestions(QUESTIONS).map((q) => q.id)).toEqual(['q1', 'q2', 'q3']);
  });

  it('matches words in the title, prompt or tags, ignoring case', () => {
    expect(filterQuestions(QUESTIONS, { query: 'COFFEE' }).map((q) => q.id)).toEqual(['q1']);
    expect(filterQuestions(QUESTIONS, { query: 'neighbour' }).map((q) => q.id)).toEqual(['q3']);
    expect(filterQuestions(QUESTIONS, { query: 'opinion' }).map((q) => q.id)).toEqual(['q2']);
  });

  it('requires every search token to match', () => {
    expect(filterQuestions(QUESTIONS, { query: 'coffee cities' }).map((q) => q.id)).toEqual(['q1']);
    expect(filterQuestions(QUESTIONS, { query: 'coffee education' })).toEqual([]);
  });

  it('ignores accents and letter case when searching Vietnamese', () => {
    expect(filterQuestions(QUESTIONS, { query: 'tieng viet' }).map((q) => q.id)).toEqual(['q3']);
    expect(filterQuestions(QUESTIONS, { query: 'TIẾNG' }).map((q) => q.id)).toEqual(['q3']);
  });

  it('filters by writing type and combines it with the search', () => {
    expect(
      filterQuestions(QUESTIONS, { typeId: 'ielts-task-2' }).map((q) => q.id),
    ).toEqual(['q2']);
    expect(
      filterQuestions(QUESTIONS, { typeId: 'ielts-task-2', query: 'coffee' }),
    ).toEqual([]);
    expect(
      filterQuestions(QUESTIONS, { typeId: '', query: ' ' }).map((q) => q.id),
    ).toEqual(['q1', 'q2', 'q3']);
  });
});

describe('validateQuestionForm and draftFromForm', () => {
  const types = [{ id: 'ielts-task-2' }, { id: 'ielts-academic-task-1' }];

  it('requires a title, prompt and known writing type', () => {
    const errors = validateQuestionForm(
      { title: '  ', prompt: '', typeId: 'missing', tags: '' },
      types,
    );
    expect(errors).toEqual({
      title: 'Enter a title.',
      prompt: 'Enter the question prompt.',
      typeId: 'Choose a writing type.',
    });
    expect(hasFormErrors(errors)).toBe(true);
  });

  it('accepts a filled form', () => {
    const errors = validateQuestionForm(
      { title: 'A title', prompt: 'A prompt', typeId: 'ielts-task-2', tags: '' },
      types,
    );
    expect(errors).toEqual({});
    expect(hasFormErrors(errors)).toBe(false);
  });

  it('trims text and parses tags into the saved draft', () => {
    expect(
      draftFromForm({
        title: '  My title  ',
        prompt: '  My prompt\nwith two lines  ',
        typeId: 'ielts-task-2',
        tags: ' opinion, Education, opinion ',
      }),
    ).toEqual({
      title: 'My title',
      prompt: 'My prompt\nwith two lines',
      typeId: 'ielts-task-2',
      tags: ['opinion', 'Education'],
    });
  });
});

describe('validateQuestionImage', () => {
  it('accepts a normal image', () => {
    expect(validateQuestionImage({ type: 'image/png', size: 1024 })).toBeNull();
    expect(
      validateQuestionImage({ type: 'image/jpeg', size: MAX_QUESTION_IMAGE_BYTES }),
    ).toBeNull();
  });

  it('rejects non-images, empty files and oversized images', () => {
    expect(validateQuestionImage({ type: 'text/plain', size: 10 })).toBe(
      'Choose an image file.',
    );
    expect(validateQuestionImage({ type: 'image/png', size: 0 })).toBe(
      'That image file is empty.',
    );
    expect(
      validateQuestionImage({ type: 'image/png', size: MAX_QUESTION_IMAGE_BYTES + 1 }),
    ).toBe('Choose an image of 5 MB or smaller.');
  });
});
