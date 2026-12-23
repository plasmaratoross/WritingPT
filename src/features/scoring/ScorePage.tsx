import { useCallback, useId, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { usePageTitle } from '../../app/usePageTitle';
import { addScore, getAttempt, getRubric, listScores } from '../../data';
import type { Attempt, Rubric, Score } from '../../domain/models';
import { IELTS_REFERENCE_URL, RUBRIC_IDS } from '../../domain/presets';
import { parseTags } from '../../domain/questions';
import {
  APP_ESTIMATE_LABEL,
  formatBand,
  rubricOverall,
  rubricScaleValues,
} from '../../domain/scoring';
import { snapshotRubric } from '../../domain/snapshots';
import { BlobImage } from '../../ui/BlobImage';
import { formatDateTime } from '../../ui/format';
import { useAsyncData } from '../../ui/useAsyncData';

interface ScoreData {
  attempt: Attempt;
  rubric: Rubric | undefined;
  scores: Score[];
}

function isIeltsRubric(rubric: Rubric): boolean {
  return (
    rubric.id === RUBRIC_IDS.ieltsTask1 || rubric.id === RUBRIC_IDS.ieltsTask2
  );
}

export function ScorePage() {
  usePageTitle('Score');
  const { attemptId } = useParams<'attemptId'>();
  return <ScoreLoader key={attemptId ?? 'missing'} attemptId={attemptId} />;
}

function ScoreLoader({ attemptId }: { attemptId: string | undefined }) {
  const loader = useCallback(async (): Promise<ScoreData | null> => {
    if (!attemptId) {
      return null;
    }
    const attempt = await getAttempt(attemptId);
    if (!attempt) {
      return null;
    }
    const scores = await listScores(attemptId);
    const latest = scores[scores.length - 1];
    const rubric =
      (await getRubric(attempt.typeSnapshot.rubricId)) ??
      latest?.rubricSnapshot;
    return { attempt, rubric, scores };
  }, [attemptId]);

  const { state, reload } = useAsyncData(loader);

  if (state.status === 'loading') {
    return (
      <section className="page-intro" aria-labelledby="score-loading-heading">
        <p className="eyebrow">Self-scoring</p>
        <h1 id="score-loading-heading">Loading attempt…</h1>
      </section>
    );
  }

  if (state.status === 'error') {
    return (
      <section className="error-panel" role="alert">
        <p className="eyebrow">Self-scoring</p>
        <h1>Could not load this attempt</h1>
        <p>{state.message}</p>
        <div className="form-actions">
          <button type="button" className="button button--primary" onClick={reload}>
            Try again
          </button>
          <Link className="button button--secondary" to="/history">
            Back to history
          </Link>
        </div>
      </section>
    );
  }

  const data = state.data;
  if (data === null) {
    return (
      <section className="empty-state card" aria-labelledby="score-missing-heading">
        <p className="eyebrow">Self-scoring</p>
        <h1 id="score-missing-heading">Attempt not found</h1>
        <p>This attempt does not exist in this browser, or it was removed.</p>
        <p>
          <Link className="button button--primary" to="/history">
            Back to history
          </Link>
        </p>
      </section>
    );
  }

  if (data.attempt.status !== 'submitted') {
    return (
      <section className="empty-state card" aria-labelledby="score-draft-heading">
        <p className="eyebrow">Self-scoring</p>
        <h1 id="score-draft-heading">{data.attempt.questionSnapshot.title}</h1>
        <p>
          This attempt is still a draft. Finish and submit it before scoring;
          submitted text cannot be changed afterwards.
        </p>
        <div className="form-actions">
          <Link
            className="button button--primary"
            to={`/write/${data.attempt.id}`}
          >
            Resume writing
          </Link>
          <Link className="button button--secondary" to="/history">
            Back to history
          </Link>
        </div>
      </section>
    );
  }

  if (!data.rubric) {
    return (
      <section className="error-panel" role="alert">
        <p className="eyebrow">Self-scoring</p>
        <h1>No rubric found for this attempt</h1>
        <p>
          The writing type for this attempt points at a rubric that no longer
          exists. Add the rubric again in Settings.
        </p>
        <Link className="button button--primary" to="/settings">
          Open settings
        </Link>
      </section>
    );
  }

  return (
    <ScoreWorkspace
      attempt={data.attempt}
      rubric={data.rubric}
      initialScores={data.scores}
    />
  );
}

interface ScoreWorkspaceProps {
  attempt: Attempt;
  rubric: Rubric;
  initialScores: Score[];
}

function ScoreWorkspace({ attempt, rubric, initialScores }: ScoreWorkspaceProps) {
  const fieldId = useId();
  const [scores, setScores] = useState<Score[]>(initialScores);
  const [values, setValues] = useState<Record<string, number>>({});
  const [comments, setComments] = useState<Record<string, string>>({});
  const [tagsInput, setTagsInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const scaleValues = useMemo(() => rubricScaleValues(rubric), [rubric]);
  const complete = rubric.criteria.every(
    (criterion) => values[criterion.id] !== undefined,
  );

  let previewOverall: number | null = null;
  if (complete) {
    try {
      previewOverall = rubricOverall(rubric, values);
    } catch {
      previewOverall = null;
    }
  }

  const unitLabel =
    attempt.typeSnapshot.countUnit === 'words' ? 'words' : 'characters';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaveError(null);
    setNotice(null);

    if (!complete) {
      setSaveError('Choose a band for every criterion before saving.');
      return;
    }

    const scoreValues: Record<string, number> = {};
    const scoreComments: Record<string, string> = {};
    for (const criterion of rubric.criteria) {
      const band = values[criterion.id];
      if (band === undefined) {
        setSaveError('Choose a band for every criterion before saving.');
        return;
      }
      scoreValues[criterion.id] = band;
      scoreComments[criterion.id] = (comments[criterion.id] ?? '').trim();
    }

    let overall: number;
    try {
      overall = rubricOverall(rubric, scoreValues);
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : 'Could not calculate the score.',
      );
      return;
    }

    const previous = scores[scores.length - 1];
    const createdAt = Math.max(Date.now(), (previous?.createdAt ?? 0) + 1);

    setSaving(true);
    try {
      const saved = await addScore({
        attemptId: attempt.id,
        rubricSnapshot: snapshotRubric(rubric),
        values: scoreValues,
        overall,
        comments: scoreComments,
        errorTags: parseTags(tagsInput),
        createdAt,
      });
      setScores((current) => [...current, saved]);
      setValues({});
      setComments({});
      setTagsInput('');
      setNotice(`Score saved. ${APP_ESTIMATE_LABEL}: ${formatBand(saved.overall)}.`);
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : 'Could not save the score.',
      );
    } finally {
      setSaving(false);
    }
  };

  const image = attempt.questionSnapshot.imageBlob;

  return (
    <div className="page-stack">
      <section className="page-header">
        <div className="page-header__text">
          <p className="eyebrow">Self-scoring</p>
          <h1>{attempt.questionSnapshot.title}</h1>
          <div className="meta-row">
            <span className="badge">{attempt.typeSnapshot.name}</span>
            <span
              className={
                attempt.mode === 'exam' ? 'badge badge--exam' : 'badge badge--muted'
              }
            >
              {attempt.mode === 'exam' ? 'Exam' : 'Practice'}
            </span>
            {attempt.submittedAt !== undefined && (
              <span className="muted-text">
                Submitted {formatDateTime(attempt.submittedAt)}
              </span>
            )}
            <span className="muted-text">
              {attempt.count} {unitLabel}
            </span>
          </div>
        </div>
        <Link className="button button--secondary" to="/history">
          Back to history
        </Link>
      </section>

      <div className="score-layout">
        <div className="score-sidebar">
          <section className="card score-question" aria-labelledby="score-question-heading">
            <h2 id="score-question-heading">Question</h2>
            <p className="write-question__prompt">{attempt.questionSnapshot.prompt}</p>
            {image !== undefined && (
              <div className="write-question__media">
                <BlobImage
                  blob={image}
                  alt={`Image for ${attempt.questionSnapshot.title}`}
                  className="write-question__image"
                />
              </div>
            )}
          </section>

          <section className="card score-answer" aria-labelledby="score-answer-heading">
            <div className="score-answer__header">
              <h2 id="score-answer-heading">Submitted text</h2>
              <span className="muted-text">Read only</span>
            </div>
            {attempt.text.trim() === '' ? (
              <p className="muted-text">No text was submitted.</p>
            ) : (
              <div className="submitted-text" tabIndex={0} aria-label="Submitted text">
                {attempt.text}
              </div>
            )}
          </section>
        </div>

        <div className="score-rubric">
          <section className="card panel" aria-labelledby="rubric-form-heading">
            <div className="panel__header">
              <p className="eyebrow">{scores.length > 0 ? 'Re-score' : 'First score'}</p>
              <h2 id="rubric-form-heading">{rubric.name}</h2>
              <p className="muted-text">
                Whole scale {rubric.scaleMin}–{rubric.scaleMax}, step {rubric.step}.{' '}
                {scores.length > 0
                  ? 'Saving adds a new score; earlier scores are never overwritten.'
                  : 'Score each criterion, then save. You can score the same text again later.'}
              </p>
            </div>

            {notice !== null && (
              <p className="status-message" role="status">
                {notice}
              </p>
            )}

            <form className="form" onSubmit={(event) => void handleSubmit(event)} noValidate>
              {saveError !== null && (
                <p className="form-error" role="alert">
                  {saveError}
                </p>
              )}

              {rubric.criteria.map((criterion) => {
                const bandId = `${fieldId}-${criterion.id}-band`;
                const notesId = `${fieldId}-${criterion.id}-notes`;
                const selected = values[criterion.id];
                return (
                  <fieldset key={criterion.id} className="criterion">
                    <legend>{criterion.name}</legend>
                    {criterion.hints.length > 0 && (
                      <ul
                        className="checklist"
                        aria-label={`${criterion.name} checklist`}
                      >
                        {criterion.hints.map((hint) => (
                          <li key={hint}>{hint}</li>
                        ))}
                      </ul>
                    )}
                    <div className="criterion__fields">
                      <div className="field field--band">
                        <label htmlFor={bandId}>Band</label>
                        <select
                          id={bandId}
                          value={selected !== undefined ? String(selected) : ''}
                          onChange={(event) => {
                            const raw = event.target.value;
                            setValues((current) => {
                              const next = { ...current };
                              if (raw === '') {
                                delete next[criterion.id];
                              } else {
                                next[criterion.id] = Number(raw);
                              }
                              return next;
                            });
                          }}
                        >
                          <option value="">Choose band</option>
                          {scaleValues.map((band) => (
                            <option key={band} value={String(band)}>
                              {formatBand(band)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor={notesId}>Notes and evidence</label>
                        <textarea
                          id={notesId}
                          rows={2}
                          value={comments[criterion.id] ?? ''}
                          onChange={(event) =>
                            setComments((current) => ({
                              ...current,
                              [criterion.id]: event.target.value,
                            }))
                          }
                          placeholder="What in your text supports this band?"
                        />
                      </div>
                    </div>
                  </fieldset>
                );
              })}

              <div className="field">
                <label htmlFor={`${fieldId}-tags`}>Error tags (optional)</label>
                <input
                  id={`${fieldId}-tags`}
                  type="text"
                  value={tagsInput}
                  onChange={(event) => setTagsInput(event.target.value)}
                  placeholder="article, tense, cohesion"
                  aria-describedby={`${fieldId}-tags-help`}
                />
                <p className="field-help" id={`${fieldId}-tags-help`}>
                  Separate tags with commas. They appear in History and Progress.
                </p>
              </div>

              <div className="score-preview" aria-live="polite">
                <span className="score-preview__label">{APP_ESTIMATE_LABEL}</span>
                <span className="score-preview__value">
                  {previewOverall !== null ? formatBand(previewOverall) : '—'}
                </span>
                <span className="muted-text">
                  {previewOverall !== null
                    ? 'Equal-weight mean of the criteria, rounded with this rubric’s rule.'
                    : 'Choose a band for every criterion to see the overall.'}
                </span>
              </div>

              {isIeltsRubric(rubric) && (
                <p className="field-help">
                  Checklist hints are short original self-checks, not official band
                  descriptors. Read the official descriptors on{' '}
                  <a href={IELTS_REFERENCE_URL} target="_blank" rel="noreferrer">
                    ielts.org
                  </a>
                  .
                </p>
              )}

              <div className="form-actions">
                <button type="submit" className="button button--primary" disabled={saving}>
                  {saving
                    ? 'Saving…'
                    : scores.length > 0
                      ? 'Save another score'
                      : 'Save score'}
                </button>
              </div>
            </form>
          </section>

          <section className="score-history" aria-labelledby="previous-scores-heading">
            <h2 id="previous-scores-heading">Previous scores</h2>
            {scores.length === 0 ? (
              <p className="empty-state card">
                No scores yet. Save your first self-assessment with the rubric.
              </p>
            ) : (
              <ol className="score-list">
                {[...scores].reverse().map((score, reverseIndex) => {
                  const chronologicalNumber = scores.length - reverseIndex;
                  return (
                    <li key={score.id} className="card score-card">
                      <div className="score-card__header">
                        <h3>Score {chronologicalNumber}</h3>
                        <span className="score-card__overall">
                          <strong>{formatBand(score.overall)}</strong>{' '}
                          <span className="muted-text">{APP_ESTIMATE_LABEL}</span>
                        </span>
                      </div>
                      <p className="muted-text">
                        {formatDateTime(score.createdAt)} · {score.rubricSnapshot.name}
                      </p>
                      <dl className="score-criteria">
                        {score.rubricSnapshot.criteria.map((criterion) => {
                          const band = score.values[criterion.id];
                          const comment = score.comments[criterion.id] ?? '';
                          return (
                            <div key={criterion.id} className="score-criterion">
                              <dt>{criterion.name}</dt>
                              <dd>
                                <strong>
                                  {band !== undefined ? formatBand(band) : '—'}
                                </strong>
                                {comment !== '' && (
                                  <span className="score-comment">{comment}</span>
                                )}
                              </dd>
                            </div>
                          );
                        })}
                      </dl>
                      {score.errorTags.length > 0 && (
                        <ul className="tag-list" aria-label="Error tags">
                          {score.errorTags.map((tag) => (
                            <li key={tag} className="tag">
                              {tag}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
