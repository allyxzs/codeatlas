export function timestamp() {
  return Date.now();
}
export function calendarDay(time: number) {
  return new Date(time).toISOString().slice(0, 10);
}
