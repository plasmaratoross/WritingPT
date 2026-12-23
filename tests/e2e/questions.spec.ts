import { expect, test, type Page } from '@playwright/test';

// A real 1x1 PNG so the browser can decode and display it.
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
}

async function waitForLoaded(page: Page) {
  await expect(page.getByText('Loading questions…')).toHaveCount(0);
}

interface QuestionInput {
  title: string;
  prompt: string;
  typeName?: string;
  tags?: string;
  image?: boolean;
}

async function addQuestionViaUi(page: Page, input: QuestionInput) {
  await page.getByRole('button', { name: 'New question' }).click();
  const editor = page.locator('section.panel');
  await expect(
    editor.getByRole('heading', { name: 'Add a question' }),
  ).toBeVisible();
  await editor.getByLabel('Title').fill(input.title);
  if (input.typeName !== undefined) {
    await editor.getByLabel('Writing type').selectOption({ label: input.typeName });
  }
  if (input.tags !== undefined) {
    await editor.getByLabel('Tags').fill(input.tags);
  }
  await editor.getByLabel('Prompt').fill(input.prompt);
  if (input.image) {
    await editor
      .getByLabel('Image (optional)')
      .setInputFiles({ name: 'chart.png', mimeType: 'image/png', buffer: PNG_BYTES });
  }
  await editor.getByRole('button', { name: 'Add question' }).click();
  await expect(editor).toBeHidden();
  await expect(
    page.getByRole('article', { name: input.title }),
  ).toBeVisible();
}

