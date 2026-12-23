import { expect, test, type Page } from '@playwright/test';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

function parseClock(text: string): number {
  const parts = text.replace('+', '').split(':').map(Number);
  if (parts.length === 2) {
    return (parts[0] ?? 0) * 60 + (parts[1] ?? 0);
  }
  return (parts[0] ?? 0) * 3600 + (parts[1] ?? 0) * 60 + (parts[2] ?? 0);
}

async function openQuestions(page: Page) {
  await page.goto('/#/questions');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Questions' }),
  ).toBeVisible();
  await expect(page.getByText('Loading questions…')).toHaveCount(0);
}

async function addQuestionViaUi(
  page: Page,
  input: { title: string; prompt: string; typeName: string },
) {
  await page.getByRole('button', { name: 'New question' }).click();
  const editor = page.locator('section.panel');
  await expect(
    editor.getByRole('heading', { name: 'Add a question' }),
  ).toBeVisible();
  await editor.getByLabel('Title').fill(input.title);
  await editor.getByLabel('Writing type').selectOption({ label: input.typeName });
  await editor.getByLabel('Prompt').fill(input.prompt);
  await editor.getByRole('button', { name: 'Add question' }).click();
  await expect(editor).toBeHidden();
  await expect(page.getByRole('article', { name: input.title })).toBeVisible();
}

interface StartOptions {
  questionTitle: string;
  mode?: 'Practice' | 'Exam';
  timer?: 'Countdown' | 'Count up';
  minutes?: number;
}

