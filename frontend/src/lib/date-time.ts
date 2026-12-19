export const TICKET_RESOLUTION_SLA_MINUTES = 135;

function parseTimestamp(value: string): Date | null {
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
  const timestamp = new Date(hasTimezone ? value : `${value}Z`);
  return Number.isNaN(timestamp.getTime()) ? null : timestamp;
}

export function formatLocalDateTime(
  value: string | null | undefined,
  locale = "en-IN",
): string {
  if (!value) return "Unknown";

  const timestamp = parseTimestamp(value);
  if (!timestamp) return "Unknown";

  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(timestamp);
}

export function isWithinTicketResolutionSla(
  submittedAt: string,
  repliedAt: string | null | undefined,
): { elapsedMinutes: number; withinSla: boolean } | null {
  if (!repliedAt) return null;

  const submitted = parseTimestamp(submittedAt);
  const replied = parseTimestamp(repliedAt);
  if (!submitted || !replied || replied < submitted) return null;

  const elapsedMinutes = Math.floor((replied.getTime() - submitted.getTime()) / 60_000);
  return {
    elapsedMinutes,
    withinSla: elapsedMinutes <= TICKET_RESOLUTION_SLA_MINUTES,
  };
}