test.describe('question bank', () => {
  test('creates a question with tags and an image that survive a reload', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openQuestions(page);
    await waitForLoaded(page);

    await expect(page.getByRole('heading', { name: 'No questions yet' })).toBeVisible();

    await page.getByRole('button', { name: 'Add your first question' }).click();
    const editor = page.locator('section.panel');
    await expect(
      editor.getByRole('heading', { name: 'Add a question' }),
    ).toBeVisible();

    // Empty submit shows inline errors and keeps the editor open.
    await editor.getByRole('button', { name: 'Add question' }).click();
    await expect(editor.getByText('Enter a title.')).toBeVisible();
    await expect(editor.getByText('Enter the question prompt.')).toBeVisible();
    await expect(editor.getByLabel('Title')).toHaveAttribute('aria-invalid', 'true');

    await editor.getByLabel('Title').fill('Coffee sales line graph');
    await editor
      .getByLabel('Writing type')
      .selectOption({ label: 'Academic Task 1 (describe a visual)' });
    await editor.getByLabel('Tags').fill('chart, line graph, chart');
    await editor
      .getByLabel('Prompt')
      .fill('The graph shows coffee sales in three cities between 2010 and 2020.');

    // A non-image file is rejected in the page.
    await editor.getByLabel('Image (optional)').setInputFiles({
      name: 'notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('not an image'),
    });
    await expect(editor.getByText('Choose an image file.')).toBeVisible();
    await expect(
      editor.getByRole('img', { name: 'Selected question image preview' }),
    ).toHaveCount(0);

    await editor
      .getByLabel('Image (optional)')
      .setInputFiles({ name: 'chart.png', mimeType: 'image/png', buffer: PNG_BYTES });
    const preview = editor.getByRole('img', {
      name: 'Selected question image preview',
    });
    await expect(preview).toBeVisible();
    await expect
      .poll(() => preview.evaluate((image) => (image as HTMLImageElement).naturalWidth))
      .toBe(1);

    await editor.getByRole('button', { name: 'Add question' }).click();
    await expect(editor).toBeHidden();
    await expect(page.getByText('Added “Coffee sales line graph”.')).toBeVisible();

    const card = page.getByRole('article', { name: 'Coffee sales line graph' });
    await expect(card).toBeVisible();
    await expect(card.getByText('Academic Task 1 (describe a visual)')).toBeVisible();
    await expect(card.getByRole('list', { name: 'Tags' }).getByRole('listitem')).toHaveText([
      'chart',
      'line graph',
    ]);
    await expect(card.getByText('The graph shows coffee sales in three cities')).toBeVisible();
    const image = card.getByRole('img', { name: 'Image for Coffee sales line graph' });
    await expect(image).toBeVisible();
    await expect
      .poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth))
      .toBe(1);

    // Reload: the question, tags and image are still there.
    await page.reload();
    await waitForLoaded(page);
    const reloadedCard = page.getByRole('article', {
      name: 'Coffee sales line graph',
    });
    await expect(reloadedCard).toBeVisible();
    await expect(
      reloadedCard.getByRole('list', { name: 'Tags' }).getByRole('listitem'),
    ).toHaveText(['chart', 'line graph']);
    const reloadedImage = reloadedCard.getByRole('img', {
      name: 'Image for Coffee sales line graph',
    });
    await expect(reloadedImage).toBeVisible();
    await expect
      .poll(() => reloadedImage.evaluate((element) => (element as HTMLImageElement).naturalWidth))
      .toBe(1);

    // Nothing overflows sideways, including on the mobile project.
    const viewport = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.clientWidth);

    expect(errors).toEqual([]);
  });

  test('edits a question, removes and re-adds its image, and keeps changes after reload', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openQuestions(page);
    await waitForLoaded(page);

    await addQuestionViaUi(page, {
      title: 'Original title',
      prompt: 'Original prompt text.',
      tags: 'old',
      image: true,
    });

    // Edit text fields and remove the image.
    const card = page.getByRole('article', { name: 'Original title' });
    await card.getByRole('button', { name: 'Edit' }).click();
    const editor = page.locator('section.panel');
    await expect(editor.getByRole('heading', { name: 'Edit question' })).toBeVisible();
    await expect(editor.getByLabel('Title')).toHaveValue('Original title');
    await expect(editor.getByLabel('Prompt')).toHaveValue('Original prompt text.');
    await expect(editor.getByLabel('Tags')).toHaveValue('old');
    await expect(
      editor.getByRole('img', { name: 'Selected question image preview' }),
    ).toBeVisible();

    await editor.getByLabel('Title').fill('Edited title');
    await editor.getByLabel('Prompt').fill('Edited prompt text.');
    await editor.getByLabel('Tags').fill('new, chart');
    await editor.getByRole('button', { name: 'Remove image' }).click();
    await expect(
      editor.getByRole('img', { name: 'Selected question image preview' }),
    ).toHaveCount(0);
    await editor.getByRole('button', { name: 'Save changes' }).click();
    await expect(editor).toBeHidden();
    await expect(page.getByText('Saved “Edited title”.')).toBeVisible();

    const editedCard = page.getByRole('article', { name: 'Edited title' });
    await expect(editedCard).toBeVisible();
    await expect(editedCard.getByText('Edited prompt text.')).toBeVisible();
    await expect(
      editedCard.getByRole('list', { name: 'Tags' }).getByRole('listitem'),
    ).toHaveText(['new', 'chart']);
    await expect(editedCard.getByRole('img')).toHaveCount(0);

    await page.reload();
    await waitForLoaded(page);
    const reloadedCard = page.getByRole('article', { name: 'Edited title' });
    await expect(reloadedCard).toBeVisible();
    await expect(reloadedCard.getByText('Edited prompt text.')).toBeVisible();
    await expect(reloadedCard.getByRole('img')).toHaveCount(0);

    // Edit again: add an image to the existing question and reload.
    await reloadedCard.getByRole('button', { name: 'Edit' }).click();
    const secondEditor = page.locator('section.panel');
    await secondEditor
      .getByLabel('Image (optional)')
      .setInputFiles({ name: 'new-chart.png', mimeType: 'image/png', buffer: PNG_BYTES });
    await expect(
      secondEditor.getByRole('img', { name: 'Selected question image preview' }),
    ).toBeVisible();
    await secondEditor.getByRole('button', { name: 'Save changes' }).click();
    await expect(secondEditor).toBeHidden();

    await page.reload();
    await waitForLoaded(page);
    const cardWithImage = page.getByRole('article', { name: 'Edited title' });
    const image = cardWithImage.getByRole('img', { name: 'Image for Edited title' });
    await expect(image).toBeVisible();
    await expect
      .poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth))
      .toBe(1);

    // Cancelling an edit leaves the question untouched.
    await cardWithImage.getByRole('button', { name: 'Edit' }).click();
    const cancelEditor = page.locator('section.panel');
    await cancelEditor.getByLabel('Title').fill('Should not be saved');
    await cancelEditor.getByRole('button', { name: 'Cancel' }).click();
    await expect(cancelEditor).toBeHidden();
    await expect(page.getByRole('article', { name: 'Edited title' })).toBeVisible();
    await expect(page.getByRole('article', { name: 'Should not be saved' })).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('searches and filters questions with clear counters and empty states', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openQuestions(page);
    await waitForLoaded(page);

    await addQuestionViaUi(page, {
      title: 'Coffee sales line graph',
      prompt: 'The graph shows coffee sales in three cities.',
      typeName: 'Academic Task 1 (describe a visual)',
      tags: 'chart, line graph',
    });
    await addQuestionViaUi(page, {
      title: 'University education should be free',
      prompt: 'Discuss both views about free university education.',
      typeName: 'Task 2 (essay)',
      tags: 'education, opinion',
    });
    await addQuestionViaUi(page, {
      title: 'Letter to a neighbour about noise',
      prompt: 'Write a letter complaining about late-night noise.',
      typeName: 'General Training Task 1 (letter)',
      tags: 'letter, Tiếng Việt',
    });

    const search = page.getByLabel('Search questions');
    const typeFilter = page.getByLabel('Writing type', { exact: true });
    const count = page.locator('.toolbar__count');

    await expect(count).toHaveText('3 questions');
    await expect(page.getByRole('article')).toHaveCount(3);

    // Search title.
    await search.fill('coffee');
    await expect(count).toHaveText('1 of 3 shown');
    await expect(page.getByRole('article')).toHaveCount(1);
    await expect(page.getByRole('article', { name: 'Coffee sales line graph' })).toBeVisible();

    // Search prompt text.
    await search.fill('late-night');
    await expect(page.getByRole('article', { name: 'Letter to a neighbour about noise' })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(1);

    // Search tag without Vietnamese accents.
    await search.fill('tieng viet');
    await expect(page.getByRole('article', { name: 'Letter to a neighbour about noise' })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(1);

    // Search tag.
    await search.fill('opinion');
    await expect(page.getByRole('article', { name: 'University education should be free' })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(1);

    // No matches shows an empty state inside the page with a working reset.
    await search.fill('zzzz');
    await expect(page.getByRole('heading', { name: 'No questions match your search' })).toBeVisible();
    await page.getByRole('button', { name: 'Clear search and filters' }).click();
    await expect(search).toHaveValue('');
    await expect(page.getByRole('article')).toHaveCount(3);

    // Filter by writing type.
    await typeFilter.selectOption({ label: 'Task 2 (essay)' });
    await expect(count).toHaveText('1 of 3 shown');
    await expect(page.getByRole('article', { name: 'University education should be free' })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(1);

    // Combine type filter with a non-matching search.
    await search.fill('coffee');
    await expect(page.getByRole('heading', { name: 'No questions match your search' })).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(search).toHaveValue('');
    await expect(typeFilter).toHaveValue('');
    await expect(page.getByRole('article')).toHaveCount(3);
    await expect(count).toHaveText('3 questions');

    expect(errors).toEqual([]);
  });

  test('delete asks for confirmation inside the page and can be cancelled or confirmed', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    let dialogOpened = false;
    page.on('dialog', async (dialog) => {
      dialogOpened = true;
      await dialog.dismiss();
    });

    await openQuestions(page);
    await waitForLoaded(page);
    await addQuestionViaUi(page, {
      title: 'Question to delete',
      prompt: 'This question will be removed.',
      tags: 'temporary',
    });

    const card = page.getByRole('article', { name: 'Question to delete' });
    await card.getByRole('button', { name: 'Delete' }).click();

    const confirmPanel = card.getByRole('group', { name: 'Confirm delete' });
    await expect(confirmPanel).toBeVisible();
    await expect(confirmPanel).toContainText('Delete this question?');
    const confirmButton = confirmPanel.getByRole('button', { name: 'Delete question' });
    await expect(confirmButton).toBeFocused();

    // Cancel keeps the question and returns focus to Delete.
    await confirmPanel.getByRole('button', { name: 'Cancel' }).click();
    await expect(confirmPanel).toHaveCount(0);
    await expect(card).toBeVisible();
    await expect(card.getByRole('button', { name: 'Delete' })).toBeFocused();

    await page.reload();
    await waitForLoaded(page);
    await expect(page.getByRole('article', { name: 'Question to delete' })).toBeVisible();

    // Confirm deletes it and the empty state appears.
    const reloadedCard = page.getByRole('article', { name: 'Question to delete' });
    await reloadedCard.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete question' }).click();
    await expect(page.getByText('Deleted “Question to delete”.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'No questions yet' })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(0);

    await page.reload();
    await waitForLoaded(page);
    await expect(page.getByRole('heading', { name: 'No questions yet' })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(0);

    expect(dialogOpened).toBe(false);
    expect(errors).toEqual([]);
  });
});
