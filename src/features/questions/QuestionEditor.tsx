import { useId, useState, type ChangeEvent, type FormEvent } from 'react';
import type { Question, WritingType } from '../../domain/models';
import {
  draftFromForm,
  formatTags,
  hasFormErrors,
  validateQuestionForm,
  validateQuestionImage,
  type QuestionDraft,
  type QuestionFormErrors,
  type QuestionFormValues,
} from '../../domain/questions';
import { BlobImage } from '../../ui/BlobImage';

interface QuestionEditorProps {
  /** null means a new question. */
  question: Question | null;
  writingTypes: WritingType[];
  onSave: (draft: QuestionDraft, imageBlob: Blob | null) => Promise<void>;
  onCancel: () => void;
}

export function QuestionEditor({
  question,
  writingTypes,
  onSave,
  onCancel,
}: QuestionEditorProps) {
  const fieldId = useId();
  const [title, setTitle] = useState(question?.title ?? '');
  const [typeId, setTypeId] = useState(
    question?.typeId ?? writingTypes[0]?.id ?? '',
  );
  const [prompt, setPrompt] = useState(question?.prompt ?? '');
  const [tagsInput, setTagsInput] = useState(
    question ? formatTags(question.tags) : '',
  );
  const [imageBlob, setImageBlob] = useState<Blob | null>(
    question?.imageBlob ?? null,
  );
  const [imageVersion, setImageVersion] = useState(0);
  const [errors, setErrors] = useState<QuestionFormErrors>({});
  const [imageError, setImageError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const headingId = `${fieldId}-heading`;
  const titleId = `${fieldId}-title`;
  const typeIdField = `${fieldId}-type`;
  const promptId = `${fieldId}-prompt`;
  const tagsId = `${fieldId}-tags`;
  const imageId = `${fieldId}-image`;

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    const problem = validateQuestionImage(file);
    if (problem !== null) {
      setImageError(problem);
      event.target.value = '';
      return;
    }
    setImageError(null);
    setImageBlob(file);
    setImageVersion((version) => version + 1);
    event.target.value = '';
  };

  const handleRemoveImage = () => {
    setImageBlob(null);
    setImageError(null);
    setImageVersion((version) => version + 1);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values: QuestionFormValues = { title, prompt, typeId, tags: tagsInput };
    const nextErrors = validateQuestionForm(values, writingTypes);
    setErrors(nextErrors);
    setFormError(null);
    if (hasFormErrors(nextErrors)) {
      return;
    }

    setSaving(true);
    try {
      await onSave(draftFromForm(values), imageBlob);
    } catch (error) {
      setSaving(false);
      setFormError(
        error instanceof Error
          ? error.message
          : 'Could not save the question. Please try again.',
      );
    }
  };

  return (
    <section className="card panel" aria-labelledby={headingId}>
      <div className="panel__header">
        <p className="eyebrow">{question ? 'Editing question' : 'New question'}</p>
        <h2 id={headingId}>{question ? 'Edit question' : 'Add a question'}</h2>
      </div>

      <form className="form" onSubmit={(event) => void handleSubmit(event)} noValidate>
        {formError !== null && (
          <p className="form-error" role="alert">
            {formError}
          </p>
        )}

        <div className="form-grid">
          <div className="field field--wide">
            <label htmlFor={titleId}>Title</label>
            <input
              id={titleId}
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={160}
              autoFocus
              aria-invalid={errors.title ? true : undefined}
              aria-describedby={errors.title ? `${titleId}-error` : undefined}
            />
            {errors.title && (
              <p className="field-error" id={`${titleId}-error`}>
                {errors.title}
              </p>
            )}
          </div>

          <div className="field">
            <label htmlFor={typeIdField}>Writing type</label>
            <select
              id={typeIdField}
              value={typeId}
              onChange={(event) => setTypeId(event.target.value)}
              aria-invalid={errors.typeId ? true : undefined}
              aria-describedby={errors.typeId ? `${typeIdField}-error` : undefined}
            >
              {writingTypes.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>
            {errors.typeId && (
              <p className="field-error" id={`${typeIdField}-error`}>
                {errors.typeId}
              </p>
            )}
          </div>

          <div className="field">
            <label htmlFor={tagsId}>Tags</label>
            <input
              id={tagsId}
              type="text"
              value={tagsInput}
              onChange={(event) => setTagsInput(event.target.value)}
              placeholder="chart, environment"
              aria-describedby={`${tagsId}-help`}
            />
            <p className="field-help" id={`${tagsId}-help`}>
              Separate tags with commas.
            </p>
          </div>

          <div className="field field--wide">
            <label htmlFor={promptId}>Prompt</label>
            <textarea
              id={promptId}
              rows={5}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              aria-invalid={errors.prompt ? true : undefined}
              aria-describedby={errors.prompt ? `${promptId}-error` : undefined}
            />
            {errors.prompt && (
              <p className="field-error" id={`${promptId}-error`}>
                {errors.prompt}
              </p>
            )}
          </div>

          <div className="field field--wide">
            <label htmlFor={imageId}>Image (optional)</label>
            <input
              id={imageId}
              className="file-input"
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              aria-describedby={`${imageId}-help${imageError ? ` ${imageId}-error` : ''}`}
            />
            <p className="field-help" id={`${imageId}-help`}>
              For Task 1 charts and maps. PNG, JPG, WebP or GIF, up to 5 MB.
            </p>
            {imageError !== null && (
              <p className="field-error" id={`${imageId}-error`} role="alert">
                {imageError}
              </p>
            )}
            {imageBlob !== null && (
              <div className="image-preview">
                <BlobImage
                  key={imageVersion}
                  blob={imageBlob}
                  alt="Selected question image preview"
                  className="image-preview__image"
                />
                <div>
                  <button
                    type="button"
                    className="button button--secondary button--small"
                    onClick={handleRemoveImage}
                  >
                    Remove image
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="form-actions">
          <button type="submit" className="button button--primary" disabled={saving}>
            {saving ? 'Saving…' : question ? 'Save changes' : 'Add question'}
          </button>
          <button
            type="button"
            className="button button--secondary"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}
