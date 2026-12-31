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

import { transformRequiresEachSample, transformSampleKey } from './transforms';

describe('transformRequiresEachSample', () => {
  it('is true for PivotByLabel only', () => {
    expect(transformRequiresEachSample('PivotByLabel')).toBe(true);
    expect(transformRequiresEachSample('MergeSeries')).toBe(false);
    expect(transformRequiresEachSample('JoinByColumnValue')).toBe(false);
  });
});

describe('transformSampleKey', () => {
  it('uses the pivot row field and an explicit row column name', () => {
    expect(
      transformSampleKey({
        kind: 'PivotByLabel',
        spec: { columnLabel: 'farm' },
      }),
    ).toEqual(['timestamp']);
    expect(
      transformSampleKey({
        kind: 'PivotByLabel',
        spec: { columnLabel: 'farm', rowField: 'step', rowColumnName: 'Step' },
      }),
    ).toEqual(['step', 'Step']);
  });

  it('is empty for other transforms and for a disabled pivot', () => {
    expect(transformSampleKey({ kind: 'JoinByColumnValue', spec: { columns: ['farm'] } })).toEqual([]);
    expect(transformSampleKey({ kind: 'MergeSeries', spec: {} })).toEqual([]);
    expect(transformSampleKey({ kind: 'MergeColumns', spec: { columns: ['a'], name: 'b' } })).toEqual([]);
    expect(transformSampleKey({ kind: 'MergeIndexedColumns', spec: { column: 'value' } })).toEqual([]);
    expect(
      transformSampleKey({
        kind: 'ExtractColumnFields',
        spec: { column: 'value', format: 'JSON' },
      }),
    ).toEqual([]);
    expect(
      transformSampleKey({
        kind: 'PivotByLabel',
        spec: { columnLabel: 'farm', disabled: true },
      }),
    ).toEqual([]);
  });
});
