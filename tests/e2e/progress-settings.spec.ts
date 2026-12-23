import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

const PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lZ0Z7wAAAABJRU5ErkJggg==',
  'base64',
);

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
  input: {
    title: string;
    prompt: string;
    typeName: string;
    tags?: string;
    image?: boolean;
  },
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
  if (input.image) {
    await editor
      .getByLabel('Image (optional)')
      .setInputFiles({ name: 'chart.png', mimeType: 'image/png', buffer: PNG_BYTES });
    await editor
      .getByRole('img', { name: 'Selected question image preview' })
      .waitFor();
  }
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

async function chooseBand(page: Page, criterion: string, band: string) {
  const group = page.getByRole('group', { name: criterion, exact: true });
  await group.getByLabel('Band').selectOption(band);
}

async function scoreAttempt(
  page: Page,
  bands: Record<string, string>,
  options: { errorTags?: string; commentFor?: string; comment?: string } = {},
) {
  for (const [criterion, band] of Object.entries(bands)) {
    await chooseBand(page, criterion, band);
  }
  if (options.commentFor && options.comment) {
    await page
      .getByRole('group', { name: options.commentFor, exact: true })
      .getByLabel('Notes and evidence')
      .fill(options.comment);
  }
  if (options.errorTags !== undefined) {
    await page.getByLabel('Error tags (optional)').fill(options.errorTags);
  }
  const saveButton = page.getByRole('button', {
    name: /^Save (score|another score)$/,
  });
  await saveButton.click();
  await expect(page.locator('.status-message')).toContainText('Score saved.');
}

async function openSettings(page: Page) {
  await page.goto('/#/settings');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Settings' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Writing types' }),
  ).toBeVisible();
}

