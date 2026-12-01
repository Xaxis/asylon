import styles from "./admin.module.css";

/**
 * Label and value pairs, one pair a row. A value too long to sit beside its label (a batch id, a
 * date and time) moves onto its own line under it instead of squeezing the label.
 */
export function Facts({ children }: { children: React.ReactNode }) {
  return <dl className={styles.facts}>{children}</dl>;
}

export function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
