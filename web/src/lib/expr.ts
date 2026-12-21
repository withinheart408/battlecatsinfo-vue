import pegjs from '@/generated/parser.js'

/** Strips whitespace/newlines the same way the legacy site did before parsing. */
export function simplify(code: string): string {
  return code.replaceAll('\n', '').replaceAll(' ', '').replaceAll('\r', '').replaceAll('\t', '')
}

/**
 * Compiles a filter expression string into a predicate over a unit form object.
 * Uses the PEG grammar shipped with the legacy site; the produced JS code is
 * wrapped in `new Function` instead of `eval`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function compileExpression(code: string): (form: any) => any {
  const pcode = String(pegjs.parse(code || '1'))
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  return new Function('form', `return (${pcode});`) as (form: any) => any
}

/** Builds the AND/OR combined expression of the selected filter tokens. */
export function joinTokens(tokens: string[], mode: 'AND' | 'OR'): string {
  if (tokens.length === 0) return ''
  if (tokens.length === 1) return tokens[0]!
  return tokens.map(t => `(${t})`).join(mode === 'AND' ? '&&' : '||')
}

/** Picks the canonical order from `all` for the tokens present in `selected`. */
export function orderedSelection(selected: Set<string>, all: readonly string[]): string[] {
  return all.filter(t => selected.has(t))
}

/** Parses a space separated URL token list filter. */
export function parseTokenList(value: unknown, valid: readonly string[]): string[] {
  if (typeof value !== 'string') return []
  const validSet = new Set(valid)
  return value.split(/\s+/).filter(t => validSet.has(t))
}