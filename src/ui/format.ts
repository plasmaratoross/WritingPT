const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const shortDateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
});

export function formatDate(timestamp: number): string {
  return dateFormatter.format(timestamp);
}

export function formatShortDate(timestamp: number): string {
  return shortDateFormatter.format(timestamp);
}

export function formatDateTime(timestamp: number): string {
  return dateTimeFormatter.format(timestamp);
}
