// Copyright The Perses Authors
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import type { VariableValue } from '@perses-dev/spec';

/**
 * Option for a variable with label and value
 */
export type VariableOption = { label: string; value: string };

/**
 * State of a variable including its current value, options, and loading state
 */
export type VariableState = {
  value: VariableValue;
  /**
   * Optional compact value for human-readable text. Query interpolation continues to use `value`.
   */
  displayValue?: VariableValue;
  options?: VariableOption[];
  loading: boolean;
  error?: Error;
  /**
   * If a local variable is overriding an external variable, local var will have the flag ``overriding=true``.
   */
  overriding?: boolean;
  /**
   * If a local variable is overriding an external variable, external var will have the flag ``overridden=true``.
   */
  overridden?: boolean;
  defaultValue?: VariableValue;
  customAllValue?: string;
};

/**
 * Map of variable names to their states
 */
export type VariableStateMap = Record<string, VariableState>;

/**
 * Supported interpolation formats for variable values
 */
export enum InterpolationFormat {
  CSV = 'csv',
  DISTRIBUTED = 'distributed',
  DOUBLEQUOTE = 'doublequote',
  GLOB = 'glob',
  JSON = 'json',
  LUCENE = 'lucene',
  PERCENTENCODE = 'percentencode',
  PIPE = 'pipe',
  PROMETHEUS = 'prometheus',
  RAW = 'raw',
  REGEX = 'regex',
  SINGLEQUOTE = 'singlequote',
  SQLSTRING = 'sqlstring',
  TEXT = 'text',
  QUERYPARAM = 'queryparam',
  REGEX_LITERAL = 'regexliteral',
}

function stringToFormat(val: string | undefined): InterpolationFormat | undefined {
  if (!val) return undefined;

  const lowerVal = val.toLowerCase();
  return Object.values(InterpolationFormat).find((format) => format === lowerVal) || undefined;
}

/**
 * Interpolate an array of values with a specific format
 */
export function interpolate(values: string[], name: string, format: InterpolationFormat): string {
  switch (format) {
    case InterpolationFormat.CSV:
    case InterpolationFormat.RAW:
      return values.join(',');
    case InterpolationFormat.DISTRIBUTED: {
      const [first, ...rest] = values;
      return `${[first, ...rest.map((v) => `${name}=${v}`)].join(',')}`;
    }
    case InterpolationFormat.DOUBLEQUOTE:
      return values.map((v) => `"${v}"`).join(',');
    case InterpolationFormat.GLOB:
      return `{${values.join(',')}}`;
    case InterpolationFormat.JSON: {
      // values might contain stringified JSON objects so we need to parse them first
      // and then return a JSON stringified array to return valid JSON
      const parsedValues = values.map((v) => {
        try {
          return JSON.parse(v);
        } catch {
          return v;
        }
      });

      return JSON.stringify(parsedValues);
    }
    case InterpolationFormat.LUCENE:
      return `(${values.map((v) => `"${v}"`).join(' OR ')})`;
    case InterpolationFormat.PERCENTENCODE:
      return encodeURIComponent(values.join(','));
    case InterpolationFormat.PIPE:
      return values.join('|');
    case InterpolationFormat.REGEX: {
      const escapedRegex = values.map((v) => v.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&'));
      return `(${escapedRegex.join('|')})`;
    }
    case InterpolationFormat.REGEX_LITERAL: {
      const escapedRegex = values.map((v) => v.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\\\$&'));
      return `(${escapedRegex.join('|')})`;
    }
    case InterpolationFormat.SINGLEQUOTE:
      return values.map((v) => `'${v}'`).join(',');
    case InterpolationFormat.SQLSTRING:
      return values.map((v) => `'${v.replace(/'/g, "''")}'`).join(',');
    case InterpolationFormat.TEXT:
      return values.join(' + ');
    case InterpolationFormat.QUERYPARAM:
      return values.map((v) => `${name}=${encodeURIComponent(v)}`).join('&');
    case InterpolationFormat.PROMETHEUS:
    default:
      return `(${values.join('|')})`;
  }
}

/**
 * Replace a single variable in text with its value
 */
export function replaceVariable(
  text: string,
  varName: string,
  variableValue: VariableValue,
  varFormat?: InterpolationFormat,
): string {
  const variableSyntax = '$' + varName;
  const alternativeVariableSyntax = '${' + varName + (varFormat ? ':' + varFormat : '') + '}';

  let replaceString = '';
  if (Array.isArray(variableValue)) {
    replaceString = interpolate(variableValue, varName, varFormat || InterpolationFormat.PROMETHEUS);
  }
  if (typeof variableValue === 'string') {
    replaceString = interpolate([variableValue], varName, varFormat || InterpolationFormat.RAW);
  }
  // The replacement is given as a function to insert the value as is: in a replacement string,
  // the sequences "$$", "$&", "$`" and "$'" are not copied but replaced by something else.
  text = text.replaceAll(variableSyntax, () => replaceString);
  return text.replaceAll(alternativeVariableSyntax, () => replaceString);
}

// This regular expression is designed to identify variable references in a string.
// It supports two formats for referencing variables:
// 1. $variableName - This is a simpler format, and the regular expression captures the variable name (\w+ matches one or more word characters).
// 2. ${variableName} - This is a more complex format and the regular expression captures the variable name (\w+ matches one or more word characters) in the curly braces.
// 3. ${variableName:format} - This is a more complex format that allows specifying a format interpolation.

const VARIABLE_REGEX = /\$(\w+)|\${(\w+)(?:\.([^:^}]+))?(?::([^}]+))?}/gm;

