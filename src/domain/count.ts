import type { CountUnit } from './models';

const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
const HAN_CHARACTER = /\p{Script=Han}/gu;

/**
 * Words: split on whitespace and count tokens containing at least one letter
 * or digit. Punctuation-only tokens such as a dash are ignored.
 */
export function countWords(text: string): number {
  const trimmed = text.trim();
  if (trimmed === '') {
    return 0;
  }

  let count = 0;
  for (const token of trimmed.split(/\s+/u)) {
    if (LETTER_OR_DIGIT.test(token)) {
      count += 1;
    }
  }
  return count;
}

/** Characters mode (Chinese): count Han characters only. */
export function countHanCharacters(text: string): number {
  return text.match(HAN_CHARACTER)?.length ?? 0;
}

export function countText(text: string, unit: CountUnit): number {
  return unit === 'words' ? countWords(text) : countHanCharacters(text);
}

/**
 * Being under the minimum is a warning only. Nothing in the domain or data
 * layer blocks submission for a short text; the UI shows the warning.
 */
export function isBelowMinimum(count: number, minCount: number): boolean {
  return minCount > 0 && count < minCount;
}