test.describe('progress, settings and backup', () => {
  test('progress shows attempts per week, band trends per criterion and error tags', async ({
    page,
  }) => {
    const errors = collectErrors(page);

    // Empty state first.
    await page.goto('/#/progress');
    await expect(
      page.getByRole('heading', { name: 'No progress yet' }),
    ).toBeVisible();

    await openQuestions(page);
    await addQuestionViaUi(page, {
      title: 'Progress essay',
      prompt: 'A prompt used for progress charts.',
      typeName: 'Task 2 (essay)',
    });

    // First attempt: 7,6,6,6 -> 6.0, error tag "article".
    await startAttempt(page, { questionTitle: 'Progress essay', minutes: 20 });
    await writeAndSubmit(page, 'First progress attempt text.');
    await page.getByRole('link', { name: 'Score this attempt' }).click();
    await scoreAttempt(
      page,
      {
        'Task Response': '7',
        'Coherence and Cohesion': '6',
        'Lexical Resource': '6',
        'Grammatical Range and Accuracy': '6',
      },
      { errorTags: 'article' },
    );

    // Second attempt: 7,6,6,7 -> 6.5, error tags "article, cohesion".
    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'Questions' })
      .click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Questions' }),
    ).toBeVisible();
    await startAttempt(page, { questionTitle: 'Progress essay', minutes: 20 });
    await writeAndSubmit(page, 'Second progress attempt text.');
    await page.getByRole('link', { name: 'Score this attempt' }).click();
    await scoreAttempt(
      page,
      {
        'Task Response': '7',
        'Coherence and Cohesion': '6',
        'Lexical Resource': '6',
        'Grammatical Range and Accuracy': '7',
      },
      { errorTags: 'article, cohesion' },
    );

    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'Progress' })
      .click();
    await expect(page).toHaveURL(/#\/progress$/);
    await expect(page.getByText('Loading progress…')).toHaveCount(0);

    // Attempts per week: eight columns, current week has both attempts.
    await expect(
      page.getByRole('heading', { name: 'Attempts per week' }),
    ).toBeVisible();
    const weekColumns = page.locator('.week-column');
    await expect(weekColumns).toHaveCount(8);
    await expect(weekColumns.last()).toHaveAttribute(
      'aria-label',
      /2 attempts$/,
    );
    await expect(weekColumns.last().locator('.week-column__count')).toHaveText('2');

    // Band trend per criterion: chart, legend and accessible table.
    await expect(
      page.getByRole('heading', { name: 'Band trend per criterion' }),
    ).toBeVisible();
    await expect(page.locator('svg.trend-chart')).toBeVisible();
    const legend = page.locator('.chart-legend__item');
    await expect(legend).toHaveCount(4);
    await expect(page.locator('.chart-legend')).toContainText('Task Response');
    await expect(page.locator('.chart-legend')).toContainText('latest 7.0');
    await expect(page.locator('.chart-legend')).toContainText(
      'Grammatical Range and Accuracy',
    );
    await expect(page.locator('.progress-table caption')).toContainText(
      'App estimate',
    );
    const rows = page.locator('.progress-table tbody tr');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0).locator('th')).toHaveText('#1');
    await expect(rows.nth(1).locator('th')).toHaveText('#2');
    // Columns: Attempt, Submitted, Task Response, Coherence, Lexical, Grammar.
    await expect(rows.nth(0).locator('td').nth(1)).toHaveText('7.0');
    await expect(rows.nth(0).locator('td').nth(4)).toHaveText('6.0');
    await expect(rows.nth(1).locator('td').nth(1)).toHaveText('7.0');
    await expect(rows.nth(1).locator('td').nth(4)).toHaveText('7.0');

    // Most frequent error tags from the latest score of each attempt.
    const tagStats = page.locator('.tag-stat');
    await expect(tagStats).toHaveCount(2);
    await expect(tagStats.nth(0)).toContainText('article');
    await expect(tagStats.nth(0)).toContainText('2 times');
    await expect(tagStats.nth(1)).toContainText('cohesion');
    await expect(tagStats.nth(1)).toContainText('1 time');

    // Everything survives a reload.
    await page.reload();
    await expect(page.getByText('Loading progress…')).toHaveCount(0);
    await expect(page.locator('.progress-table tbody tr')).toHaveCount(2);
    await expect(page.locator('svg.trend-chart')).toBeVisible();

    const viewport = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.clientWidth);

    expect(errors).toEqual([]);
  });

  test('settings adds a custom rubric and writing type, shares the theme, and uses them for a Chinese piece', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openSettings(page);

    // One theme preference shared by the header and Settings controls.
    const headerTheme = page.locator('.site-header .theme-toggle select');
    const settingsTheme = page.locator('.settings-theme select');
    await expect(headerTheme).toHaveValue('system');
    await settingsTheme.selectOption('dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(headerTheme).toHaveValue('dark');
    await settingsTheme.selectOption('light');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(headerTheme).toHaveValue('light');

    // New rubric with validation, original hints and custom scale/rounding.
    await page.getByRole('button', { name: 'New rubric' }).click();
    const rubricEditor = page.locator('.settings-editor');
    await expect(
      rubricEditor.getByRole('heading', { name: 'New rubric' }),
    ).toBeVisible();
    await rubricEditor.getByRole('button', { name: 'Add rubric' }).click();
    await expect(rubricEditor.getByText('Enter a rubric name.')).toBeVisible();

    await rubricEditor.getByLabel('Rubric name').fill('Clarity rubric');
    await rubricEditor.getByLabel('Criterion 1 name').fill('Clarity');
    await rubricEditor
      .getByLabel('Criterion 1 hints (one per line)')
      .fill('Easy to follow.\nClear examples.');
    await rubricEditor.getByRole('button', { name: 'Add criterion' }).click();
    await rubricEditor.getByLabel('Criterion 2 name').fill('Detail');
    await rubricEditor
      .getByLabel('Criterion 2 hints (one per line)')
      .fill('Supports the main idea.');
    await rubricEditor.getByLabel('Minimum band').fill('1');
    await rubricEditor.getByLabel('Maximum band').fill('5');
    await rubricEditor.getByLabel('Band step').fill('0.5');
    await rubricEditor.getByLabel('Rounding mode').selectOption('nearest');
    await rubricEditor.getByLabel('Rounding step').fill('0.5');
    await rubricEditor.getByRole('button', { name: 'Add rubric' }).click();
    await expect(page.getByText('Added rubric “Clarity rubric”.')).toBeVisible();

    const rubricRow = page
      .locator('.settings-row')
      .filter({ has: page.getByRole('heading', { name: 'Clarity rubric', exact: true }) });
    await expect(rubricRow).toContainText('Clarity, Detail');
    await expect(rubricRow).toContainText('Bands 1–5, step 0.5');
    await expect(rubricRow).toContainText('Round to nearest 0.5');
    await expect(rubricRow).toContainText('Used by 0 writing types');

    // New writing type using the custom rubric and character counting.
    await page.getByRole('button', { name: 'New writing type' }).click();
    const typeEditor = page.locator('.settings-editor');
    await expect(
      typeEditor.getByRole('heading', { name: 'New writing type' }),
    ).toBeVisible();
    await typeEditor.getByLabel('Name').fill('Chinese short piece');
    await typeEditor.getByLabel('Default minutes').fill('15');
    await typeEditor.getByLabel('Minimum count').fill('80');
    await typeEditor.getByLabel('Count unit').selectOption('characters');
    await typeEditor.getByLabel('Rubric').selectOption({ label: 'Clarity rubric' });
    await typeEditor.getByRole('button', { name: 'Add writing type' }).click();
    await expect(
      page.getByText('Added writing type “Chinese short piece”.'),
    ).toBeVisible();

    const typeRow = page
      .locator('.settings-row')
      .filter({ hasText: 'Chinese short piece' });
    await expect(typeRow).toContainText('15 min');
    await expect(typeRow).toContainText('minimum 80 characters');
    await expect(typeRow).toContainText('Rubric: Clarity rubric');
    await expect(rubricRow).toContainText('Used by 1 writing type');

    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Writing types' }),
    ).toBeVisible();
    await expect(
      page.locator('.settings-row').filter({ has: page.getByRole('heading', { name: 'Clarity rubric', exact: true }) }),
    ).toBeVisible();
    await expect(
      page.locator('.settings-row').filter({ hasText: 'Chinese short piece' }),
    ).toBeVisible();

    // A question using the custom type: 15 min timer, Han character counting.
    await openQuestions(page);
    await addQuestionViaUi(page, {
      title: 'Chinese piece',
      prompt: '写一段话，介绍你的家乡。',
      typeName: 'Chinese short piece',
    });
    await startAttempt(page, { questionTitle: 'Chinese piece' });
    await expect(page.locator('.write-clock__value')).toHaveText('15:00');
    await expect(page.locator('.write-count__value')).toHaveText(
      '0 / 80 characters',
    );
    await page
      .getByRole('textbox', { name: 'Your writing' })
      .fill('我喜欢学习。');
    await expect(page.locator('.write-count__value')).toHaveText(
      '5 / 80 characters',
    );
    await page.getByRole('button', { name: 'Submit attempt' }).click();
    await page.getByRole('button', { name: 'Submit and lock' }).click();
    await expect(page.getByRole('heading', { name: 'Submitted answer' })).toBeVisible();

    // Custom rubric appears on the scoring screen with its own scale/rounding.
    await page.getByRole('link', { name: 'Score this attempt' }).click();
    await expect(page).toHaveURL(/#\/score\/[0-9a-f-]+$/);
    await expect(
      page.getByRole('heading', { name: 'Clarity rubric' }),
    ).toBeVisible();
    await expect(
      page.getByRole('group', { name: 'Clarity', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('group', { name: 'Detail', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'ielts.org' })).toHaveCount(0);
    const bandOptions = await page
      .getByRole('group', { name: 'Clarity', exact: true })
      .getByLabel('Band')
      .locator('option')
      .allInnerTexts();
    expect(bandOptions).toEqual([
      'Choose band',
      '1.0',
      '1.5',
      '2.0',
      '2.5',
      '3.0',
      '3.5',
      '4.0',
      '4.5',
      '5.0',
    ]);

    await chooseBand(page, 'Clarity', '4.5');
    await chooseBand(page, 'Detail', '4');
    await expect(page.locator('.score-preview__value')).toHaveText('4.5');
    await page.getByRole('button', { name: 'Save score' }).click();
    await expect(page.getByText('Score saved. App estimate: 4.5.')).toBeVisible();
    await expect(page.locator('.score-card').first()).toContainText('Score 1');
    await expect(page.locator('.score-card').first()).toContainText('4.5');
    await expect(page.locator('.score-card').first()).toContainText('Detail');

    // A rubric still used by a writing type cannot be deleted.
    await openSettings(page);
    const customRubricRow = page
      .locator('.settings-row')
      .filter({ has: page.getByRole('heading', { name: 'Clarity rubric', exact: true }) });
    await customRubricRow.getByRole('button', { name: 'Delete' }).click();
    await customRubricRow.getByRole('button', { name: 'Delete rubric' }).click();
    await expect(
      page.getByText(/still used by 1 writing type/),
    ).toBeVisible();
    await customRubricRow.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByText(/still used by 1 writing type/)).toHaveCount(0);

    const viewport = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.clientWidth);

    expect(errors).toEqual([]);
  });

  test('export, wipe and import restores everything including images', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openQuestions(page);
    await addQuestionViaUi(page, {
      title: 'Backup question',
      prompt: 'This question has an image that must survive backup and restore.',
      typeName: 'Task 2 (essay)',
      tags: 'backup, image',
      image: true,
    });
    await startAttempt(page, { questionTitle: 'Backup question', minutes: 10 });
    await writeAndSubmit(page, 'Backup answer text.');
    await page.getByRole('link', { name: 'Score this attempt' }).click();
    await scoreAttempt(
      page,
      {
        'Task Response': '7',
        'Coherence and Cohesion': '6',
        'Lexical Resource': '6',
        'Grammatical Range and Accuracy': '6',
      },
      {
        errorTags: 'article',
        commentFor: 'Task Response',
        comment: 'Needs clearer examples.',
      },
    );

    // Home reminds about never having exported a backup.
    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'Home' })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Back up your data' }),
    ).toBeVisible();
    await expect(page.getByText('You have not exported a backup yet.')).toBeVisible();
    await page.getByRole('link', { name: 'Go to backup' }).click();
    await expect(page).toHaveURL(/#\/settings$/);
    await expect(
      page.getByRole('heading', { name: 'Writing types' }),
    ).toBeVisible();

    const backupStatus = page.locator('.backup-status');
    await expect(backupStatus).toContainText('Last backup: never.');
    await expect(backupStatus).toHaveClass(/backup-status--warning/);

    // Export downloads a JSON file with base64 images and full data.
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export backup (.json)' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(
      /^writing-lab-backup-\d{4}-\d{2}-\d{2}\.json$/,
    );
    const backupPath = await download.path();
    expect(backupPath).toBeTruthy();
    const backupText = await readFile(backupPath as string, 'utf8');
    const backup = JSON.parse(backupText) as {
      app: string;
      version: number;
      exportedAt: number;
      data: {
        writingTypes: Array<{ name: string }>;
        rubrics: Array<{ name: string }>;
        questions: Array<{
          title: string;
          image?: { type: string; base64: string };
        }>;
        attempts: Array<{
          text: string;
          questionSnapshot: { image?: { type: string; base64: string } };
        }>;
        scores: Array<{
          overall: number;
          comments: Record<string, string>;
          errorTags: string[];
        }>;
      };
    };
    expect(backup.app).toBe('writing-lab');
    expect(backup.version).toBe(1);
    expect(backup.data.writingTypes).toHaveLength(4);
    expect(backup.data.rubrics).toHaveLength(3);
    expect(backup.data.questions).toHaveLength(1);
    expect(backup.data.questions[0]?.title).toBe('Backup question');
    expect(backup.data.questions[0]?.image?.type).toBe('image/png');
    expect((backup.data.questions[0]?.image?.base64 ?? '').length).toBeGreaterThan(0);
    expect(backup.data.attempts).toHaveLength(1);
    expect(backup.data.attempts[0]?.text).toBe('Backup answer text.');
    expect(backup.data.attempts[0]?.questionSnapshot.image?.base64.length).toBeGreaterThan(0);
    expect(backup.data.scores).toHaveLength(1);
    expect(backup.data.scores[0]?.overall).toBe(6);
    expect(backup.data.scores[0]?.errorTags).toEqual(['article']);
    expect(
      Object.values(backup.data.scores[0]?.comments ?? {}),
    ).toContain('Needs clearer examples.');

    await expect(
      page.getByText(/Backup exported: 1 questions, 1 attempts, 1 scores/),
    ).toBeVisible();
    await expect(backupStatus).toContainText('Last backup:');
    await expect(backupStatus).not.toContainText('never');

    // The reminder disappears on Home after a fresh backup.
    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'Home' })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Back up your data' }),
    ).toHaveCount(0);

    // Wipe asks in-page, can be cancelled, then removes everything.
    await openSettings(page);
    await page.getByRole('button', { name: 'Clear all data' }).click();
    const wipePanel = page.getByRole('group', { name: 'Confirm clear all data' });
    await expect(wipePanel).toBeVisible();
    await expect(wipePanel.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await wipePanel.getByRole('button', { name: 'Cancel' }).click();
    await expect(wipePanel).toHaveCount(0);
    await expect(
      page.locator('.settings-row').filter({ hasText: 'Academic Task 1 (describe a visual)' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Clear all data' }).click();
    await page.getByRole('button', { name: 'Delete everything' }).click();
    await expect(
      page.getByText('All data cleared. Built-in writing types and rubrics are back.'),
    ).toBeVisible();
    await expect(page.locator('.settings-row')).toHaveCount(7);

    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'Questions' })
      .click();
    await expect(
      page.getByRole('heading', { name: 'No questions yet' }),
    ).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'History' })
      .click();
    await expect(
      page.getByRole('heading', { name: 'No submitted attempts yet' }),
    ).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'Progress' })
      .click();
    await expect(
      page.getByRole('heading', { name: 'No progress yet' }),
    ).toBeVisible();

    // Invalid files are rejected with clear messages and no data changes.
    await openSettings(page);
    const importInput = page.getByLabel('Import a backup file');
    await importInput.setInputFiles({
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from('this is not json'),
    });
    await expect(page.getByText('That file is not valid JSON.')).toBeVisible();
    await importInput.setInputFiles({
      name: 'wrong-shape.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ hello: 'world' })),
    });
    await expect(
      page.getByText(/is not a valid Writing Lab backup/),
    ).toBeVisible();
    await expect(page.locator('.settings-row')).toHaveCount(7);

    // Import asks first; Cancel keeps the wiped state.
    await importInput.setInputFiles(backupPath as string);
    const importPanel = page.getByRole('group', { name: 'Confirm import backup' });
    await expect(importPanel).toBeVisible();
    await expect(importPanel).toContainText('1 questions, 1 attempts, 1 scores');
    await expect(importPanel.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await expect(importPanel.getByRole('button', { name: 'Replace my data' })).toBeVisible();
    await importPanel.getByRole('button', { name: 'Cancel' }).click();
    await expect(importPanel).toHaveCount(0);

    await importInput.setInputFiles(backupPath as string);
    await page.getByRole('button', { name: 'Replace my data' }).click();
    await expect(page.locator('.status-message')).toContainText(
      '1 questions, 1 attempts, 1 scores, 4 writing types and 3 rubrics restored',
    );

    // Question, image, attempt, score and notes are all back.
    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'Questions' })
      .click();
    const restoredCard = page.getByRole('article', { name: 'Backup question' });
    await expect(restoredCard).toBeVisible();
    const restoredImage = restoredCard.getByRole('img', {
      name: 'Image for Backup question',
    });
    await expect(restoredImage).toBeVisible();
    await expect
      .poll(() =>
        restoredImage.evaluate(
          (element) => (element as HTMLImageElement).naturalWidth,
        ),
      )
      .toBe(1);
    await expect(
      restoredCard.getByRole('list', { name: 'Tags' }).getByRole('listitem'),
    ).toHaveText(['backup', 'image']);

    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'History' })
      .click();
    const historyCard = page.locator('.history-card').first();
    await expect(historyCard).toBeVisible();
    await expect(historyCard).toContainText('Backup question');
    await expect(historyCard).toContainText('6.0');
    await expect(historyCard).toContainText('1 score');
    await historyCard.getByRole('link', { name: 'Score again' }).click();
    await expect(page.locator('.score-card')).toHaveCount(1);
    await expect(page.locator('.score-card')).toContainText('6.0');
    await expect(page.locator('.score-card')).toContainText('Needs clearer examples.');
    await expect(
      page.locator('.score-card').getByRole('listitem'),
    ).toHaveText(['article']);

    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'Progress' })
      .click();
    await expect(page.locator('.progress-table tbody tr')).toHaveCount(1);
    await expect(page.locator('.chart-legend')).toContainText('Task Response');
    await expect(page.locator('.week-column').last()).toHaveAttribute(
      'aria-label',
      /1 attempt$/,
    );

    expect(errors).toEqual([]);
  });
});
