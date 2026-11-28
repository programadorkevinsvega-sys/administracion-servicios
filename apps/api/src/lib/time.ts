export function nowIso(): string {
  return new Date().toISOString();
}

export function addMinutesIso(baseIso: string, minutes: number): string {
  return new Date(new Date(baseIso).getTime() + minutes * 60_000).toISOString();
}
