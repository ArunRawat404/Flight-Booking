export function formatTime(iso: string): string {
  if (!iso) return '--:--';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
}

/** 24 hour time, like on a boarding pass. */
export function formatClock(iso: string): string {
  const d = new Date(iso);
  if (!iso || isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export function formatDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function formatDateLong(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function durationMinutes(dep: string, arr: string): number {
  const d = new Date(dep).getTime();
  const a = new Date(arr).getTime();
  if (isNaN(d) || isNaN(a)) return 0;
  return Math.max(0, Math.round((a - d) / 60000));
}

export function formatDuration(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

export function formatCurrency(n: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
}

/** yyyy-mm-dd in the timezone of the user. toISOString gives yesterday until 5:30 in the morning in India. */
function dateISO(date: Date): string {
  return date.toLocaleDateString('en-CA');
}

export function todayISO(): string {
  return dateISO(new Date());
}

export function tomorrowISO(): string {
  return dateISO(new Date(Date.now() + 24 * 60 * 60 * 1000));
}

export function isTodayOrFuture(iso: string): boolean {
  const d = new Date(iso);
  const now = new Date();
  return d.toDateString() === now.toDateString() || d > now;
}

export function bookingStatusColor(status: string): { bg: string; text: string; label: string } {
  switch (status) {
    case 'booked':
      return { bg: 'bg-success-100', text: 'text-success-700', label: 'Confirmed' };
    case 'initiated':
      return { bg: 'bg-gold-100', text: 'text-gold-700', label: 'Pending Payment' };
    case 'pending':
      return { bg: 'bg-gold-100', text: 'text-gold-700', label: 'Pending' };
    case 'cancelled':
      return { bg: 'bg-danger-100', text: 'text-danger-700', label: 'Cancelled' };
    default:
      return { bg: 'bg-ink-100', text: 'text-ink-600', label: status };
  }
}
