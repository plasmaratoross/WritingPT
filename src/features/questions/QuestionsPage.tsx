import { usePageTitle } from '../../app/usePageTitle';
import { PhaseNotice } from '../../ui/PhaseNotice';

export function QuestionsPage() {
  usePageTitle('Questions');

  return (
    <PhaseNotice
      title="Question bank"
      arrival="Phase 2"
      summary="Save your own questions with tags and an optional image, then search and reuse them."
    />
  );
}
