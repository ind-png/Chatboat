export const TICKET_RESOLUTION_SLA_MINUTES = 135;

export function formatLocalDateTime(
  value: string | null | undefined,
  locale = "en-IN",
): string {
  if (!value) return "Unknown";

  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
  const timestamp = new Date(hasTimezone ? value : `${value}Z`);
  if (Number.isNaN(timestamp.getTime())) return "Unknown";

  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(timestamp);
}

export function getTicketTiming(
  submittedAt: string,
  repliedAt?: string | null,
  now = new Date(),
): { elapsedMinutes: number; withinSla: boolean } | null {
  const parseTimestamp = (value: string) => {
    const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
    const timestamp = new Date(hasTimezone ? value : `${value}Z`);
    return Number.isNaN(timestamp.getTime()) ? null : timestamp;
  };

  const submitted = parseTimestamp(submittedAt);
  const ended = repliedAt ? parseTimestamp(repliedAt) : now;
  if (!submitted || !ended || ended < submitted) return null;

  const elapsedMinutes = Math.floor((ended.getTime() - submitted.getTime()) / 60_000);

  return {
    elapsedMinutes,
    withinSla: elapsedMinutes <= TICKET_RESOLUTION_SLA_MINUTES,
  };
}
