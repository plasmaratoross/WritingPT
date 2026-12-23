import Dexie from 'dexie';
import {
  WritingLabDatabase,
  addQuestion,
  addRubric,
  addScore,
  addWritingType,
  createAttempt,
  deleteQuestion,
  deleteRubric,
  deleteWritingType,
  getAttempt,
  getQuestion,
  getRubric,
  getWritingType,
  listAttempts,
  listAttemptsByQuestion,
  listQuestions,
  listRubrics,
  listScores,
  listWritingTypes,
  openDatabase,
  submitAttempt,
  updateDraft,
  updateQuestion,
  updateRubric,
  updateWritingType,
} from '../../src/data';
import { isBelowMinimum } from '../../src/domain/count';
import { RUBRIC_IDS, WRITING_TYPE_IDS } from '../../src/domain/presets';
import { rubricOverall } from '../../src/domain/scoring';
import {
  snapshotQuestion,
  snapshotRubric,
  snapshotType,
} from '../../src/domain/snapshots';
import {
  getTimerStatus,
  pauseTimer,
  resumeTimer,
} from '../../src/domain/timer';

interface CheckResult {
  name: string;
  ok: boolean;
  error?: string;
}

declare global {
  interface Window {
    __dataCheckResults?: CheckResult[];
  }
}

const MINUTE = 60_000;

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);
  if (actualJson !== expectedJson) {
    throw new Error(
      `Assertion failed: ${message}. Expected ${expectedJson ?? String(expected)}, received ${actualJson ?? String(actual)}.`,
    );
  }
}

async function assertRejects(
  action: () => Promise<unknown>,
  expectedPart: string,
  message: string,
): Promise<void> {
  let rejected = false;
  try {
    await action();
  } catch (error) {
    rejected = true;
    const text = error instanceof Error ? error.message : String(error);
    if (!text.includes(expectedPart)) {
      throw new Error(
        `${message}: expected an error containing "${expectedPart}", got "${text}".`,
        { cause: error },
      );
    }
  }
  if (!rejected) {
    throw new Error(`${message}: expected the operation to be rejected.`);
  }
}

function uniqueDbName(label: string): string {
  return `writing-lab-test-${label}-${crypto.randomUUID()}`;
}

async function withDatabase(
  label: string,
  run: (database: WritingLabDatabase) => Promise<void>,
): Promise<void> {
  const name = uniqueDbName(label);
  const database = new WritingLabDatabase(name);
  try {
    await openDatabase(database);
    await run(database);
  } finally {
    database.close();
    await Dexie.delete(name);
  }
}

