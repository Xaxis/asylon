import type { Ground } from "@/lib/terrain";

function Source({ c }: { c: { label: string; url: string | undefined } }) {
  return c.url ? <a href={c.url}>{c.label}</a> : c.label;
}

/**
 * Where a region's ground in the 3D village comes from: the square's heights, the land around it
 * and the land cover, each with the notice its licence asks for. Used by the home hero and the
 * village calculator.
 */
export function GroundCredit({ land }: { land: Ground }) {
  const { around, cover } = land;
  return (
    <>
      {land.place}, from <Source c={land.source} />
      {land.attribution ? ` (${land.attribution})` : ""}; the land around it from{" "}
      {around ? (
        <>
          <Source c={around} />
          {around.notice ? ` (${around.notice})` : ""}
        </>
      ) : (
        "the same data"
      )}
      ; land cover from <Source c={cover} />
      {cover.notice ? ` (${cover.notice})` : ""}
    </>
  );
}
