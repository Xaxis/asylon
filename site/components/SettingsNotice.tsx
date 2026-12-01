import Link from "next/link";
import type { Choice } from "@/lib/choice";

/**
 * Says plainly, beside the chosen regions, when they follow the founder's settings rather than the
 * research's own rule, and what that rule picks; with `people`, also when the village size is the
 * founder's. Renders nothing when only the published defaults are in force, or when the settings
 * could not be read.
 */
export function SettingsNotice({
  c,
  people = false,
  choice = true,
  className = "note",
}: {
  c: Choice;
  people?: boolean;
  choice?: boolean;
  className?: string;
}) {
  const n = c.notices;
  const parts = [choice ? n.choice : null, choice ? n.rule : null, people ? n.people : null].filter(
    (s): s is string => s !== null,
  );
  if (!parts.length) return null;
  return (
    <p className={`${className} settings-notice`} data-settings-notice="">
      {parts.join(" ")} <Link href="/location#settings">What is set, and why</Link>
    </p>
  );
}
