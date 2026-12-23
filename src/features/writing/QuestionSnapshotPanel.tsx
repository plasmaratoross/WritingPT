import type { AttemptMode, QuestionSnapshot } from '../../domain/models';
import { BlobImage } from '../../ui/BlobImage';

interface QuestionSnapshotPanelProps {
  snapshot: QuestionSnapshot;
  typeName: string;
  mode: AttemptMode;
}

/** The frozen question shown beside the editor while writing or after submitting. */
export function QuestionSnapshotPanel({
  snapshot,
  typeName,
  mode,
}: QuestionSnapshotPanelProps) {
  return (
    <aside className="card write-question" aria-label="Question">
      <div className="write-question__meta">
        <span className="badge">{typeName}</span>
        <span className={mode === 'exam' ? 'badge badge--exam' : 'badge badge--muted'}>
          {mode === 'exam' ? 'Exam' : 'Practice'}
        </span>
      </div>
      <h1 className="write-question__title">{snapshot.title}</h1>
      <p className="write-question__prompt">{snapshot.prompt}</p>
      {snapshot.imageBlob !== undefined && (
        <div className="write-question__media">
          <BlobImage
            blob={snapshot.imageBlob}
            alt={`Image for ${snapshot.title}`}
            className="write-question__image"
          />
        </div>
      )}
      {snapshot.tags.length > 0 && (
        <ul className="tag-list" aria-label="Tags">
          {snapshot.tags.map((tag) => (
            <li key={tag} className="tag">
              {tag}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
