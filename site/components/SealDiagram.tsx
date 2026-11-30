/**
 * How a record reaches Bitcoin, as the ledger page describes it: a salted fingerprint, a daily
 * Merkle root chained to the day before, then an OpenTimestamps stamp in a Bitcoin block.
 */
export function SealDiagram() {
  return (
    <figure className="seal" aria-label="How a record is sealed">
      <ol>
        <li>
          <strong>Record</strong>
          <span>the signed text</span>
        </li>
        <li>
          <strong>Fingerprint</strong>
          <span>a salted hash</span>
        </li>
        <li>
          <strong>Daily root</strong>
          <span>chained to the day before</span>
        </li>
        <li className="btc">
          <strong>Bitcoin</strong>
          <span>stamped in a block</span>
        </li>
      </ol>
    </figure>
  );
}