const checks: Array<{ name: string; run: () => Promise<void> }> = [
  {
    name: 'first open seeds the built-in presets and rubrics',
    run: async () => {
      await withDatabase('seed', async (database) => {
        const rubrics = await listRubrics(database);
        const types = await listWritingTypes(database);

        assertEqual(rubrics.length, 3, 'three built-in rubrics');
        assertEqual(types.length, 4, 'four built-in writing types');
        assertEqual(
          types.map((type) => type.name),
          [
            'Academic Task 1 (describe a visual)',
            'Free writing',
            'General Training Task 1 (letter)',
            'Task 2 (essay)',
          ],
          'preset names',
        );

        const academic = types.find(
          (type) => type.id === WRITING_TYPE_IDS.academicTask1,
        );
        assert(academic, 'Academic Task 1 preset exists');
        assertEqual(academic.defaultMinutes, 20, 'Academic Task 1 minutes');
        assertEqual(academic.minCount, 150, 'Academic Task 1 minimum');
        assertEqual(academic.countUnit, 'words', 'Academic Task 1 unit');
        assertEqual(
          academic.rubricId,
          RUBRIC_IDS.ieltsTask1,
          'Academic Task 1 rubric link',
        );

        const task2 = await getWritingType(WRITING_TYPE_IDS.task2, database);
        assert(task2, 'Task 2 preset exists');
        assertEqual(task2.defaultMinutes, 40, 'Task 2 minutes');
        assertEqual(task2.minCount, 250, 'Task 2 minimum');

        const freeWriting = await getWritingType(
          WRITING_TYPE_IDS.freeWriting,
          database,
        );
        assert(freeWriting, 'Free writing preset exists');
        assertEqual(freeWriting.minCount, 0, 'Free writing has no minimum');

        const task1Rubric = await getRubric(RUBRIC_IDS.ieltsTask1, database);
        assert(task1Rubric, 'IELTS Task 1 rubric seeded');
        assertEqual(
          task1Rubric.criteria.map((criterion) => criterion.name),
          [
            'Task Achievement',
            'Coherence and Cohesion',
            'Lexical Resource',
            'Grammatical Range and Accuracy',
          ],
          'IELTS Task 1 criteria',
        );
      });
    },
  },
  {
    name: 'built-in presets are not duplicated when the database is reopened',
    run: async () => {
      const name = uniqueDbName('reopen');
      let database = new WritingLabDatabase(name);
      try {
        await openDatabase(database);
        assertEqual(
          (await listWritingTypes(database)).length,
          4,
          'four types after first open',
        );
        database.close();

        database = new WritingLabDatabase(name);
        await openDatabase(database);
        assertEqual(
          (await listWritingTypes(database)).length,
          4,
          'four types after reopen',
        );
        assertEqual(
          (await listRubrics(database)).length,
          3,
          'three rubrics after reopen',
        );
      } finally {
        database.close();
        await Dexie.delete(name);
      }
    },
  },
  {
    name: 'rubrics and writing types can be added, edited and deleted safely',
    run: async () => {
      await withDatabase('types-rubrics', async (database) => {
        const customRubric = await addRubric(
          {
            name: 'My 5-point rubric',
            criteria: [
              { id: 'clarity', name: 'Clarity', hints: ['Easy to follow.'] },
              { id: 'accuracy', name: 'Accuracy', hints: [] },
            ],
            scaleMin: 1,
            scaleMax: 5,
            step: 0.5,
            rounding: { mode: 'nearest', step: 0.5 },
          },
          database,
        );
        assert(customRubric.id.length > 0, 'rubric gets an id');
        assertEqual(
          (await getRubric(customRubric.id, database))?.name,
          'My 5-point rubric',
          'rubric read back',
        );

        await updateRubric(
          customRubric.id,
          { name: 'Edited rubric' },
          database,
        );
        assertEqual(
          (await getRubric(customRubric.id, database))?.name,
          'Edited rubric',
          'rubric updated',
        );

        const customType = await addWritingType(
          {
            name: 'Custom type',
            defaultMinutes: 15,
            minCount: 80,
            countUnit: 'words',
            rubricId: customRubric.id,
          },
          database,
        );
        assertEqual(
          (await getWritingType(customType.id, database))?.name,
          'Custom type',
          'writing type read back',
        );

        await assertRejects(
          () => deleteRubric(customRubric.id, database),
          'still used',
          'cannot delete a rubric that a writing type uses',
        );

        await updateWritingType(
          customType.id,
          { defaultMinutes: 25 },
          database,
        );
        assertEqual(
          (await getWritingType(customType.id, database))?.defaultMinutes,
          25,
          'writing type updated',
        );

        const question = await addQuestion(
          { typeId: customType.id, title: 'Title', prompt: 'Prompt' },
          1000,
          database,
        );
        await assertRejects(
          () => deleteWritingType(customType.id, database),
          'still used',
          'cannot delete a writing type that a question uses',
        );

        await deleteQuestion(question.id, database);
        await deleteWritingType(customType.id, database);
        assertEqual(
          await getWritingType(customType.id, database),
          undefined,
          'writing type deleted',
        );
        await deleteRubric(customRubric.id, database);
        assertEqual(
          await getRubric(customRubric.id, database),
          undefined,
          'rubric deleted',
        );
        assertEqual(
          (await listWritingTypes(database)).length,
          4,
          'built-in types are untouched',
        );
      });
    },
  },
  {
    name: 'questions, tags and an uploaded image survive closing and reopening',
    run: async () => {
      const name = uniqueDbName('questions');
      let database = new WritingLabDatabase(name);
      try {
        await openDatabase(database);
        const imageBytes = new Uint8Array([
          137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4,
        ]);
        const imageBlob = new Blob([imageBytes], { type: 'image/png' });

        const question = await addQuestion(
          {
            typeId: WRITING_TYPE_IDS.academicTask1,
            title: 'Line graph: coffee sales',
            prompt: 'The graph shows coffee sales in three cities.',
            imageBlob,
            tags: ['chart', 'line graph', 'original'],
          },
          5000,
          database,
        );
        assertEqual(question.createdAt, 5000, 'createdAt set');
        assertEqual(question.updatedAt, 5000, 'updatedAt set');

        const updated = await updateQuestion(
          question.id,
          { title: 'Edited title', tags: ['chart', 'edited'] },
          6000,
          database,
        );
        assertEqual(updated.createdAt, 5000, 'createdAt preserved on edit');
        assertEqual(updated.updatedAt, 6000, 'updatedAt moves on edit');
        assertEqual(updated.title, 'Edited title', 'title updated');
        assert(updated.imageBlob instanceof Blob, 'image kept when not patched');

        const withoutImage = await updateQuestion(
          question.id,
          { imageBlob: null },
          7000,
          database,
        );
        assert(
          withoutImage.imageBlob === undefined,
          'image removed with null patch',
        );

        const restored = await updateQuestion(
          question.id,
          { imageBlob },
          8000,
          database,
        );
        assertEqual(restored.updatedAt, 8000, 'restored image saves');

        database.close();
        database = new WritingLabDatabase(name);
        await openDatabase(database);

        const reloaded = await getQuestion(question.id, database);
        assert(reloaded, 'question survives reopen');
        assertEqual(reloaded.title, 'Edited title', 'edited title survives');
        assertEqual(reloaded.tags, ['chart', 'edited'], 'tags survive');
        assert(reloaded.imageBlob instanceof Blob, 'image Blob survives reopen');
        assertEqual(reloaded.imageBlob.type, 'image/png', 'image type survives');
        assertEqual(
          reloaded.imageBlob.size,
          imageBytes.length,
          'image size survives',
        );
        assertEqual(
          [...new Uint8Array(await reloaded.imageBlob.arrayBuffer())],
          [...imageBytes],
          'image bytes survive',
        );

        const second = await addQuestion(
          {
            typeId: WRITING_TYPE_IDS.task2,
            title: 'Second question',
            prompt: 'Second prompt',
          },
          9000,
          database,
        );
        assertEqual(
          (await listQuestions(database)).map((item) => item.id),
          [second.id, question.id],
          'questions sorted by most recently updated',
        );

        await deleteQuestion(second.id, database);
        assertEqual(
          await getQuestion(second.id, database),
          undefined,
          'question deleted',
        );
        await assertRejects(
          () => updateQuestion('missing', { title: 'x' }, 10_000, database),
          'was not found',
          'editing a missing question fails clearly',
        );
      } finally {
        database.close();
        await Dexie.delete(name);
      }
    },
  },
  {
    name: 'attempts keep snapshots, autosave drafts, lock on submit and support rewrites',
    run: async () => {
      await withDatabase('attempts', async (database) => {
        const task2Type = await getWritingType(WRITING_TYPE_IDS.task2, database);
        assert(task2Type, 'Task 2 preset exists');
        const question = await addQuestion(
          {
            typeId: task2Type.id,
            title: 'Original essay question',
            prompt: 'Original prompt',
            tags: ['education'],
          },
          1000,
          database,
        );

        const first = await createAttempt(
          {
            questionId: question.id,
            questionSnapshot: snapshotQuestion(question),
            typeSnapshot: snapshotType(task2Type),
            mode: 'exam',
            startedAt: 10_000,
            deadlineAt: 10_000 + 40 * MINUTE,
          },
          database,
        );
        assertEqual(first.status, 'draft', 'new attempt is a draft');
        assertEqual(first.text, '', 'new attempt starts empty');
        assertEqual(first.notes, '', 'new attempt has no notes');
        assertEqual(first.count, 0, 'new attempt count starts at 0');
        assertEqual(first.parentAttemptId, undefined, 'no parent on first attempt');

        const saved = await updateDraft(
          first.id,
          {
            text: 'Some draft text',
            notes: 'Plan: intro, body, conclusion',
            count: 3,
            pausedAt: 20_000,
          },
          database,
        );
        assertEqual(saved.text, 'Some draft text', 'draft text saved');
        assertEqual(saved.count, 3, 'draft count saved');
        assertEqual(saved.pausedAt, 20_000, 'pausedAt saved');

        const cleared = await updateDraft(
          first.id,
          {
            pausedAt: null,
            deadlineAt: (first.deadlineAt ?? 0) + 5000,
          },
          database,
        );
        assert(cleared.pausedAt === undefined, 'pause cleared');
        assertEqual(
          cleared.deadlineAt,
          (first.deadlineAt ?? 0) + 5000,
          'deadline shifted',
        );

        // Simultaneous autosave and timer/notes patches are merged, not lost.
        await Promise.all([
          updateDraft(
            first.id,
            { text: 'Parallel autosave text', count: 3 },
            database,
          ),
          updateDraft(first.id, { notes: 'Parallel notes' }, database),
        ]);
        const merged = await getAttempt(first.id, database);
        assertEqual(
          merged?.text,
          'Parallel autosave text',
          'concurrent text update kept',
        );
        assertEqual(merged?.notes, 'Parallel notes', 'concurrent notes update kept');

        // Editing the live question and writing type must not touch the attempt.
        await updateQuestion(
          question.id,
          {
            title: 'Edited question title',
            prompt: 'Edited prompt',
            tags: ['changed'],
          },
          30_000,
          database,
        );
        await updateWritingType(
          task2Type.id,
          { name: 'Edited type name', minCount: 999 },
          database,
        );

        const unchanged = await getAttempt(first.id, database);
        assert(unchanged, 'attempt exists');
        assertEqual(
          unchanged.questionSnapshot.title,
          'Original essay question',
          'question snapshot title unchanged',
        );
        assertEqual(
          unchanged.questionSnapshot.prompt,
          'Original prompt',
          'question snapshot prompt unchanged',
        );
        assertEqual(
          unchanged.questionSnapshot.tags,
          ['education'],
          'question snapshot tags unchanged',
        );
        assertEqual(
          unchanged.typeSnapshot.name,
          'Task 2 (essay)',
          'type snapshot name unchanged',
        );
        assertEqual(
          unchanged.typeSnapshot.minCount,
          250,
          'type snapshot minimum unchanged',
        );

        // Under the minimum is a warning only: submission still succeeds.
        const short = await updateDraft(
          first.id,
          { text: 'Too short.', count: 2 },
          database,
        );
        assert(
          isBelowMinimum(short.count, short.typeSnapshot.minCount),
          'draft is below the minimum',
        );
        const submitted = await submitAttempt(first.id, 50_000, database);
        assertEqual(submitted.status, 'submitted', 'status becomes submitted');
        assertEqual(submitted.submittedAt, 50_000, 'submittedAt saved');
        assertEqual(submitted.text, 'Too short.', 'short text submitted');

        // Submitted text is immutable.
        await assertRejects(
          () => updateDraft(first.id, { text: 'Changed after submit' }, database),
          'locked',
          'submitted attempts reject edits',
        );
        await assertRejects(
          () => submitAttempt(first.id, 60_000, database),
          'already submitted',
          'an attempt cannot be submitted twice',
        );
        const after = await getAttempt(first.id, database);
        assertEqual(after?.text, 'Too short.', 'submitted text stayed the same');
        assertEqual(after?.submittedAt, 50_000, 'submittedAt stayed the same');

        // Rewriting creates a new draft linked to the old attempt.
        const editedQuestion = await getQuestion(question.id, database);
        const editedType = await getWritingType(task2Type.id, database);
        assert(editedQuestion, 'edited question exists');
        assert(editedType, 'edited type exists');

        const rewrite = await createAttempt(
          {
            questionId: question.id,
            parentAttemptId: first.id,
            questionSnapshot: snapshotQuestion(editedQuestion),
            typeSnapshot: snapshotType(editedType),
            mode: 'practice',
            startedAt: 70_000,
          },
          database,
        );
        assertEqual(rewrite.parentAttemptId, first.id, 'rewrite links to parent');
        assertEqual(rewrite.status, 'draft', 'rewrite starts as a draft');
        assertEqual(
          rewrite.questionSnapshot.title,
          'Edited question title',
          'rewrite captures the current question',
        );

        const forQuestion = await listAttemptsByQuestion(question.id, database);
        assertEqual(
          forQuestion.map((attempt) => attempt.id),
          [rewrite.id, first.id],
          'one question holds both attempts, newest first',
        );

        const firstAgain = await getAttempt(first.id, database);
        assertEqual(
          firstAgain?.questionSnapshot.title,
          'Original essay question',
          'first attempt snapshot is still the original',
        );

        const all = await listAttempts(database);
        assertEqual(
          all.map((attempt) => attempt.id),
          [rewrite.id, first.id],
          'all attempts listed newest first',
        );
      });
    },
  },
  {
    name: 'scores are append-only, keep rubric snapshots and allow re-scoring',
    run: async () => {
      await withDatabase('scores', async (database) => {
        const rubric = await getRubric(RUBRIC_IDS.ieltsTask2, database);
        assert(rubric, 'IELTS Task 2 rubric is seeded');
        const type = await getWritingType(WRITING_TYPE_IDS.task2, database);
        assert(type, 'Task 2 preset is seeded');
        const question = await addQuestion(
          { typeId: type.id, title: 'Question', prompt: 'Prompt' },
          1000,
          database,
        );
        const attempt = await createAttempt(
          {
            questionId: question.id,
            questionSnapshot: snapshotQuestion(question),
            typeSnapshot: snapshotType(type),
            mode: 'practice',
            startedAt: 2000,
          },
          database,
        );

        const firstValues = {
          'task-response': 7,
          'coherence-cohesion': 6,
          'lexical-resource': 6,
          'grammatical-range-accuracy': 6,
        };
        const firstOverall = rubricOverall(rubric, firstValues);
        assertEqual(firstOverall, 6, 'first rubric result is 6.0');
        const firstScore = await addScore(
          {
            attemptId: attempt.id,
            rubricSnapshot: snapshotRubric(rubric),
            values: firstValues,
            overall: firstOverall,
            comments: {
              'task-response': 'Clear position, but one idea is undeveloped.',
            },
            errorTags: ['cohesion'],
            createdAt: 3000,
          },
          database,
        );

        await assertRejects(
          () =>
            addScore(
              {
                attemptId: attempt.id,
                rubricSnapshot: snapshotRubric(rubric),
                values: firstValues,
                overall: 7.5,
                comments: {},
                errorTags: [],
                createdAt: 3500,
              },
              database,
            ),
          'does not match',
          'an overall that disagrees with the rubric is rejected',
        );

        // Edit the live rubric after the first score was saved.
        const editedCriteria = rubric.criteria.map((criterion) =>
          criterion.id === 'task-response'
            ? {
                ...criterion,
                name: 'Task Response (edited)',
                hints: ['Edited hint'],
              }
            : criterion,
        );
        await updateRubric(
          rubric.id,
          {
            name: 'IELTS Task 2 rubric (edited)',
            criteria: editedCriteria,
            rounding: { mode: 'down', step: 1 },
          },
          database,
        );
        const editedRubric = await getRubric(rubric.id, database);
        assert(editedRubric, 'rubric was edited');

        const secondValues = {
          'task-response': 7,
          'coherence-cohesion': 7,
          'lexical-resource': 6,
          'grammatical-range-accuracy': 7,
        };
        const secondOverall = rubricOverall(editedRubric, secondValues);
        assertEqual(
          secondOverall,
          6,
          'edited rubric rounds its own way (whole band)',
        );
        const secondScore = await addScore(
          {
            attemptId: attempt.id,
            rubricSnapshot: snapshotRubric(editedRubric),
            values: secondValues,
            overall: secondOverall,
            comments: { 'task-response': 'Now with a full example.' },
            errorTags: [],
            createdAt: 4000,
          },
          database,
        );

        const scores = await listScores(attempt.id, database);
        assertEqual(
          scores.map((score) => score.id),
          [firstScore.id, secondScore.id],
          'one attempt holds two scores, oldest first',
        );

        const firstReloaded = scores[0];
        assert(firstReloaded, 'first score exists');
        assertEqual(
          firstReloaded.rubricSnapshot.name,
          'IELTS Task 2 rubric',
          'first score keeps the old rubric name',
        );
        assertEqual(
          firstReloaded.rubricSnapshot.rounding.step,
          0.5,
          'first score keeps the old rounding',
        );
        assertEqual(
          firstReloaded.rubricSnapshot.criteria[0]?.name,
          'Task Response',
          'first score keeps the old criterion name',
        );
        assertEqual(
          rubricOverall(firstReloaded.rubricSnapshot, firstReloaded.values),
          6,
          'old score still computes 6.0 from its snapshot',
        );
        assertEqual(
          firstReloaded.comments['task-response'],
          'Clear position, but one idea is undeveloped.',
          'evidence notes are kept per criterion',
        );
        assertEqual(firstReloaded.errorTags, ['cohesion'], 'error tags kept');

        const secondReloaded = scores[1];
        assert(secondReloaded, 'second score exists');
        assertEqual(
          secondReloaded.rubricSnapshot.rounding.step,
          1,
          'second score uses the edited rubric rounding',
        );
        assertEqual(secondReloaded.overall, 6, 'second overall stored');

        await assertRejects(
          () => addScore({ ...firstScore }, database),
          '',
          'adding a duplicate score id is rejected',
        );
        const afterDuplicate = await listScores(attempt.id, database);
        assertEqual(afterDuplicate.length, 2, 'still exactly two scores');
        assertEqual(afterDuplicate[0]?.overall, 6, 'first score was not overwritten');
        assertEqual(
          (await listScores('other-attempt', database)).length,
          0,
          'no scores leak to another attempt',
        );
      });
    },
  },
  {
    name: 'persisted timer fields drive pause, resume, exam lock and practice overtime',
    run: async () => {
      await withDatabase('timer', async (database) => {
        const type = await getWritingType(WRITING_TYPE_IDS.task2, database);
        assert(type, 'Task 2 preset exists');
        const question = await addQuestion(
          { typeId: type.id, title: 'Timed question', prompt: 'Prompt' },
          1000,
          database,
        );

        const startedAt = 100_000;
        const attempt = await createAttempt(
          {
            questionId: question.id,
            questionSnapshot: snapshotQuestion(question),
            typeSnapshot: snapshotType(type),
            mode: 'practice',
            startedAt,
            deadlineAt: startedAt + 40 * MINUTE,
          },
          database,
        );

        const pausedTimer = pauseTimer(attempt, startedAt + 10 * MINUTE);
        const savedPause = await updateDraft(
          attempt.id,
          { pausedAt: pausedTimer.pausedAt ?? null },
          database,
        );
        const duringPause = getTimerStatus(savedPause, startedAt + 15 * MINUTE);
        assertEqual(duringPause.paused, true, 'pause is persisted');
        assertEqual(duringPause.remainingMs, 30 * MINUTE, 'time frozen while paused');

        const resumedTimer = resumeTimer(savedPause, startedAt + 15 * MINUTE);
        const savedResume = await updateDraft(
          attempt.id,
          {
            pausedAt: null,
            deadlineAt: resumedTimer.deadlineAt ?? null,
          },
          database,
        );
        assertEqual(
          savedResume.deadlineAt,
          startedAt + 45 * MINUTE,
          'deadline shifted by the 5 minute pause',
        );
        assertEqual(
          getTimerStatus(savedResume, startedAt + 20 * MINUTE).remainingMs,
          25 * MINUTE,
          'remaining time after resume',
        );
        assertEqual(
          getTimerStatus(savedResume, startedAt + 50 * MINUTE).isOvertime,
          true,
          'practice shows overtime after the deadline',
        );

        const exam = await createAttempt(
          {
            questionId: question.id,
            questionSnapshot: snapshotQuestion(question),
            typeSnapshot: snapshotType(type),
            mode: 'exam',
            startedAt,
            deadlineAt: startedAt + 40 * MINUTE,
          },
          database,
        );
        assertEqual(
          getTimerStatus(exam, startedAt + 39 * MINUTE).locked,
          false,
          'exam is not locked before the deadline',
        );
        assertEqual(
          getTimerStatus(exam, startedAt + 40 * MINUTE).locked,
          true,
          'exam locks at zero',
        );
        assertEqual(
          getTimerStatus(exam, startedAt + 41 * MINUTE).overtimeMs,
          0,
          'exam has no overtime',
        );
      });
    },
  },
];

async function run(): Promise<void> {
  const results: CheckResult[] = [];
  for (const check of checks) {
    try {
      await check.run();
      results.push({ name: check.name, ok: true });
    } catch (error) {
      results.push({
        name: check.name,
        ok: false,
        error: error instanceof Error ? (error.stack ?? error.message) : String(error),
      });
    }
  }

  window.__dataCheckResults = results;
  const passed = results.filter((result) => result.ok).length;
  document.body.dataset['status'] = passed === results.length ? 'passed' : 'failed';
  const output = document.getElementById('output');
  if (output) {
    output.textContent = results
      .map((result) =>
        result.ok ? `PASS ${result.name}` : `FAIL ${result.name}\n${result.error ?? ''}`,
      )
      .join('\n');
  }
}

void run();
