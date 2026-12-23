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

import type { VariableValue, VariableDefinition } from '@perses-dev/spec';
import type { QueryParamConfig } from 'use-query-params';
import { useQueryParams } from 'use-query-params';

const variableQueryParameterPrefix = 'var-';

export function getURLQueryParamName(name: string): string {
  return `${variableQueryParameterPrefix}${name}`;
}

export function encodeVariableValue(value: VariableValue): string | null {
  if (Array.isArray(value)) {
    return value.join(',');
  }
  return value;
}

export function decodeVariableValue(value: string): VariableValue {
  if (!value) {
    return null;
  }
  const values = value.split(',');
  if (values.length === 1) {
    return values[0] as string;
  }
  return values;
}

// The text of the parameter is kept as is, because only the current definition of a variable tells
// if its commas separate several values. See getInitalValuesFromQueryParameters.
const VariableValueParam: QueryParamConfig<VariableValue> = {
  encode: encodeVariableValue,
  decode: (v) => {
    if (typeof v === 'string') {
      return v || null;
    }
    return '';
  },
};

export function useVariableQueryParams(defs: VariableDefinition[]): ReturnType<typeof useQueryParams> {
  const config: Record<string, typeof VariableValueParam> = {};
  defs.forEach((def) => {
    const name = getURLQueryParamName(def.spec.name);
    config[name] = VariableValueParam;
  });
  return useQueryParams(config, { updateType: 'replaceIn' });
}

/**
 * Get the variable values from the query parameters.
 * Only the values of the variables that allow multiple values are split on commas.
 */
export function getInitalValuesFromQueryParameters(
  queryParamValues: Record<string, VariableValue>,
  definitions: VariableDefinition[],
): Record<string, VariableValue> {
  const multipleValueNames = new Set(
    definitions.filter((def) => def.kind === 'ListVariable' && def.spec.allowMultiple).map((def) => def.spec.name),
  );
  const values: Record<string, VariableValue> = {};
  Object.keys(queryParamValues).forEach((key) => {
    const value = queryParamValues[key];
    if (!value) {
      return;
    }
    const name = key.replace(variableQueryParameterPrefix, '');
    values[name] = typeof value === 'string' && multipleValueNames.has(name) ? decodeVariableValue(value) : value;
  });
  return values;
}
