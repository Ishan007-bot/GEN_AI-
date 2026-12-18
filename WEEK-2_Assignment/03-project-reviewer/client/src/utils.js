export const formatDate = (iso) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

// A short label for the most recent review of a submission.
export function reviewLabel(summary) {
  if (!summary || !summary.latestStatus) return { text: "No review yet", tone: "none" };
  return summary.latestStatus === "approved"
    ? { text: "Latest review approved", tone: "approved" }
    : { text: "Draft awaiting approval", tone: "draft" };
}
