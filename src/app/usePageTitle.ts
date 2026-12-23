import { useEffect } from 'react';
import { formatDocumentTitle } from './documentTitle';

/** Sets the browser tab title for the current screen. */
export function usePageTitle(pageTitle: string | null): void {
  useEffect(() => {
    document.title = formatDocumentTitle(pageTitle);
  }, [pageTitle]);
}
