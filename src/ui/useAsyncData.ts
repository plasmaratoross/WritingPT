import { useCallback, useEffect, useState } from 'react';

export type AsyncState<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'error'; message: string };

export interface AsyncData<T> {
  state: AsyncState<T>;
  reload: () => void;
}

/**
 * Loads async page data with loading / ready / error states and a retry that
 * puts the page back into the loading state. `loader` must be stable (wrap it
 * in useCallback).
 */
export function useAsyncData<T>(loader: () => Promise<T>): AsyncData<T> {
  const [state, setState] = useState<AsyncState<T>>({ status: 'loading' });
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await loader();
        if (!cancelled) {
          setState({ status: 'ready', data });
        }
      } catch (error) {
        if (!cancelled) {
          setState({
            status: 'error',
            message:
              error instanceof Error && error.message !== ''
                ? error.message
                : 'Something went wrong while loading data.',
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loader, reloadToken]);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setReloadToken((token) => token + 1);
  }, []);

  return { state, reload };
}
