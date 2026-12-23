import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePageTitle } from '../../app/usePageTitle';
import {
  addQuestion,
  deleteQuestion,
  listQuestions,
  listWritingTypes,
  updateQuestion,
} from '../../data';
import type { Question, WritingType } from '../../domain/models';
import { filterQuestions, type QuestionDraft } from '../../domain/questions';
import { StartAttemptPanel } from '../writing/StartAttemptPanel';
import { QuestionCard } from './QuestionCard';
import { QuestionEditor } from './QuestionEditor';

type LoadState = 'loading' | 'ready' | 'error';
type EditorState =
  | { mode: 'new' }
  | { mode: 'edit'; question: Question }
  | null;

export function QuestionsPage() {
  usePageTitle('Questions');
  const navigate = useNavigate();

  const [questions, setQuestions] = useState<Question[]>([]);
  const [writingTypes, setWritingTypes] = useState<WritingType[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorState>(null);
  const [startingQuestion, setStartingQuestion] = useState<Question | null>(null);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [loadedQuestions, loadedTypes] = await Promise.all([
      listQuestions(),
      listWritingTypes(),
    ]);
    setQuestions(loadedQuestions);
    setWritingTypes(loadedTypes);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [loadedQuestions, loadedTypes] = await Promise.all([
          listQuestions(),
          listWritingTypes(),
        ]);
        if (cancelled) {
          return;
        }
        setQuestions(loadedQuestions);
        setWritingTypes(loadedTypes);
        setLoadState('ready');
      } catch (error) {
        if (cancelled) {
          return;
        }
        setLoadError(
          error instanceof Error ? error.message : 'Could not load your questions.',
        );
        setLoadState('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRetry = () => {
    setLoadState('loading');
    setLoadError(null);
    void loadData().then(
      () => setLoadState('ready'),
      (error: unknown) => {
        setLoadError(
          error instanceof Error ? error.message : 'Could not load your questions.',
        );
        setLoadState('error');
      },
    );
  };

  const typeNames = useMemo(
    () => new Map(writingTypes.map((type) => [type.id, type.name])),
    [writingTypes],
  );
  const filteredQuestions = useMemo(
    () => filterQuestions(questions, { query, typeId: typeFilter === '' ? null : typeFilter }),
    [questions, query, typeFilter],
  );
  const isFiltering = query.trim() !== '' || typeFilter !== '';

  const clearFilters = () => {
    setQuery('');
    setTypeFilter('');
  };

  const openNewEditor = () => {
    setNotice(null);
    setStartingQuestion(null);
    setEditor({ mode: 'new' });
  };

  const openEditEditor = (question: Question) => {
    setNotice(null);
    setStartingQuestion(null);
    setEditor({ mode: 'edit', question });
  };

  const openStartPanel = (question: Question) => {
    setNotice(null);
    setEditor(null);
    setStartingQuestion(question);
  };

  const startingType =
    startingQuestion === null
      ? undefined
      : writingTypes.find((type) => type.id === startingQuestion.typeId);

  const handleSave = async (draft: QuestionDraft, imageBlob: Blob | null) => {
    if (editor?.mode === 'edit') {
      const updated = await updateQuestion(editor.question.id, {
        ...draft,
        imageBlob,
      });
      setQuestions((previous) => [
        updated,
        ...previous.filter((question) => question.id !== updated.id),
      ]);
      setEditor(null);
      setNotice(`Saved “${updated.title}”.`);
      return;
    }

    const created = await addQuestion(
      imageBlob === null ? draft : { ...draft, imageBlob },
    );
    setQuestions((previous) => [created, ...previous]);
    setEditor(null);
    setNotice(`Added “${created.title}”.`);
  };

  const handleDelete = async (question: Question) => {
    await deleteQuestion(question.id);
    setQuestions((previous) =>
      previous.filter((item) => item.id !== question.id),
    );
    setEditor((current) =>
      current?.mode === 'edit' && current.question.id === question.id
        ? null
        : current,
    );
    setNotice(`Deleted “${question.title}”.`);
  };

  return (
    <div className="page-stack">
      <section className="page-header">
        <div className="page-header__text">
          <p className="eyebrow">Question bank</p>
          <h1>Questions</h1>
          <p className="lead">
            Save your own practice questions with tags and an optional image,
            then reuse them any time.
          </p>
        </div>
        <button type="button" className="button button--primary" onClick={openNewEditor}>
          New question
        </button>
      </section>

      {notice !== null && (
        <p className="status-message" role="status">
          {notice}
        </p>
      )}

      {startingQuestion !== null && (
        <StartAttemptPanel
          key={startingQuestion.id}
          question={startingQuestion}
          type={startingType}
          onCancel={() => setStartingQuestion(null)}
          onStarted={(attemptId) => navigate(`/write/${attemptId}`)}
        />
      )}

      {editor !== null && (
        <QuestionEditor
          key={editor.mode === 'edit' ? editor.question.id : 'new'}
          question={editor.mode === 'edit' ? editor.question : null}
          writingTypes={writingTypes}
          onSave={handleSave}
          onCancel={() => setEditor(null)}
        />
      )}

      {loadState === 'loading' && (
        <p className="empty-state" role="status">
          Loading questions…
        </p>
      )}

      {loadState === 'error' && (
        <section className="error-panel" role="alert">
          <h2>Could not load your questions</h2>
          <p>{loadError ?? 'Something went wrong while reading local storage.'}</p>
          <div>
            <button
              type="button"
              className="button button--primary"
              onClick={handleRetry}
            >
              Try again
            </button>
          </div>
        </section>
      )}

      {loadState === 'ready' && (
        <>
          {questions.length === 0 ? (
            <section className="empty-state card" aria-labelledby="empty-bank-heading">
              <h2 id="empty-bank-heading">No questions yet</h2>
              <p>
                Add your first question to start building your practice bank.
                You can attach an image for Task 1 charts and maps.
              </p>
              <div>
                <button
                  type="button"
                  className="button button--primary"
                  onClick={openNewEditor}
                >
                  Add your first question
                </button>
              </div>
            </section>
          ) : (
            <>
              <div className="toolbar" role="search" aria-label="Filter questions">
                <div className="field field--inline">
                  <label htmlFor="question-search">Search questions</label>
                  <input
                    id="question-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Title, prompt or tag"
                  />
                </div>
                <div className="field field--inline">
                  <label htmlFor="question-type-filter">Writing type</label>
                  <select
                    id="question-type-filter"
                    value={typeFilter}
                    onChange={(event) => setTypeFilter(event.target.value)}
                  >
                    <option value="">All types</option>
                    {writingTypes.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.name}
                      </option>
                    ))}
                  </select>
                </div>
                {isFiltering && (
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={clearFilters}
                  >
                    Clear filters
                  </button>
                )}
                <p className="toolbar__count" aria-live="polite">
                  {isFiltering
                    ? `${filteredQuestions.length} of ${questions.length} shown`
                    : `${questions.length} ${questions.length === 1 ? 'question' : 'questions'}`}
                </p>
              </div>

              {filteredQuestions.length === 0 ? (
                <section className="empty-state card" aria-labelledby="no-match-heading">
                  <h2 id="no-match-heading">No questions match your search</h2>
                  <p>Try a different word or clear the filters to see every question.</p>
                  <div>
                    <button
                      type="button"
                      className="button button--secondary"
                      onClick={clearFilters}
                    >
                      Clear search and filters
                    </button>
                  </div>
                </section>
              ) : (
                <div className="question-list">
                  {filteredQuestions.map((question) => (
                    <QuestionCard
                      key={`${question.id}:${question.updatedAt}`}
                      question={question}
                      typeName={typeNames.get(question.typeId) ?? 'Unknown type'}
                      onStart={openStartPanel}
                      onEdit={openEditEditor}
                      onDelete={handleDelete}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
