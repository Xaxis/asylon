export function PageHead({
  eyebrow,
  title,
  lede,
  children,
  aside,
}: {
  eyebrow: string;
  title: string;
  lede?: React.ReactNode;
  children?: React.ReactNode;
  /** A picture beside the words on a wide screen, below them on a phone. */
  aside?: React.ReactNode;
}) {
  const words = (
    <>
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {lede ? <p className="lede">{lede}</p> : null}
      {children}
    </>
  );
  return (
    <header className={`page-head${aside ? " with-aside" : ""}`}>
      {aside ? (
        <div className="wrap page-head-grid">
          <div>{words}</div>
          <div className="page-head-aside">{aside}</div>
        </div>
      ) : (
        <div className="wrap">{words}</div>
      )}
    </header>
  );
}
