export function formatStubTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatStubDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function toDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateInputValue(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function formatPickerDate(date: Date) {
  const monthDay = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const weekday = date.toLocaleDateString(undefined, { weekday: 'short' });
  return `${monthDay}, ${weekday}`;
}

/** Trips can only be posted today through today+6 (the rolling 7-day window). */
export function getPostingDateWindow() {
  const today = new Date();
  const max = new Date(today);
  max.setDate(max.getDate() + 6);
  return { min: toDateInputValue(today), max: toDateInputValue(max) };
}

export function buildTimeSlots(stepMinutes = 15) {
  const slots: string[] = [];
  for (let minutes = 0; minutes < 24 * 60; minutes += stepMinutes) {
    const hours = String(Math.floor(minutes / 60)).padStart(2, '0');
    const mins = String(minutes % 60).padStart(2, '0');
    slots.push(`${hours}:${mins}`);
  }
  return slots;
}

export function formatTimeValue(value: string) {
  const [hours, minutes] = value.split(':').map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}