/**
 * Returns a list of variables
 */
export function parseVariables(text: string): string[] {
  const matches = new Set<string>();
  let match;

  while ((match = VARIABLE_REGEX.exec(text)) !== null) {
    if (match) {
      if (match[1]) {
        // \$(\w+)\
        matches.add(match[1]);
      } else if (match[2]) {
        // \${(\w+)}\
        matches.add(match[2]);
      }
    }
  }
  // return unique matches
  return Array.from(matches.values());
}

/**
 * Returns a map of variable names and its format. If no format is specified, it will be undefined.
 */
export function parseVariablesAndFormat(text: string): Map<string, InterpolationFormat | undefined> {
  const matches = new Map<string, InterpolationFormat | undefined>();
  let match;

  while ((match = VARIABLE_REGEX.exec(text)) !== null) {
    if (match) {
      let format = undefined;
      if (match[4]) {
        format = match[4];
      }
      if (match[1]) {
        // \$(\w+)\
        matches.set(match[1], stringToFormat(format));
      } else if (match[2]) {
        // \${(\w+)}\
        matches.set(match[2], stringToFormat(format));
      }
    }
  }
  return matches;
}

/**
 * Replace all variables in text with their values from the variable state map
 */
export function replaceVariables(text: string, variableState: VariableStateMap): string {
  // A variable can be referenced several times with different formats, so all of its formats are kept.
  const formatsByVariable = new Map<string, Set<InterpolationFormat | undefined>>();
  for (const [, simpleName, bracedName, , format] of text.matchAll(VARIABLE_REGEX)) {
    const name = simpleName ?? bracedName;
    if (!name) continue;
    const formats = formatsByVariable.get(name) ?? new Set();
    formats.add(stringToFormat(format));
    formatsByVariable.set(name, formats);
  }

  let finalText = text;
  Array.from(formatsByVariable.keys())
    // Sorting variables by their length.
    // In order to not have a variable name have contained in another variable name.
    // i.e.: $__range replacing $__range_ms => '3600_ms' instead of '3600000'
    .toSorted((a, b) => b.length - a.length)
    .forEach((v) => {
      const variable = variableState[v];
      const formats = formatsByVariable.get(v);
      if (!variable || variable.value === undefined || !formats) return;

      // The references without a format go first: replaceVariable() also replaces $name when it is given a format.
      if (formats.delete(undefined)) {
        finalText = replaceVariable(finalText, v, variable.value);
      }
      for (const format of formats) {
        finalText = replaceVariable(finalText, v, variable.value, format);
      }
    });

  return finalText;
}

/**
 * Replace variables using their compact display values when available.
 */
export function replaceVariablesForDisplay(text: string, variableState: VariableStateMap): string {
  const displayState: VariableStateMap = {};
  for (const [name, state] of Object.entries(variableState)) {
    displayState[name] = state.displayValue === undefined ? state : { ...state, value: state.displayValue };
  }
  return replaceVariables(text, displayState);
}

/**
 * Replace dashboard variables in a URL, including those nested inside
 * percent-encoded query parameters (e.g. Explore `data=%24var`).
 *
 * 1. `replaceVariables` on the raw string (unencoded `$var` still works).
 * 2. Parse query params (URLSearchParams decodes once), expand each value,
 *    rebuild with `append` so repeated keys are preserved.
 * 3. Keep the original path/prefix before `?` so relative targets are unchanged
 *    (`?data=…`, `explore?…`, not forced `/…`).
 */
export function replaceVariablesInUrl(url: string, variableState: VariableStateMap): string {
  let result = replaceVariables(url, variableState);

  try {
    const isAbsolute = /^https?:\/\//i.test(result);
    const isProtocolRelative = result.startsWith('//');
    // Skip non-http schemes (mailto:, etc.) — only expand via step 1.
    const hasNonHttpScheme = /^[a-z][a-z0-9+.-]*:/i.test(result);
    if (!isAbsolute && !isProtocolRelative && hasNonHttpScheme) {
      return result;
    }

    const parseInput = isProtocolRelative ? `http:${result}` : result;
    const parsedUrl = new URL(parseInput, isAbsolute || isProtocolRelative ? undefined : 'http://perses.local');

    // Rebuild query in original pair order so searchParams key order is stable.
    const originalEntries = Array.from(parsedUrl.searchParams.entries());
    let changed = false;
    const replacedEntries = originalEntries.map(([key, value]) => {
      const replacedValue = replaceVariables(value, variableState);
      if (replacedValue !== value) {
        changed = true;
      }
      return [key, replacedValue] as const;
    });

    if (!changed) {
      return result;
    }

    const keysToClear = [...new Set(originalEntries.map(([key]) => key))];
    for (const key of keysToClear) {
      parsedUrl.searchParams.delete(key);
    }
    for (const [key, value] of replacedEntries) {
      parsedUrl.searchParams.append(key, value);
    }

    if (isAbsolute) {
      return parsedUrl.href;
    }
    if (isProtocolRelative) {
      return `//${parsedUrl.host}${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}`;
    }

    // Relative: preserve original substring before ?/# (do not force leading /).
    const q = result.indexOf('?');
    const h = result.indexOf('#');
    let baseEnd = result.length;
    if (q >= 0) baseEnd = q;
    else if (h >= 0) baseEnd = h;
    const base = result.slice(0, baseEnd);
    return `${base}${parsedUrl.search}${parsedUrl.hash}`;
  } catch {
    return result;
  }
}
