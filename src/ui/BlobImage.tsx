import { useEffect, useState } from 'react';

interface BlobImageProps {
  blob: Blob;
  alt: string;
  className?: string;
}

/**
 * Displays an image stored as a Blob. The object URL is created inside an
 * effect and revoked on cleanup, so React StrictMode's extra mount/unmount
 * pass in development is safe. Pass a `key` that changes with the blob when
 * the same component may receive a different image.
 */
export function BlobImage({ blob, alt, className }: BlobImageProps) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(blob);
    // Syncing with the browser's object-URL store is exactly what this effect is for.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  if (src === null) {
    return null;
  }
  return <img src={src} alt={alt} className={className} />;
}
