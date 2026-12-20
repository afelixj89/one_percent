export const weightLabel = (weight: number) => (weight === 0 ? 'Bodyweight' : `${weight} lb`);

export const setLabel = (weight: number, reps: number) => `${weightLabel(weight)} × ${reps}`;

export const percentLabel = (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;

export const dayLabel = (date: Date | string) =>
  new Date(date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
