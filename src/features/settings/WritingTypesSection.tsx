import { useId, useState, type FormEvent } from 'react';
import {
  addWritingType,
  deleteWritingType,
  updateWritingType,
} from '../../data';
import type { CountUnit, Rubric, WritingType } from '../../domain/models';
import {
  describeRounding,
  draftFromWritingTypeForm,
  hasErrors,
  validateWritingTypeForm,
  type WritingTypeDraft,
  type WritingTypeFormErrors,
  type WritingTypeFormValues,
} from '../../domain/settings';
import { InlineConfirm } from '../../ui/InlineConfirm';

interface WritingTypesSectionProps {
  initialTypes: WritingType[];
  rubrics: Rubric[];
  onChanged: () => Promise<void>;
}

function sortTypes(types: WritingType[]): WritingType[] {
  return [...types].sort((a, b) => a.name.localeCompare(b.name));
}

export function WritingTypesSection({
  initialTypes,
  rubrics,
  onChanged,
}: WritingTypesSectionProps) {
  const [types, setTypes] = useState<WritingType[]>(() => sortTypes(initialTypes));
  const [editing, setEditing] = useState<
    { mode: 'new' } | { mode: 'edit'; type: WritingType } | null
  >(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const rubricNames = new Map(rubrics.map((rubric) => [rubric.id, rubric.name]));

  const handleSave = async (draft: WritingTypeDraft) => {
    setActionError(null);
    if (editing?.mode === 'edit') {
      const updated = await updateWritingType(editing.type.id, draft);
      setTypes((current) =>
        sortTypes(current.map((type) => (type.id === updated.id ? updated : type))),
      );
      setNotice(`Saved writing type “${updated.name}”.`);
    } else {
      const created = await addWritingType(draft);
      setTypes((current) => sortTypes([...current, created]));
      setNotice(`Added writing type “${created.name}”.`);
    }
    setEditing(null);
    await onChanged();
  };

  const handleDelete = async (type: WritingType) => {
    setDeletingId(type.id);
    setActionError(null);
    try {
      await deleteWritingType(type.id);
      setTypes((current) => current.filter((item) => item.id !== type.id));
      setConfirmingId(null);
      setNotice(`Deleted writing type “${type.name}”.`);
      await onChanged();
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Could not delete the writing type.',
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="card panel settings-section" aria-labelledby="writing-types-heading">
      <div className="section-heading">
        <div>
          <h2 id="writing-types-heading">Writing types</h2>
          <p className="muted-text">
            Time limit, minimum length, counting unit and rubric for each kind of
            writing. Existing attempts keep the type snapshot they started with.
          </p>
        </div>
        <button
          type="button"
          className="button button--primary button--small"
          onClick={() => {
            setNotice(null);
            setActionError(null);
            setConfirmingId(null);
            setEditing({ mode: 'new' });
          }}
        >
          New writing type
        </button>
      </div>

      {notice !== null && (
        <p className="status-message" role="status">
          {notice}
        </p>
      )}
      {actionError !== null && (
        <p className="form-error" role="alert">
          {actionError}
        </p>
      )}

      {editing !== null && (
        <div className="settings-editor">
          <WritingTypeEditor
            key={editing.mode === 'edit' ? editing.type.id : 'new'}
            type={editing.mode === 'edit' ? editing.type : null}
            rubrics={rubrics}
            onSave={handleSave}
            onCancel={() => setEditing(null)}
          />
        </div>
      )}

      {types.length === 0 ? (
        <p className="empty-state">
          No writing types yet. Add one so you can choose it for a question.
        </p>
      ) : (
        <ul className="settings-list">
          {types.map((type) => {
            const rubricName =
              rubricNames.get(type.rubricId) ?? 'Missing rubric';
            const unitLabel =
              type.countUnit === 'words' ? 'words' : 'characters';
            const confirming = confirmingId === type.id;
            return (
              <li key={type.id} className="settings-row">
                <div className="settings-row__main">
                  <h3 className="settings-row__title">{type.name}</h3>
                  <p className="muted-text">
                    {type.defaultMinutes} min ·{' '}
                    {type.minCount === 0
                      ? `no minimum (${unitLabel})`
                      : `minimum ${type.minCount} ${unitLabel}`}{' '}
                    · Rubric: {rubricName}
                  </p>
                </div>
                {confirming ? (
                  <InlineConfirm
                    label="Confirm delete writing type"
                    message={`Delete “${type.name}”? Questions that use it must be moved or deleted first.`}
                    confirmLabel="Delete writing type"
                    busyLabel="Deleting…"
                    busy={deletingId === type.id}
                    onConfirm={() => void handleDelete(type)}
                    onCancel={() => {
                      setConfirmingId(null);
                      setActionError(null);
                    }}
                  />
                ) : (
                  <div className="settings-row__actions">
                    <button
                      type="button"
                      className="button button--secondary button--small"
                      onClick={() => {
                        setNotice(null);
                        setActionError(null);
                        setConfirmingId(null);
                        setEditing({ mode: 'edit', type });
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="button button--ghost button--ghost-danger button--small"
                      onClick={() => {
                        setActionError(null);
                        setConfirmingId(type.id);
                      }}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

interface WritingTypeEditorProps {
  type: WritingType | null;
  rubrics: Rubric[];
  onSave: (draft: WritingTypeDraft) => Promise<void>;
  onCancel: () => void;
}

function WritingTypeEditor({
  type,
  rubrics,
  onSave,
  onCancel,
}: WritingTypeEditorProps) {
  const fieldId = useId();
  const [name, setName] = useState(type?.name ?? '');
  const [defaultMinutes, setDefaultMinutes] = useState(
    String(type?.defaultMinutes ?? 30),
  );
  const [minCount, setMinCount] = useState(String(type?.minCount ?? 0));
  const [countUnit, setCountUnit] = useState<CountUnit>(
    type?.countUnit ?? 'words',
  );
  const [rubricId, setRubricId] = useState(
    type?.rubricId ?? rubrics[0]?.id ?? '',
  );
  const [errors, setErrors] = useState<WritingTypeFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const nameId = `${fieldId}-name`;
  const minutesId = `${fieldId}-minutes`;
  const minCountId = `${fieldId}-min-count`;
  const unitId = `${fieldId}-unit`;
  const rubricIdField = `${fieldId}-rubric`;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values: WritingTypeFormValues = {
      name,
      defaultMinutes,
      minCount,
      countUnit,
      rubricId,
    };
    const nextErrors = validateWritingTypeForm(values, rubrics);
    setErrors(nextErrors);
    setFormError(null);
    if (hasErrors(nextErrors)) {
      return;
    }
    setSaving(true);
    try {
      await onSave(draftFromWritingTypeForm(values));
    } catch (error) {
      setSaving(false);
      setFormError(
        error instanceof Error
          ? error.message
          : 'Could not save the writing type.',
      );
    }
  };

  return (
    <form className="form" onSubmit={(event) => void handleSubmit(event)} noValidate>
      <h3 className="settings-editor__title">
        {type ? `Edit writing type` : 'New writing type'}
      </h3>
      {formError !== null && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}
      <div className="form-grid">
        <div className="field field--wide">
          <label htmlFor={nameId}>Name</label>
          <input
            id={nameId}
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoFocus
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? `${nameId}-error` : undefined}
          />
          {errors.name && (
            <p className="field-error" id={`${nameId}-error`}>
              {errors.name}
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor={minutesId}>Default minutes</label>
          <input
            id={minutesId}
            type="number"
            inputMode="numeric"
            min={1}
            max={600}
            step={1}
            value={defaultMinutes}
            onChange={(event) => setDefaultMinutes(event.target.value)}
            aria-invalid={errors.defaultMinutes ? true : undefined}
            aria-describedby={
              errors.defaultMinutes ? `${minutesId}-error` : `${minutesId}-help`
            }
          />
          {errors.defaultMinutes ? (
            <p className="field-error" id={`${minutesId}-error`}>
              {errors.defaultMinutes}
            </p>
          ) : (
            <p className="field-help" id={`${minutesId}-help`}>
              Pre-filled countdown length; learners can still change it per
              attempt.
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor={minCountId}>Minimum count</label>
          <input
            id={minCountId}
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={minCount}
            onChange={(event) => setMinCount(event.target.value)}
            aria-invalid={errors.minCount ? true : undefined}
            aria-describedby={
              errors.minCount ? `${minCountId}-error` : `${minCountId}-help`
            }
          />
          {errors.minCount ? (
            <p className="field-error" id={`${minCountId}-error`}>
              {errors.minCount}
            </p>
          ) : (
            <p className="field-help" id={`${minCountId}-help`}>
              0 means no minimum. Being under it only warns; it never blocks
              submission.
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor={unitId}>Count unit</label>
          <select
            id={unitId}
            value={countUnit}
            onChange={(event) =>
              setCountUnit(event.target.value === 'characters' ? 'characters' : 'words')
            }
          >
            <option value="words">Words (IELTS)</option>
            <option value="characters">Characters (Han characters, Chinese)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor={rubricIdField}>Rubric</label>
          <select
            id={rubricIdField}
            value={rubricId}
            onChange={(event) => setRubricId(event.target.value)}
            aria-invalid={errors.rubricId ? true : undefined}
            aria-describedby={
              errors.rubricId ? `${rubricIdField}-error` : `${rubricIdField}-help`
            }
          >
            {rubrics.map((rubric) => (
              <option key={rubric.id} value={rubric.id}>
                {rubric.name}
              </option>
            ))}
          </select>
          {errors.rubricId ? (
            <p className="field-error" id={`${rubricIdField}-error`}>
              {errors.rubricId}
            </p>
          ) : (
            <p className="field-help" id={`${rubricIdField}-help`}>
              {rubrics.length > 0
                ? `The rubric sets the criteria, scale and rounding (${describeRounding(rubrics[0]?.rounding ?? { mode: 'down', step: 0.5 })} for ${rubrics[0]?.name ?? 'the first rubric'}).`
                : 'No rubrics exist yet. Add one under Rubrics first.'}
            </p>
          )}
        </div>
      </div>
      <div className="form-actions">
        <button type="submit" className="button button--primary" disabled={saving}>
          {saving ? 'Saving…' : type ? 'Save changes' : 'Add writing type'}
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
  );
}
