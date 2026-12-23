import { describe, expect, it } from 'vitest';
import {
  countHanCharacters,
  countText,
  countWords,
  isBelowMinimum,
} from './count';

describe('countWords', () => {
  it("matches the domain example: \"I don't like well-known tests — really.\" -> 6", () => {
    expect(countWords("I don't like well-known tests — really.")).toBe(6);
  });

  it('counts tokens containing at least one letter or digit', () => {
    expect(countWords('In 2024, 3 of 5 passed.')).toBe(6);
    expect(countWords('Hello... world!')).toBe(2);
    expect(countWords('A1 B2')).toBe(2);
  });

  it('ignores punctuation-only tokens', () => {
    expect(countWords('— ... ! ?')).toBe(0);
  });

  it('handles empty text and all kinds of whitespace', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('   \n\t  ')).toBe(0);
    expect(countWords('  one\n\ttwo   three  ')).toBe(3);
  });

  it('counts non-Latin letters', () => {
    expect(countWords('Tiếng Việt rất đẹp')).toBe(4);
    expect(countWords('我喜欢 学习')).toBe(2);
  });
});

describe('countHanCharacters', () => {
  it('matches the domain example: "我喜欢学习。" -> 5', () => {
    expect(countHanCharacters('我喜欢学习。')).toBe(5);
  });

  it('counts Han characters only, ignoring punctuation, Latin letters and digits', () => {
    expect(countHanCharacters('Hello 世界! 123')).toBe(2);
    expect(countHanCharacters('No Han here.')).toBe(0);
    expect(countHanCharacters('Tiếng Việt 2024')).toBe(0);
    expect(countHanCharacters('')).toBe(0);
  });
});

describe('countText', () => {
  it('picks the counter for the unit', () => {
    expect(countText("I don't like well-known tests — really.", 'words')).toBe(6);
    expect(countText('我喜欢学习。', 'characters')).toBe(5);
    expect(countText('我喜欢学习。', 'words')).toBe(1);
  });
});

describe('isBelowMinimum', () => {
  it('warns below the minimum and never for a zero minimum', () => {
    expect(isBelowMinimum(149, 150)).toBe(true);
    expect(isBelowMinimum(0, 150)).toBe(true);
    expect(isBelowMinimum(150, 150)).toBe(false);
    expect(isBelowMinimum(151, 150)).toBe(false);
    expect(isBelowMinimum(0, 0)).toBe(false);
    expect(isBelowMinimum(250, 0)).toBe(false);
  });
});
