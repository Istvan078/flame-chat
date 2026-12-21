export const SEARCH_NAME_MAX_LENGTH = 60;

export function toSearchName(displayName: string | null | undefined): string {
  return String(displayName ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SEARCH_NAME_MAX_LENGTH);
}