async function startAttempt(page: Page, options: StartOptions) {
  const card = page.getByRole('article', { name: options.questionTitle });
  await card.getByRole('button', { name: 'Start writing' }).click();
  const panel = page.locator('section.start-panel');
  await expect(
    panel.getByRole('heading', { name: 'Start writing' }),
  ).toBeVisible();

  if (options.mode === 'Exam') {
    await panel.getByRole('radio', { name: /^Exam/ }).check();
  }
  if (options.timer === 'Count up') {
    await panel.getByRole('radio', { name: /^Count up/ }).check();
  }
  if (options.minutes !== undefined) {
    await panel.getByLabel('Minutes').fill(String(options.minutes));
  }

  await panel.getByRole('button', { name: 'Start writing' }).click();
  await expect(page).toHaveURL(/#\/write\/[0-9a-f-]+$/);
  await expect(
    page.getByRole('heading', { level: 1, name: options.questionTitle }),
  ).toBeVisible();
}

test.describe('writing workspace', () => {
  test('practice countdown: live count, autosave within 2 seconds, and a timer that survives refresh', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.clock.install({ time: new Date('2026-01-01T10:00:00.000Z') });
    await openQuestions(page);
    await addQuestionViaUi(page, {
      title: 'Practice essay',
      prompt: 'Some people think exams are useful. Discuss both views.',
      typeName: 'Task 2 (essay)',
    });
    await startAttempt(page, { questionTitle: 'Practice essay' });

    const clockLabel = page.locator('.write-clock__label');
    const clockValue = page.locator('.write-clock__value');
    const saveState = page.locator('.save-state');
    const countValue = page.locator('.write-count__value');
    const writing = page.getByRole('textbox', { name: 'Your writing' });
    const notes = page.getByRole('textbox', { name: 'Outline and notes' });

    await expect(page.locator('.write-topbar')).toContainText('Practice');
    await expect(clockLabel).toHaveText('Time left');
    await expect(clockValue).toHaveText('40:00');
    await expect(page.getByText('Some people think exams are useful.', { exact: false })).toBeVisible();
    await expect(countValue).toHaveText('0 / 250 words');
    await expect(page.getByText('Below minimum — you can still submit.')).toBeVisible();
    await expect(writing).toHaveAttribute('spellcheck', 'true');
    await expect(notes).toHaveAttribute('spellcheck', 'true');
    await expect(saveState).toHaveText('Saved');

    // Live count and pending save state.
    await writing.fill('People learn in different ways.');
    await expect(countValue).toHaveText('5 / 250 words');
    await expect(saveState).toHaveText('Saving…');

    // Within 2 seconds the text is saved.
    await page.clock.fastForward(2000);
    await expect(saveState).toHaveText('Saved');

    // Notes autosave as well and are not counted.
    await notes.fill('Intro: both views. Body: reasons. Conclusion: my view.');
    await expect(countValue).toHaveText('5 / 250 words');
    await page.clock.runFor(800);
    await expect(saveState).toHaveText('Saved');

    // The timer is computed from the stored deadline: jump 10 minutes.
    await page.clock.fastForward('10:00');
    const beforeReload = parseClock(await clockValue.innerText());
    expect(beforeReload).toBeGreaterThan(29 * 60);
    expect(beforeReload).toBeLessThanOrEqual(30 * 60);

    // Refresh mid-attempt: text, notes, count and timer all come back.
    await page.reload();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Practice essay' }),
    ).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Your writing' })).toHaveValue(
      'People learn in different ways.',
    );
    await expect(page.getByRole('textbox', { name: 'Outline and notes' })).toHaveValue(
      'Intro: both views. Body: reasons. Conclusion: my view.',
    );
    await expect(countValue).toHaveText('5 / 250 words');
    await expect(clockLabel).toHaveText('Time left');

    const afterReload = parseClock(await clockValue.innerText());
    expect(afterReload).toBeLessThanOrEqual(beforeReload);
    expect(afterReload).toBeGreaterThanOrEqual(beforeReload - 2);

    // Another 10 minutes later the clock moved by 10 minutes, not by 40.
    await page.clock.fastForward('10:00');
    const later = parseClock(await clockValue.innerText());
    expect(later).toBeLessThanOrEqual(afterReload - 600 + 2);
    expect(later).toBeGreaterThanOrEqual(afterReload - 600 - 2);

    // Hiding the tab saves immediately without waiting for the interval.
    await page
      .getByRole('textbox', { name: 'Your writing' })
      .fill('People learn in different ways. Hidden save works.');
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'hidden',
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page.locator('.write-count__value')).toHaveText('8 / 250 words');
    await expect(page.locator('.save-state')).toHaveText('Saved');

    await page.reload();
    await expect(page.getByRole('textbox', { name: 'Your writing' })).toHaveValue(
      'People learn in different ways. Hidden save works.',
    );

    // Layout: question left and editor right on desktop, no sideways overflow.
    const viewport = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.clientWidth);

    expect(errors).toEqual([]);
  });

  test('practice countdown warns at 5 and 1 minutes, pauses and resumes, then shows overtime', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.clock.install({ time: new Date('2026-01-01T10:00:00.000Z') });
    await openQuestions(page);
    await addQuestionViaUi(page, {
      title: 'Overtime essay',
      prompt: 'A practice essay with overtime.',
      typeName: 'Task 2 (essay)',
    });
    await startAttempt(page, { questionTitle: 'Overtime essay' });

    const clockLabel = page.locator('.write-clock__label');
    const clockValue = page.locator('.write-clock__value');
    const warning = page.locator('.write-topbar__warning');
    const writing = page.getByRole('textbox', { name: 'Your writing' });

    await expect(clockValue).toHaveText('40:00');
    await expect(warning).toBeEmpty();

    // 5 minute warning.
    await page.clock.fastForward('35:00');
    await expect(warning).toHaveText('5 minutes left');
    await expect(clockLabel).toHaveText('Time left');

    // 1 minute warning.
    await page.clock.fastForward('04:00');
    await expect(warning).toHaveText('1 minute left');

    // Pause freezes the timer and keeps the text editable.
    await page.getByRole('button', { name: 'Pause timer' }).click();
    await expect(clockLabel).toHaveText('Paused');
    await expect(page.getByRole('button', { name: 'Resume timer' })).toBeVisible();
    const pausedValue = await clockValue.innerText();

    await page.clock.fastForward('10:00');
    await expect(clockValue).toHaveText(pausedValue);
    await expect(warning).toHaveText('1 minute left');
    await expect(writing).toBeEditable();
    await writing.fill('Writing while paused.');
    await expect(page.locator('.write-count__value')).toHaveText('3 / 250 words');

    // Refresh while paused: the draft and frozen timer are still there.
    await page.clock.runFor(800);
    await expect(page.locator('.save-state')).toHaveText('Saved');
    await page.reload();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Overtime essay' }),
    ).toBeVisible();
    await expect(clockLabel).toHaveText('Paused');
    await expect(clockValue).toHaveText(pausedValue);
    await expect(page.getByRole('textbox', { name: 'Your writing' })).toHaveValue(
      'Writing while paused.',
    );

    // Resume: the paused 10 minutes are added to the deadline, so the timer
    // picks up where it stopped; two minutes later practice is in overtime.
    await page.getByRole('button', { name: 'Resume timer' }).click();
    await expect(clockLabel).toHaveText('Time left');
    await page.clock.fastForward('02:00');
    await expect(clockLabel).toHaveText('Overtime');
    await expect(warning).toContainText('Overtime');
    await expect(clockValue).toHaveText(/^\+0[01]:\d\d$/);

    // Overtime never locks in practice mode.
    const writingAfter = page.getByRole('textbox', { name: 'Your writing' });
    await expect(writingAfter).toBeEditable();
    await expect(page.getByRole('button', { name: 'Submit attempt' })).toBeEnabled();
    await writingAfter.fill('Writing while paused. And after zero.');
    await expect(page.locator('.write-count__value')).toHaveText('6 / 250 words');
    await expect(page.getByRole('heading', { name: 'Submitted answer' })).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('exam mode has no pause, turns spellcheck off, and saves and locks at zero', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.clock.install({ time: new Date('2026-01-01T10:00:00.000Z') });
    await openQuestions(page);
    await addQuestionViaUi(page, {
      title: 'Exam essay',
      prompt: 'An exam essay prompt.',
      typeName: 'Task 2 (essay)',
    });
    await startAttempt(page, {
      questionTitle: 'Exam essay',
      mode: 'Exam',
      minutes: 10,
    });

    const clockValue = page.locator('.write-clock__value');
    const warning = page.locator('.write-topbar__warning');
    const writing = page.getByRole('textbox', { name: 'Your writing' });
    const notes = page.getByRole('textbox', { name: 'Outline and notes' });

    await expect(page.locator('.write-topbar')).toContainText('Exam');
    await expect(clockValue).toHaveText('10:00');
    await expect(page.getByRole('button', { name: /pause/i })).toHaveCount(0);
    await expect(writing).toHaveAttribute('spellcheck', 'false');
    await expect(notes).toHaveAttribute('spellcheck', 'false');

    // Typed right before the deadline: the lock must save this text.
    await writing.fill('Exam answer without waiting for autosave.');
    await expect(page.locator('.write-count__value')).toHaveText('6 / 250 words');

    await page.clock.fastForward('05:30');
    await expect(warning).toHaveText('5 minutes left');
    await page.clock.fastForward('03:30');
    await expect(warning).toHaveText('1 minute left');
    await expect(page.getByRole('heading', { name: 'Submitted answer' })).toHaveCount(0);

    // Cross zero: exam saves and locks automatically.
    await page.clock.fastForward('01:05');
    await page.clock.runFor(50);

    await expect(page.getByRole('heading', { name: 'Submitted answer' })).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Exam essay' }),
    ).toBeVisible();
    await expect(page.locator('.submitted-text')).toHaveText(
      'Exam answer without waiting for autosave.',
    );
    await expect(page.locator('textarea')).toHaveCount(0);
    await expect(page.locator('.write-topbar .badge')).toHaveText('Submitted');
    await expect(
      page.getByRole('link', { name: 'Score this attempt' }),
    ).toHaveAttribute('href', /#\/score\/[0-9a-f-]+$/);

    // Locked after a reload too.
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Submitted answer' })).toBeVisible();
    await expect(page.locator('.submitted-text')).toHaveText(
      'Exam answer without waiting for autosave.',
    );
    await expect(page.locator('textarea')).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('count-up practice tracks elapsed time with pause, and Home resumes the saved draft', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.clock.install({ time: new Date('2026-01-01T10:00:00.000Z') });

    // Home empty state before any drafts exist.
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'No drafts yet' })).toBeVisible();

    await openQuestions(page);
    await addQuestionViaUi(page, {
      title: 'Free writing piece',
      prompt: 'Write about a place you remember.',
      typeName: 'Free writing',
    });

    // Choosing count up hides the minutes field.
    const card = page.getByRole('article', { name: 'Free writing piece' });
    await card.getByRole('button', { name: 'Start writing' }).click();
    const panel = page.locator('section.start-panel');
    await expect(panel.getByLabel('Minutes')).toBeVisible();
    await expect(panel.getByLabel('Minutes')).toHaveValue('30');
    await panel.getByRole('radio', { name: /^Count up/ }).check();
    await expect(panel.getByLabel('Minutes')).toHaveCount(0);
    await panel.getByRole('button', { name: 'Start writing' }).click();
    await expect(page).toHaveURL(/#\/write\/[0-9a-f-]+$/);

    const clockLabel = page.locator('.write-clock__label');
    const clockValue = page.locator('.write-clock__value');
    const countValue = page.locator('.write-count__value');
    const writing = page.getByRole('textbox', { name: 'Your writing' });
    const notes = page.getByRole('textbox', { name: 'Outline and notes' });

    await expect(clockLabel).toHaveText('Elapsed');
    await expect(clockValue).toHaveText('00:00');
    await expect(countValue).toHaveText('0 words');
    await expect(page.getByText('Below minimum', { exact: false })).toHaveCount(0);

    await page.clock.fastForward('02:00');
    await expect(clockValue).toHaveText('02:00');

    await writing.fill('Free writing draft text');
    await notes.fill('Ideas: morning pages');
    await expect(countValue).toHaveText('4 words');
    await page.clock.runFor(800);
    await expect(page.locator('.save-state')).toHaveText('Saved');

    // Pause freezes elapsed time; resume continues without counting the pause.
    await page.getByRole('button', { name: 'Pause timer' }).click();
    await expect(clockLabel).toHaveText('Paused');
    const pausedSeconds = parseClock(await clockValue.innerText());
    await page.clock.fastForward('05:00');
    expect(parseClock(await clockValue.innerText())).toBe(pausedSeconds);

    await page.getByRole('button', { name: 'Resume timer' }).click();
    await expect(clockLabel).toHaveText('Elapsed');
    await page.clock.fastForward('01:00');
    const resumedSeconds = parseClock(await clockValue.innerText());
    expect(resumedSeconds).toBeGreaterThanOrEqual(pausedSeconds + 59);
    expect(resumedSeconds).toBeLessThanOrEqual(pausedSeconds + 61);

    // Refresh: text, notes and elapsed time continue from the saved state.
    await page.reload();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Free writing piece' }),
    ).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Your writing' })).toHaveValue('Free writing draft text');
    await expect(page.getByRole('textbox', { name: 'Outline and notes' })).toHaveValue('Ideas: morning pages');
    await expect(countValue).toHaveText('4 words');
    await expect(clockLabel).toHaveText('Elapsed');
    const afterReloadSeconds = parseClock(await clockValue.innerText());
    expect(afterReloadSeconds).toBeGreaterThanOrEqual(resumedSeconds);
    expect(afterReloadSeconds).toBeLessThanOrEqual(resumedSeconds + 2);

    // Home lists the draft and resumes it.
    await page.getByRole('link', { name: 'Writing Lab home' }).click();
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.getByRole('heading', { name: 'Continue a draft' })).toBeVisible();
    const draftItem = page.getByRole('listitem').filter({ hasText: 'Free writing piece' });
    await expect(draftItem).toBeVisible();
    await expect(draftItem).toContainText('Free writing');
    await expect(draftItem).toContainText('Practice');
    await expect(draftItem).toContainText('4 words');

    await draftItem.getByRole('link', { name: 'Resume writing' }).click();
    await expect(page).toHaveURL(/#\/write\/[0-9a-f-]+$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Free writing piece' }),
    ).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Your writing' })).toHaveValue('Free writing draft text');
    await expect(page.getByRole('textbox', { name: 'Outline and notes' })).toHaveValue('Ideas: morning pages');
    await expect(clockLabel).toHaveText('Elapsed');
    await expect(countValue).toHaveText('4 words');

    expect(errors).toEqual([]);
  });

  test('manual submit asks inside the page, locks the text, and keeps it after reload', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.clock.install({ time: new Date('2026-01-01T10:00:00.000Z') });
    await openQuestions(page);
    await addQuestionViaUi(page, {
      title: 'Manual submit essay',
      prompt: 'A prompt for manual submission.',
      typeName: 'Task 2 (essay)',
    });
    await startAttempt(page, {
      questionTitle: 'Manual submit essay',
      minutes: 20,
    });

    const writing = page.getByRole('textbox', { name: 'Your writing' });
    const notes = page.getByRole('textbox', { name: 'Outline and notes' });
    await writing.fill('Manual submit text.');
    await notes.fill('Final notes before submitting.');
    await expect(page.locator('.write-count__value')).toHaveText('3 / 250 words');

    // First confirmation can be dismissed with Keep writing.
    await page.getByRole('button', { name: 'Submit attempt' }).click();
    const confirm = page.getByRole('group', { name: 'Confirm submit' });
    await expect(confirm).toBeVisible();
    await expect(confirm.getByRole('button', { name: 'Keep writing' })).toBeFocused();
    await confirm.getByRole('button', { name: 'Keep writing' }).click();
    await expect(confirm).toHaveCount(0);
    await expect(writing).toBeEditable();
    await expect(writing).toHaveValue('Manual submit text.');

    // Edit again, then submit and lock.
    await writing.fill('Manual submit text. More words.');
    await expect(page.locator('.write-count__value')).toHaveText('5 / 250 words');
    await page.getByRole('button', { name: 'Submit attempt' }).click();
    await page.getByRole('button', { name: 'Submit and lock' }).click();

    await expect(page.getByRole('heading', { name: 'Submitted answer' })).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Manual submit essay' }),
    ).toBeVisible();
    await expect(page.locator('.submitted-text')).toHaveText(
      'Manual submit text. More words.',
    );
    await expect(page.locator('.submitted-notes')).toHaveText(
      'Final notes before submitting.',
    );
    await expect(page.locator('textarea')).toHaveCount(0);
    await expect(page.locator('.write-topbar .badge')).toHaveText('Submitted');

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Submitted answer' })).toBeVisible();
    await expect(page.locator('.submitted-text')).toHaveText(
      'Manual submit text. More words.',
    );
    await expect(page.locator('textarea')).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('an unknown attempt id shows a friendly not-found state', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/#/write/does-not-exist');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Attempt not found' }),
    ).toBeVisible();
    await expect(page.getByText('does not exist in this browser')).toBeVisible();
    await page.getByRole('link', { name: 'Back to questions' }).click();
    await expect(page).toHaveURL(/#\/questions$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Questions' })).toBeVisible();
    expect(errors).toEqual([]);
  });
});
