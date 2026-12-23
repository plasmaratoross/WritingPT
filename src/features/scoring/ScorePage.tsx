import { useParams } from 'react-router-dom';
import { usePageTitle } from '../../app/usePageTitle';
import { PhaseNotice } from '../../ui/PhaseNotice';

export function ScorePage() {
  usePageTitle('Score');
  const { attemptId } = useParams<'attemptId'>();

  return (
    <PhaseNotice
      title="Self-scoring"
      arrival="Phase 4"
      summary="Read the submitted text beside the rubric, score each criterion and keep notes as evidence."
    >
      <p className="route-param">
        Attempt from the route: <code>{attemptId ?? 'unknown'}</code>
      </p>
    </PhaseNotice>
  );
}
