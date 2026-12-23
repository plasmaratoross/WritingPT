import type { RoundingRule, Rubric } from './models';

/** Label the UI must show next to every overall score. */
export const APP_ESTIMATE_LABEL = 'App estimate';

/** IELTS task band: mean of the criteria, rounded down to the nearest 0.5. */
export const HALF_BAND_DOWN: RoundingRule = Object.freeze({
  mode: 'down',
  step: 0.5,
});

export const WHOLE_BAND_DOWN: RoundingRule = Object.freeze({
  mode: 'down',
  step: 1,
});

export const HALF_BAND_NEAREST: RoundingRule = Object.freeze({
  mode: 'nearest',
  step: 0.5,
});

/**
 * The single configurable rounding function. Every overall band goes through
 * here; custom rubrics pass their own rule.
 */
export function roundScore(value: number, rule: RoundingRule): number {
  if (!Number.isFinite(value)) {
    throw new RangeError('Score value must be a finite number.');
  }
  if (!Number.isFinite(rule.step) || rule.step <= 0) {
    throw new RangeError('Rounding step must be a positive number.');
  }
  if (rule.mode !== 'down' && rule.mode !== 'nearest') {
    throw new RangeError(`Unknown rounding mode: ${String(rule.mode)}`);
  }

  // The epsilon protects against binary floating point noise such as
  // 6.5 / 0.5 evaluating to 12.999999999999998.
  const scaled = value / rule.step;
  const epsilon = 1e-9;
  const units =
    rule.mode === 'down'
      ? Math.floor(scaled + epsilon)
      : Math.floor(scaled + 0.5 + epsilon);
  const rounded = units * rule.step;
  return Number(rounded.toPrecision(12));
}

export function average(values: readonly number[]): number {
  if (values.length === 0) {
    throw new RangeError('At least one value is required.');
  }
  let total = 0;
  for (const value of values) {
    if (!Number.isFinite(value)) {
      throw new RangeError('All values must be finite numbers.');
    }
    total += value;
  }
  return total / values.length;
}

/** Task band = mean of the criterion values, rounded with the given rule. */
export function taskBand(
  criterionValues: readonly number[],
  rounding: RoundingRule = HALF_BAND_DOWN,
): number {
  return roundScore(average(criterionValues), rounding);
}

/**
 * Mock writing band = (Task 1 + 2 x Task 2) / 3, rounded down to the nearest
 * 0.5 for IELTS. Pass a different rule for a custom rubric.
 */
export function mockWritingBand(
  task1Band: number,
  task2Band: number,
  rounding: RoundingRule = HALF_BAND_DOWN,
): number {
  if (!Number.isFinite(task1Band) || !Number.isFinite(task2Band)) {
    throw new RangeError('Task bands must be finite numbers.');
  }
  return roundScore((task1Band + 2 * task2Band) / 3, rounding);
}

/** All bands a rubric allows, from scaleMin to scaleMax by step. */
export function rubricScaleValues(
  rubric: Pick<Rubric, 'scaleMin' | 'scaleMax' | 'step'>,
): number[] {
  if (
    !Number.isFinite(rubric.step) ||
    rubric.step <= 0 ||
    !Number.isFinite(rubric.scaleMin) ||
    !Number.isFinite(rubric.scaleMax) ||
    rubric.scaleMax < rubric.scaleMin
  ) {
    return [];
  }

  const steps = Math.round((rubric.scaleMax - rubric.scaleMin) / rubric.step);
  const values: number[] = [];
  for (let index = 0; index <= steps; index += 1) {
    values.push(
      Number((rubric.scaleMin + index * rubric.step).toPrecision(12)),
    );
  }
  return values;
}

/** Bands are shown with one decimal place, for example 6.0 or 6.5. */
export function formatBand(value: number): string {
  return value.toFixed(1);
}

/** Checks that a value sits on the rubric's scale and step. */
export function validateCriterionValue(rubric: Rubric, value: number): void {
  if (!Number.isFinite(value)) {
    throw new RangeError('Criterion value must be a finite number.');
  }
  if (!Number.isFinite(rubric.step) || rubric.step <= 0) {
    throw new RangeError('Rubric step must be a positive number.');
  }
  if (rubric.scaleMax < rubric.scaleMin) {
    throw new RangeError('Rubric scale maximum must not be below its minimum.');
  }
  if (value < rubric.scaleMin || value > rubric.scaleMax) {
    throw new RangeError(
      `Value ${value} is outside the rubric scale ${rubric.scaleMin}-${rubric.scaleMax}.`,
    );
  }

  const stepsFromMin = (value - rubric.scaleMin) / rubric.step;
  if (Math.abs(stepsFromMin - Math.round(stepsFromMin)) > 1e-9) {
    throw new RangeError(
      `Value ${value} does not fit the rubric step of ${rubric.step}.`,
    );
  }
}

/**
 * Overall band for any rubric: equal-weight mean of every criterion value,
 * rounded with the rubric's own rounding rule.
 */
export function rubricOverall(
  rubric: Rubric,
  values: Record<string, number>,
): number {
  if (rubric.criteria.length === 0) {
    throw new RangeError('A rubric needs at least one criterion.');
  }

  const criterionValues = rubric.criteria.map((criterion) => {
    const value = values[criterion.id];
    if (value === undefined) {
      throw new RangeError(`Missing value for criterion "${criterion.id}".`);
    }
    validateCriterionValue(rubric, value);
    return value;
  });

  return roundScore(average(criterionValues), rubric.rounding);
}
