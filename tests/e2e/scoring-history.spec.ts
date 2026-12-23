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

async function openQuestions(page: Page) {
  await page.goto('/#/questions');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Questions' }),
  ).toBeVisible();
  await expect(page.getByText('Loading questions…')).toHaveCount(0);
}

async function addQuestionViaUi(
  page: Page,
  input: { title: string; prompt: string; typeName: string; tags?: string },
) {
  await page.getByRole('button', { name: 'New question' }).click();
  const editor = page.locator('section.panel');
  await expect(
    editor.getByRole('heading', { name: 'Add a question' }),
  ).toBeVisible();
  await editor.getByLabel('Title').fill(input.title);
  await editor.getByLabel('Writing type').selectOption({ label: input.typeName });
  if (input.tags !== undefined) {
    await editor.getByLabel('Tags').fill(input.tags);
  }
  await editor.getByLabel('Prompt').fill(input.prompt);
  await editor.getByRole('button', { name: 'Add question' }).click();
  await expect(editor).toBeHidden();
  await expect(page.getByRole('article', { name: input.title })).toBeVisible();
}

async function startAttempt(
  page: Page,
  options: { questionTitle: string; minutes?: number },
) {
  const card = page.getByRole('article', { name: options.questionTitle });
  await card.getByRole('button', { name: 'Start writing' }).click();
  const panel = page.locator('section.start-panel');
  await expect(
    panel.getByRole('heading', { name: 'Start writing' }),
  ).toBeVisible();
  if (options.minutes !== undefined) {
    await panel.getByLabel('Minutes').fill(String(options.minutes));
  }
  await panel.getByRole('button', { name: 'Start writing' }).click();
  await expect(page).toHaveURL(/#\/write\/[0-9a-f-]+$/);
  await expect(
    page.getByRole('heading', { level: 1, name: options.questionTitle }),
  ).toBeVisible();
}

async function writeAndSubmit(page: Page, text: string) {
  await page.getByRole('textbox', { name: 'Your writing' }).fill(text);
  await page.getByRole('button', { name: 'Submit attempt' }).click();
  await page.getByRole('button', { name: 'Submit and lock' }).click();
  await expect(page.getByRole('heading', { name: 'Submitted answer' })).toBeVisible();
}

async function chooseBand(page: Page, criterion: string, band: number) {
  const group = page.getByRole('group', { name: criterion, exact: true });
  await group.getByLabel('Band').selectOption(String(band));
}

async function goToHistory(page: Page) {
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'History' }).click();
  await expect(page).toHaveURL(/#\/history$/);
  await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
  await expect(page.getByText('Loading attempts…')).toHaveCount(0);
}

