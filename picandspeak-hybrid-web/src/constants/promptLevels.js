/** @typedef {2 | 3 | 4 | 5} PromptAge */
/** @typedef {'SIMPLE' | 'COMPLEX'} PromptComplexity */

export const PROMPT_AGES = Object.freeze([2, 3, 4, 5]);

export const PROMPT_COMPLEXITIES = Object.freeze(['SIMPLE', 'COMPLEX']);

export const DEFAULT_PROMPT_AGE = 4;

export const DEFAULT_PROMPT_COMPLEXITY = 'COMPLEX';

/**
 * @param {number|string} age
 * @param {string} complexity
 * @returns {string}
 */
export function buildPromptLevelKey(age, complexity) {
  return `AGE_${Number(age)}_${complexity}`;
}

export const DEFAULT_PROMPT_LEVEL = buildPromptLevelKey(
  DEFAULT_PROMPT_AGE,
  DEFAULT_PROMPT_COMPLEXITY
);

export const AGE_OPTIONS = Object.freeze(
  PROMPT_AGES.map((age) => ({
    value: String(age),
    label: `Age ${age}`,
  }))
);

export const COMPLEXITY_OPTIONS = Object.freeze([
  { value: 'SIMPLE', label: 'Simple' },
  { value: 'COMPLEX', label: 'Complex' },
]);

/** Flat list kept for any callers that still expect combined options. */
export const PROMPT_LEVELS = Object.freeze(
  PROMPT_AGES.flatMap((age) =>
    PROMPT_COMPLEXITIES.map((complexity) => ({
      value: buildPromptLevelKey(age, complexity),
      label: `Age ${age} ${complexity === 'SIMPLE' ? 'Simple' : 'Complex'}`,
    }))
  )
);

/**
 * @param {string|null|undefined} levelKey
 * @returns {{ age: number, complexity: PromptComplexity }}
 */
export function parsePromptLevelKey(levelKey) {
  const match = String(levelKey || '').match(/^AGE_([2-5])_(SIMPLE|COMPLEX)$/);
  if (!match) {
    return {
      age: DEFAULT_PROMPT_AGE,
      complexity: DEFAULT_PROMPT_COMPLEXITY,
    };
  }
  return {
    age: Number(match[1]),
    complexity: /** @type {PromptComplexity} */ (match[2]),
  };
}
