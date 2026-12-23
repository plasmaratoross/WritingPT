interface LoadingScreenProps {
  eyebrow: string;
  title: string;
  text?: string;
}

/** Small fallback shown while a lazy-loaded screen's code is downloading. */
export function LoadingScreen({ eyebrow, title, text }: LoadingScreenProps) {
  return (
    <section className="page-intro">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {text !== undefined && <p>{text}</p>}
    </section>
  );
}
