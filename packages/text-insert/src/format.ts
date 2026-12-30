const pad = (value: number): string => String(value).padStart(2, '0');

/** Write a date and time in local time, with the 24-hour clock. A format that is not known gives `iso`. */
export function formatDateTime(date: Date, format: string, culture: string): string {
	const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
	if (format === 'date') return day;
	if (format === 'locale')
		return new Intl.DateTimeFormat(culture, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
	return `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