test.describe('self-scoring and history', () => {
  test('scores a submitted attempt, keeps old scores when re-scoring, and labels overalls as an app estimate', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openQuestions(page);
    await addQuestionViaUi(page, {
      title: 'Scoring essay',
      prompt: 'Some people think exams are useful. Discuss both views.',
      typeName: 'Task 2 (essay)',
    });
    await startAttempt(page, { questionTitle: 'Scoring essay', minutes: 20 });
    await writeAndSubmit(
      page,
      'Exams measure knowledge, but they can reward memorisation over understanding.',
    );

    await page.getByRole('link', { name: 'Score this attempt' }).click();
    await expect(page).toHaveURL(/#\/score\/[0-9a-f-]+$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Scoring essay' }),
    ).toBeVisible();

    // Text is read-only beside the rubric; no textarea holds the answer.
    await expect(page.getByRole('heading', { name: 'Submitted text' })).toBeVisible();
    await expect(
      page.locator('.score-answer .submitted-text'),
    ).toHaveText(
      'Exams measure knowledge, but they can reward memorisation over understanding.',
    );
    await expect(page.locator('.score-answer textarea')).toHaveCount(0);

    // IELTS rubric: criteria, original checklist hints and ielts.org link.
    await expect(page.getByRole('heading', { name: 'IELTS Task 2 rubric' })).toBeVisible();
    for (const name of [
      'Task Response',
      'Coherence and Cohesion',
      'Lexical Resource',
      'Grammatical Range and Accuracy',
    ]) {
      await expect(
        page.getByRole('group', { name, exact: true }),
      ).toBeVisible();
    }
    await expect(
      page
        .getByRole('list', { name: 'Task Response checklist' })
        .getByRole('listitem'),
    ).not.toHaveCount(0);
    const reference = page.getByRole('link', { name: 'ielts.org' });
    await expect(reference).toHaveAttribute('href', 'https://ielts.org/');
    await expect(reference).toHaveAttribute('target', '_blank');
    await expect(page.getByText('No scores yet', { exact: false })).toBeVisible();

    // Saving with missing bands is refused with a helpful message.
    await page.getByRole('button', { name: 'Save score' }).click();
    await expect(
      page.getByText('Choose a band for every criterion before saving.'),
    ).toBeVisible();
    await expect(page.locator('.score-preview__value')).toHaveText('—');

    // First score: 7, 6, 6, 6 -> 6.0 (app estimate).
    await chooseBand(page, 'Task Response', 7);
    await chooseBand(page, 'Coherence and Cohesion', 6);
    await chooseBand(page, 'Lexical Resource', 6);
    await chooseBand(page, 'Grammatical Range and Accuracy', 6);
    await expect(page.locator('.score-preview')).toContainText('App estimate');
    await expect(page.locator('.score-preview__value')).toHaveText('6.0');

    await page
      .getByRole('group', { name: 'Task Response', exact: true })
      .getByLabel('Notes and evidence')
      .fill('Clear position, but one idea is undeveloped.');
    await page
      .getByRole('group', { name: 'Coherence and Cohesion', exact: true })
      .getByLabel('Notes and evidence')
      .fill('Paragraphs are clear; one link is missing.');
    await page.getByLabel('Error tags (optional)').fill('cohesion, article');
    await page.getByRole('button', { name: 'Save score' }).click();
    await expect(page.getByText('Score saved. App estimate: 6.0.')).toBeVisible();

    const scoreCards = page.locator('.score-card');
    await expect(scoreCards).toHaveCount(1);
    await expect(scoreCards.first()).toContainText('Score 1');
    await expect(scoreCards.first()).toContainText('6.0');
    await expect(scoreCards.first()).toContainText('App estimate');
    await expect(scoreCards.first()).toContainText(
      'Clear position, but one idea is undeveloped.',
    );
    await expect(scoreCards.first()).toContainText('Paragraphs are clear; one link is missing.');
    await expect(
      scoreCards.first().getByRole('list', { name: 'Error tags' }).getByRole('listitem'),
    ).toHaveText(['cohesion', 'article']);
    // The form resets for the next score.
    await expect(
      page
        .getByRole('group', { name: 'Task Response', exact: true })
        .getByLabel('Band'),
    ).toHaveValue('');

    // Second score of the same attempt: 7, 6, 6, 7 -> 6.5. Old score stays.
    await chooseBand(page, 'Task Response', 7);
    await chooseBand(page, 'Coherence and Cohesion', 6);
    await chooseBand(page, 'Lexical Resource', 6);
    await chooseBand(page, 'Grammatical Range and Accuracy', 7);
    await expect(page.locator('.score-preview__value')).toHaveText('6.5');
    await page.getByRole('button', { name: 'Save another score' }).click();
    await expect(page.getByText('Score saved. App estimate: 6.5.')).toBeVisible();

    await expect(scoreCards).toHaveCount(2);
    await expect(scoreCards.nth(0)).toContainText('Score 2');
    await expect(scoreCards.nth(0)).toContainText('6.5');
    await expect(scoreCards.nth(1)).toContainText('Score 1');
    await expect(scoreCards.nth(1)).toContainText('6.0');
    await expect(scoreCards.nth(1)).toContainText(
      'Clear position, but one idea is undeveloped.',
    );

    // Both scores survive a reload (append-only, newest first).
    await page.reload();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Scoring essay' }),
    ).toBeVisible();
    await expect(page.locator('.score-card')).toHaveCount(2);
    await expect(page.locator('.score-card').nth(0)).toContainText('6.5');
    await expect(page.locator('.score-card').nth(1)).toContainText('6.0');
    await expect(page.locator('.score-card').nth(1)).toContainText(
      'Clear position, but one idea is undeveloped.',
    );

    const viewport = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.clientWidth);

    expect(errors).toEqual([]);
  });

  test('history lists attempts, filters them, compares two attempts of one question and starts a linked rewrite', async ({
    page,
  }) => {
    const errors = collectErrors(page);

    // Empty history state first.
    await page.goto('/#/history');
    await expect(
      page.getByRole('heading', { name: 'No submitted attempts yet' }),
    ).toBeVisible();

    await openQuestions(page);
    await addQuestionViaUi(page, {
      title: 'History essay',
      prompt: 'Should public transport be free? Give your opinion.',
      typeName: 'Task 2 (essay)',
      tags: 'opinion, transport',
    });

    // First attempt, written, submitted and scored 7,6,6,6 -> 6.0.
    await startAttempt(page, { questionTitle: 'History essay', minutes: 20 });
    await writeAndSubmit(page, 'First attempt text.');
    await goToHistory(page);
    await expect(page.locator('.history-card')).toHaveCount(1);
    await expect(page.locator('.toolbar__count')).toHaveText('1 attempt');
    const firstCard = page.locator('.history-card').first();
    await expect(firstCard).toContainText('Not scored yet');
    await expect(firstCard).toContainText('0 scores');
    await firstCard.getByRole('link', { name: 'Score attempt' }).click();
    await expect(page).toHaveURL(/#\/score\/[0-9a-f-]+$/);
    await chooseBand(page, 'Task Response', 7);
    await chooseBand(page, 'Coherence and Cohesion', 6);
    await chooseBand(page, 'Lexical Resource', 6);
    await chooseBand(page, 'Grammatical Range and Accuracy', 6);
    await page.getByRole('button', { name: 'Save score' }).click();
    await expect(page.getByText('Score saved. App estimate: 6.0.')).toBeVisible();

    // History now shows the score.
    await goToHistory(page);
    await expect(page.locator('.history-card').first()).toContainText('6.0');
    await expect(page.locator('.history-card').first()).toContainText('1 score');
    await expect(
      page.locator('.history-card').first().getByRole('link', { name: 'Score again' }),
    ).toBeVisible();

    // Rewrite starts a new attempt linked to the old one.
    await page.locator('.history-card').first().getByRole('button', { name: 'Rewrite' }).click();
    const rewritePanel = page.locator('section.start-panel');
    await expect(
      rewritePanel.getByRole('heading', { name: 'Start a rewrite' }),
    ).toBeVisible();
    await rewritePanel.getByLabel('Minutes').fill('10');
    await rewritePanel.getByRole('button', { name: 'Start rewrite' }).click();
    await expect(page).toHaveURL(/#\/write\/[0-9a-f-]+$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'History essay' }),
    ).toBeVisible();
    await expect(page.getByText('Should public transport be free?')).toBeVisible();
    await writeAndSubmit(page, 'Second attempt text with more detail and examples.');

    // History now has two attempts for the same question; the new one is a rewrite.
    await goToHistory(page);
    await expect(page.locator('.history-card')).toHaveCount(2);
    await expect(page.locator('.toolbar__count')).toHaveText('2 attempts');
    const newerCard = page.locator('.history-card').first();
    const olderCard = page.locator('.history-card').last();
    await expect(newerCard).toContainText('Rewrite of an earlier attempt');
    await expect(newerCard).toContainText('Not scored yet');
    await expect(olderCard).toContainText('6.0');

    // Score the rewrite 7,6,6,7 -> 6.5.
    await newerCard.getByRole('link', { name: 'Score attempt' }).click();
    await expect(page).toHaveURL(/#\/score\/[0-9a-f-]+$/);
    await chooseBand(page, 'Task Response', 7);
    await chooseBand(page, 'Coherence and Cohesion', 6);
    await chooseBand(page, 'Lexical Resource', 6);
    await chooseBand(page, 'Grammatical Range and Accuracy', 7);
    await page.getByRole('button', { name: 'Save score' }).click();
    await expect(page.getByText('Score saved. App estimate: 6.5.')).toBeVisible();

    // Both attempts visible with their latest scores; compare side by side.
    await goToHistory(page);
    const cards = page.locator('.history-card');
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toContainText('6.5');
    await expect(cards.nth(1)).toContainText('6.0');
    await expect(page.getByText('Rewrite of an earlier attempt')).toHaveCount(1);

    await cards.nth(0).getByRole('checkbox').check();
    await expect(
      page.getByText('Select one more attempt of the same question'),
    ).toBeVisible();
    await cards.nth(1).getByRole('checkbox').check();

    const compareTable = page.locator('.compare-table');
    await expect(
      page.getByRole('heading', { name: 'Side-by-side comparison' }),
    ).toBeVisible();
    await expect(compareTable).toBeVisible();
    const tableRows = compareTable.locator('tbody tr');
    await expect(tableRows).toHaveCount(4);
    await expect(tableRows.nth(0)).toContainText('Task Response');
    await expect(tableRows.nth(0)).toContainText('7.0');
    await expect(tableRows.nth(3)).toContainText('Grammatical Range and Accuracy');
    await expect(tableRows.nth(3)).toContainText('6.0');
    await expect(tableRows.nth(3)).toContainText('7.0');
    await expect(compareTable).toContainText('6.5 App estimate');
    await expect(compareTable).toContainText('6.0 App estimate');

    await page.getByRole('button', { name: 'Clear comparison' }).click();
    await expect(page.locator('.compare-table')).toHaveCount(0);
    await expect(cards.nth(0).getByRole('checkbox')).not.toBeChecked();

    // Filters: search, writing type and score status, with an empty state.
    const search = page.getByLabel('Search attempts');
    await search.fill('zzzz');
    await expect(
      page.getByRole('heading', { name: 'No attempts match your filters' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Clear search and filters' }).click();
    await expect(cards).toHaveCount(2);

    await search.fill('transport');
    await expect(page.locator('.toolbar__count')).toHaveText('2 of 2 shown');
    await search.fill('');

    await page.getByLabel('Writing type', { exact: true }).selectOption({
      label: 'Task 2 (essay)',
    });
    await expect(cards).toHaveCount(2);
    await page.getByLabel('Score status').selectOption('unscored');
    await expect(
      page.getByRole('heading', { name: 'No attempts match your filters' }),
    ).toBeVisible();
    await page.getByLabel('Score status').selectOption('scored');
    await expect(cards).toHaveCount(2);
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.locator('.toolbar__count')).toHaveText('2 attempts');

    const viewport = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.clientWidth);

    expect(errors).toEqual([]);
  });

  test('a draft cannot be scored yet and unknown scoring ids show a not-found state', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openQuestions(page);
    await addQuestionViaUi(page, {
      title: 'Draft scoring test',
      prompt: 'A prompt for the draft guard.',
      typeName: 'Task 2 (essay)',
    });
    await startAttempt(page, { questionTitle: 'Draft scoring test' });
    const attemptId = page.url().split('/write/')[1] ?? '';
    expect(attemptId).not.toBe('');

    await page.goto(`/#/score/${attemptId}`);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Draft scoring test' }),
    ).toBeVisible();
    await expect(page.getByText('This attempt is still a draft.')).toBeVisible();
    await page.getByRole('link', { name: 'Resume writing' }).click();
    await expect(page).toHaveURL(new RegExp(`#/write/${attemptId}$`));
    await expect(
      page.getByRole('heading', { level: 1, name: 'Draft scoring test' }),
    ).toBeVisible();

    await page.goto('/#/score/does-not-exist');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Attempt not found' }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to history' })).toBeVisible();

    expect(errors).toEqual([]);
  });
});
