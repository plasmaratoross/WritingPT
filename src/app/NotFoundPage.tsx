import { Link } from 'react-router-dom';
import { usePageTitle } from './usePageTitle';

export function NotFoundPage() {
  usePageTitle('Page not found');

  return (
    <section className="page-intro" aria-labelledby="page-title">
      <p className="eyebrow">404</p>
      <h1 id="page-title">Page not found</h1>
      <p className="lead">
        That address does not match any screen in Writing Lab.
      </p>
      <p>
        <Link className="button button--primary" to="/">
          Back to home
        </Link>
      </p>
    </section>
  );
}
