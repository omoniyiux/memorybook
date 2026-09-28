import type { FormState } from "@/lib/forms";

/**
 * A single, human sentence at the top of a form.
 *
 * It used to only ever speak when something went wrong, which left the
 * quieter settings forms — a changed password, a changed address — saving
 * silently and leaving the person to guess. A confirmation is as much a part
 * of telling the truth as an error is.
 */
export function FormMessage({ state }: { state: FormState }) {
  if (!state.message || (state.status !== "error" && state.status !== "success")) return null;

  const failed = state.status === "error";

  return (
    <p
      role={failed ? "alert" : "status"}
      className={`rounded-[var(--radius-button)] px-3.5 py-3 text-sm text-ink ${
        failed ? "bg-blush-soft" : "bg-sage-soft"
      }`}
    >
      {state.message}
    </p>
  );
}
