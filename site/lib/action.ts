/** What a server action returns to its form. */
export type ActionState = { ok: boolean; message: string; at?: number } | null;

export const done = (message: string): ActionState => ({ ok: true, message, at: Date.now() });
export const failed = (message: string): ActionState => ({ ok: false, message, at: Date.now() });

/** The first problem zod found, in words a person can act on. */
export function firstIssue(error: { issues: { path: PropertyKey[]; message: string }[] }): string {
  const i = error.issues[0];
  return i ? i.message : "Please check the form.";
}
