const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const dateTime = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export const formatMoney = (minor: number) => money.format(minor / 100);
export const formatDate = (iso: string) => dateTime.format(new Date(iso));

/** Converts "499.50" rupees to 49950 paise without floating point arithmetic. */
export function toMinor(value: string): number | undefined {
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return undefined;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0') || 0);
}

/** ISO timestamp to the local "YYYY-MM-DDTHH:mm" format of datetime-local inputs. */
export function toLocalInput(iso: string): string {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
