import type { ReactNode } from 'react';

interface PhaseNoticeProps {
  title: string;
  /** Human-readable phase reference, for example "Phase 2". */
  arrival: string;
  summary: string;
  children?: ReactNode;
}

/**
 * Honest "not built yet" panel for routes that exist in the shell but whose
 * feature arrives in a later phase.
 */
export function PhaseNotice({
  title,
  arrival,
  summary,
  children,
}: PhaseNoticeProps) {
  return (
    <section className="page-intro" aria-labelledby="page-title">
      <p className="eyebrow">Planned for {arrival}</p>
      <h1 id="page-title">{title}</h1>
      <p className="lead">{summary}</p>
      <p className="notice">
        This screen is not built yet. It arrives in {arrival} of the project
        plan.
      </p>
      {children}
    </section>
  );
}
