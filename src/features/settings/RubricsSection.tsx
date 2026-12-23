import { useId, useState, type FormEvent } from 'react';
import { addRubric, deleteRubric, newId, updateRubric } from '../../data';
import type { RoundingMode, Rubric, WritingType } from '../../domain/models';
import {
  describeRounding,
  formatHintLines,
  hasErrors,
  rubricDraftFromForm,
  validateRubricForm,
  type CriterionFormValues,
  type RubricDraft,
  type RubricFormErrors,
  type RubricFormValues,
} from '../../domain/settings';
import { InlineConfirm } from '../../ui/InlineConfirm';

interface RubricsSectionProps {
  initialRubrics: Rubric[];
  writingTypes: WritingType[];
  onChanged: () => Promise<void>;
}

function sortRubrics(rubrics: Rubric[]): Rubric[] {
  return [...rubrics].sort((a, b) => a.name.localeCompare(b.name));
}

function newCriterion(): CriterionFormValues {
  return { key: newId(), id: `criterion-${newId()}`, name: '', hints: '' };
}

export function RubricsSection({
  initialRubrics,
  writingTypes,
  onChanged,
}: RubricsSectionProps) {
  const [rubrics, setRubrics] = useState<Rubric[]>(() =>
    sortRubrics(initialRubrics),
  );
  const [editing, setEditing] = useState<
    { mode: 'new' } | { mode: 'edit'; rubric: Rubric } | null
  >(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const usageCount = (rubricId: string) =>
    writingTypes.filter((type) => type.rubricId === rubricId).length;

  const handleSave = async (draft: RubricDraft) => {
    setActionError(null);
    if (editing?.mode === 'edit') {
      const updated = await updateRubric(editing.rubric.id, draft);
      setRubrics((current) =>
        sortRubrics(
          current.map((rubric) => (rubric.id === updated.id ? updated : rubric)),
        ),
      );
      setNotice(
        `Saved rubric “${updated.name}”. Earlier scores keep the rubric snapshot they were saved with.`,
      );
    } else {
      const created = await addRubric(draft);
      setRubrics((current) => sortRubrics([...current, created]));
      setNotice(`Added rubric “${created.name}”.`);
    }
    setEditing(null);
    await onChanged();
  };

  const handleDelete = async (rubric: Rubric) => {
    setDeletingId(rubric.id);
    setActionError(null);
    try {
      await deleteRubric(rubric.id);
      setRubrics((current) => current.filter((item) => item.id !== rubric.id));
      setConfirmingId(null);
      setNotice(`Deleted rubric “${rubric.name}”.`);
      await onChanged();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Could not delete the rubric.',
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="card panel settings-section" aria-labelledby="rubrics-heading">
      <div className="section-heading">
        <div>
          <h2 id="rubrics-heading">Rubrics</h2>
          <p className="muted-text">
            Criteria, scale and rounding for self-scoring. Criteria have equal
            weight; the overall band is their mean, rounded by the rubric’s own
            rule. Existing scores keep their old rubric snapshot.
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
          New rubric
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
          <RubricEditor
            key={editing.mode === 'edit' ? editing.rubric.id : 'new'}
            rubric={editing.mode === 'edit' ? editing.rubric : null}
            onSave={handleSave}
            onCancel={() => setEditing(null)}
          />
        </div>
      )}

      {rubrics.length === 0 ? (
        <p className="empty-state">
          No rubrics yet. Add a rubric so writing types and scoring can use it.
        </p>
      ) : (
        <ul className="settings-list">
          {rubrics.map((rubric) => {
            const used = usageCount(rubric.id);
            const confirming = confirmingId === rubric.id;
            return (
              <li key={rubric.id} className="settings-row">
                <div className="settings-row__main">
                  <h3 className="settings-row__title">{rubric.name}</h3>
                  <p className="muted-text">
                    {rubric.criteria.map((criterion) => criterion.name).join(', ')}
                  </p>
                  <p className="muted-text">
                    Bands {rubric.scaleMin}–{rubric.scaleMax}, step {rubric.step} ·{' '}
                    {describeRounding(rubric.rounding)} · Used by {used}{' '}
                    {used === 1 ? 'writing type' : 'writing types'}
                  </p>
                </div>
                {confirming ? (
                  <InlineConfirm
                    label="Confirm delete rubric"
                    message={`Delete “${rubric.name}”? Writing types using it must be changed or deleted first.`}
                    confirmLabel="Delete rubric"
                    busyLabel="Deleting…"
                    busy={deletingId === rubric.id}
                    onConfirm={() => void handleDelete(rubric)}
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
                        setEditing({ mode: 'edit', rubric });
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="button button--ghost button--ghost-danger button--small"
                      onClick={() => {
                        setActionError(null);
                        setConfirmingId(rubric.id);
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

interface RubricEditorProps {
  rubric: Rubric | null;
  onSave: (draft: RubricDraft) => Promise<void>;
  onCancel: () => void;
}

function RubricEditor({ rubric, onSave, onCancel }: RubricEditorProps) {
  const fieldId = useId();
  const [name, setName] = useState(rubric?.name ?? '');
  const [criteria, setCriteria] = useState<CriterionFormValues[]>(() =>
    rubric
      ? rubric.criteria.map((criterion) => ({
          key: newId(),
          id: criterion.id,
          name: criterion.name,
          hints: formatHintLines(criterion.hints),
        }))
      : [newCriterion()],
  );
  const [scaleMin, setScaleMin] = useState(String(rubric?.scaleMin ?? 0));
  const [scaleMax, setScaleMax] = useState(String(rubric?.scaleMax ?? 9));
  const [step, setStep] = useState(String(rubric?.step ?? 1));
  const [roundingMode, setRoundingMode] = useState<RoundingMode>(
    rubric?.rounding.mode ?? 'down',
  );
  const [roundingStep, setRoundingStep] = useState(
    String(rubric?.rounding.step ?? 0.5),
  );
  const [errors, setErrors] = useState<RubricFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const nameId = `${fieldId}-name`;
  const minId = `${fieldId}-min`;
  const maxId = `${fieldId}-max`;
  const stepId = `${fieldId}-step`;
  const roundingModeId = `${fieldId}-rounding-mode`;
  const roundingStepId = `${fieldId}-rounding-step`;

  const updateCriterion = (
    index: number,
    patch: Partial<Pick<CriterionFormValues, 'name' | 'hints'>>,
  ) => {
    setCriteria((current) =>
      current.map((criterion, itemIndex) =>
        itemIndex === index ? { ...criterion, ...patch } : criterion,
      ),
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values: RubricFormValues = {
      name,
      criteria,
      scaleMin,
      scaleMax,
      step,
      roundingMode,
      roundingStep,
    };
    const nextErrors = validateRubricForm(values);
    setErrors(nextErrors);
    setFormError(null);
    if (hasErrors(nextErrors)) {
      return;
    }
    setSaving(true);
    try {
      await onSave(rubricDraftFromForm(values));
    } catch (error) {
      setSaving(false);
      setFormError(
        error instanceof Error ? error.message : 'Could not save the rubric.',
      );
    }
  };

  return (
    <form className="form" onSubmit={(event) => void handleSubmit(event)} noValidate>
      <h3 className="settings-editor__title">
        {rubric ? 'Edit rubric' : 'New rubric'}
      </h3>
      {formError !== null && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}

      <div className="field">
        <label htmlFor={nameId}>Rubric name</label>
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

      <div className="rubric-criteria">
        {criteria.map((criterion, index) => {
          const nameFieldId = `${fieldId}-criterion-${index}-name`;
          const hintsFieldId = `${fieldId}-criterion-${index}-hints`;
          const nameError = errors.criterionNames?.[index];
          return (
            <div key={criterion.key} className="rubric-criterion-edit">
              <div className="form-grid">
                <div className="field">
                  <label htmlFor={nameFieldId}>Criterion {index + 1} name</label>
                  <input
                    id={nameFieldId}
                    type="text"
                    value={criterion.name}
                    onChange={(event) =>
                      updateCriterion(index, { name: event.target.value })
                    }
                    aria-invalid={nameError ? true : undefined}
                    aria-describedby={
                      nameError ? `${nameFieldId}-error` : undefined
                    }
                  />
                  {nameError && (
                    <p className="field-error" id={`${nameFieldId}-error`}>
                      {nameError}
                    </p>
                  )}
                </div>
                <div className="field">
                  <label htmlFor={hintsFieldId}>
                    Criterion {index + 1} hints (one per line)
                  </label>
                  <textarea
                    id={hintsFieldId}
                    rows={3}
                    value={criterion.hints}
                    onChange={(event) =>
                      updateCriterion(index, { hints: event.target.value })
                    }
                    placeholder="Short original self-check hints"
                  />
                </div>
              </div>
              <div>
                <button
                  type="button"
                  className="button button--ghost button--ghost-danger button--small"
                  onClick={() =>
                    setCriteria((current) =>
                      current.filter((_, itemIndex) => itemIndex !== index),
                    )
                  }
                  disabled={criteria.length <= 1}
                  aria-label={`Remove criterion ${index + 1}`}
                >
                  Remove
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div>
        <button
          type="button"
          className="button button--secondary button--small"
          onClick={() => setCriteria((current) => [...current, newCriterion()])}
        >
          Add criterion
        </button>
      </div>

      <div className="form-grid">
        <div className="field">
          <label htmlFor={minId}>Minimum band</label>
          <input
            id={minId}
            type="number"
            step="any"
            value={scaleMin}
            onChange={(event) => setScaleMin(event.target.value)}
            aria-invalid={errors.scaleMin ? true : undefined}
            aria-describedby={errors.scaleMin ? `${minId}-error` : undefined}
          />
          {errors.scaleMin && (
            <p className="field-error" id={`${minId}-error`}>
              {errors.scaleMin}
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor={maxId}>Maximum band</label>
          <input
            id={maxId}
            type="number"
            step="any"
            value={scaleMax}
            onChange={(event) => setScaleMax(event.target.value)}
            aria-invalid={errors.scaleMax ? true : undefined}
            aria-describedby={errors.scaleMax ? `${maxId}-error` : undefined}
          />
          {errors.scaleMax && (
            <p className="field-error" id={`${maxId}-error`}>
              {errors.scaleMax}
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor={stepId}>Band step</label>
          <input
            id={stepId}
            type="number"
            step="any"
            value={step}
            onChange={(event) => setStep(event.target.value)}
            aria-invalid={errors.step ? true : undefined}
            aria-describedby={errors.step ? `${stepId}-error` : undefined}
          />
          {errors.step && (
            <p className="field-error" id={`${stepId}-error`}>
              {errors.step}
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor={roundingModeId}>Rounding mode</label>
          <select
            id={roundingModeId}
            value={roundingMode}
            onChange={(event) =>
              setRoundingMode(event.target.value === 'nearest' ? 'nearest' : 'down')
            }
          >
            <option value="down">Round down</option>
            <option value="nearest">Round to nearest</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor={roundingStepId}>Rounding step</label>
          <input
            id={roundingStepId}
            type="number"
            step="any"
            value={roundingStep}
            onChange={(event) => setRoundingStep(event.target.value)}
            aria-invalid={errors.roundingStep ? true : undefined}
            aria-describedby={
              errors.roundingStep
                ? `${roundingStepId}-error`
                : `${roundingStepId}-help`
            }
          />
          {errors.roundingStep ? (
            <p className="field-error" id={`${roundingStepId}-error`}>
              {errors.roundingStep}
            </p>
          ) : (
            <p className="field-help" id={`${roundingStepId}-help`}>
              For example 0.5 rounds the overall band down to the nearest half
              band.
            </p>
          )}
        </div>
      </div>

      <p className="field-help">
        IELTS-style: minimum 0, maximum 9, band step 1, round down with step
        0.5, four criteria. Existing scores keep the rubric they were saved
        with; changes apply to new scores.
      </p>

      <div className="form-actions">
        <button type="submit" className="button button--primary" disabled={saving}>
          {saving ? 'Saving…' : rubric ? 'Save changes' : 'Add rubric'}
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
