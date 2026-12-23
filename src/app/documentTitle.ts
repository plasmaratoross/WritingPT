export const APP_NAME = 'Writing Lab';

/** Builds the document title. A null page title means the app name alone. */
export function formatDocumentTitle(pageTitle: string | null): string {
  return pageTitle === null ? APP_NAME : `${pageTitle} · ${APP_NAME}`;
}
