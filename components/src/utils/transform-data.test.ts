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

import type { Transform } from '../model';
import { transformData } from './transform-data';

function generateMockFlattenQueriesResult(): Array<Record<string, unknown>> {
  return [
    // QUERY #1
    {
      ['timestamp #1']: 1630000000,
      ['value #1']: 55,
      ['job #1']: 'job1',
      ['instance #1']: 'instance1',
    },
    {
      ['timestamp #1']: 1630000000,
      ['value #1']: 33,
      ['job #1']: 'job1',
      ['instance #1']: 'instance2',
    },
    {
      ['timestamp #1']: 1630000000,
      ['value #1']: 45,
      ['job #1']: 'job1',
      ['instance #1']: 'instance3',
    },
    // QUERY #2
    {
      ['timestamp #2']: 1630000000,
      ['value #2']: 112,
      ['job #2']: 'job1',
      ['instance #2']: 'instance1',
    },
    {
      ['timestamp #2']: 1630000000,
      ['value #2']: 20,
      ['job #2']: 'job1',
      ['instance #2']: 'instance2',
    },
    {
      ['timestamp #2']: 1630000000,
      ['value #2']: 10,
      ['job #2']: 'job1',
      ['instance #2']: 'instance3',
    },
  ];
}

describe('No Transform', () => {
  test('output should be similar to input', () => {
    const input = generateMockFlattenQueriesResult();
    const output = transformData(input, []);
    expect(output).toEqual(input);
  });
});

describe('Merge Indexed Columns Transform', () => {
  test('output should be similar to input if column does not exist', () => {
    const input = generateMockFlattenQueriesResult();

    const mergeTransform: Transform = {
      kind: 'MergeIndexedColumns',
      spec: {
        column: 'non-existent-column',
      },
    };

    const output = transformData(input, [mergeTransform]);
    expect(output).toEqual(input);
  });

  test('output should have instance column merged', () => {
    const input = generateMockFlattenQueriesResult();

    const mergeTransform: Transform = {
      kind: 'MergeIndexedColumns',
      spec: {
        column: 'instance',
      },
    };

    const result = [
      // QUERY #1
      {
        ['timestamp #1']: 1630000000,
        ['value #1']: 55,
        ['job #1']: 'job1',
        ['instance']: 'instance1',
      },
      {
        ['timestamp #1']: 1630000000,
        ['value #1']: 33,
        ['job #1']: 'job1',
        ['instance']: 'instance2',
      },
      {
        ['timestamp #1']: 1630000000,
        ['value #1']: 45,
        ['job #1']: 'job1',
        ['instance']: 'instance3',
      },
      // QUERY #2
      {
        ['timestamp #2']: 1630000000,
        ['value #2']: 112,
        ['job #2']: 'job1',
        ['instance']: 'instance1',
      },
      {
        ['timestamp #2']: 1630000000,
        ['value #2']: 20,
        ['job #2']: 'job1',
        ['instance']: 'instance2',
      },
      {
        ['timestamp #2']: 1630000000,
        ['value #2']: 10,
        ['job #2']: 'job1',
        ['instance']: 'instance3',
      },
    ];

    const output = transformData(input, [mergeTransform]);
    expect(output).toEqual(result);
  });

  test('should be able to chain merge transforms', () => {
    const input = generateMockFlattenQueriesResult();

    const transforms: Transform[] = [
      {
        kind: 'MergeIndexedColumns',
        spec: {
          column: 'timestamp',
        },
      },
      {
        kind: 'MergeIndexedColumns',
        spec: {
          column: 'value',
        },
      },
      {
        kind: 'MergeIndexedColumns',
        spec: {
          column: 'job',
        },
      },
      {
        kind: 'MergeIndexedColumns',
        spec: {
          column: 'instance',
        },
      },
    ];

    const result = [
      // QUERY #1
      {
        ['timestamp']: 1630000000,
        ['value']: 55,
        ['job']: 'job1',
        ['instance']: 'instance1',
      },
      {
        ['timestamp']: 1630000000,
        ['value']: 33,
        ['job']: 'job1',
        ['instance']: 'instance2',
      },
      {
        ['timestamp']: 1630000000,
        ['value']: 45,
        ['job']: 'job1',
        ['instance']: 'instance3',
      },
      // QUERY #2
      {
        ['timestamp']: 1630000000,
        ['value']: 112,
        ['job']: 'job1',
        ['instance']: 'instance1',
      },
      {
        ['timestamp']: 1630000000,
        ['value']: 20,
        ['job']: 'job1',
        ['instance']: 'instance2',
      },
      {
        ['timestamp']: 1630000000,
        ['value']: 10,
        ['job']: 'job1',
        ['instance']: 'instance3',
      },
    ];

    const output = transformData(input, transforms);
    expect(output).toEqual(result);
  });
});

describe('Join By Column Transform', () => {
  test('output should contain one row if column does not exist', () => {
    const input = generateMockFlattenQueriesResult();

    const joinTransform: Transform = {
      kind: 'JoinByColumnValue',
      spec: {
        columns: ['non-existent-column'],
      },
    };

    const result = [
      {
        'timestamp #1': 1630000000,
        'timestamp #2': 1630000000,
        'value #1': 45,
        'value #2': 10,
        'job #1': 'job1',
        'job #2': 'job1',
        'instance #1': 'instance3',
        'instance #2': 'instance3',
      },
    ];

    const output = transformData(input, [joinTransform]);
    expect(output).toEqual(result);
  });

  test('output should have one column joined', () => {
    const input = generateMockFlattenQueriesResult();

    const transforms: Transform[] = [
      {
        kind: 'MergeIndexedColumns',
        spec: {
          column: 'instance',
        },
      },
      {
        kind: 'JoinByColumnValue',
        spec: {
          columns: ['instance'],
        },
      },
    ];

    const result = [
      // QUERY #1
      {
        ['timestamp #1']: 1630000000,
        ['timestamp #2']: 1630000000,

        ['value #1']: 55,
        ['value #2']: 112,

        ['job #1']: 'job1',
        ['job #2']: 'job1',

        ['instance']: 'instance1',
      },
      {
        ['timestamp #1']: 1630000000,
        ['timestamp #2']: 1630000000,

        ['value #1']: 33,
        ['value #2']: 20,

        ['job #1']: 'job1',
        ['job #2']: 'job1',

        ['instance']: 'instance2',
      },
      {
        ['timestamp #1']: 1630000000,
        ['timestamp #2']: 1630000000,

        ['value #1']: 45,
        ['value #2']: 10,

        ['job #1']: 'job1',
        ['job #2']: 'job1',

        ['instance']: 'instance3',
      },
    ];

    const output = transformData(input, transforms);
    expect(output).toEqual(result);
  });

  test('output should return last entry value in case of multiple entries with same column value', () => {
    const input: Array<Record<string, unknown>> = [
      {
        timestamp: 1630000000,
        value: 55,
        job: 'job1',
        instance: 'instance1',
        devices: '/dva/1',
      },
      {
        timestamp: 1630000000,
        value: 80,
        job: 'job1',
        instance: 'instance1',
        devices: '/dva/2',
      },
      {
        timestamp: 1630000000,
        value: 166,
        job: 'job1',
        instance: 'instance1',
        devices: '/dva/3',
      },
    ];

    const joinTransform: Transform = {
      kind: 'JoinByColumnValue',
      spec: {
        columns: ['instance'],
      },
    };

    const result: Array<Record<string, unknown>> = [
      {
        timestamp: 1630000000,
        value: 166,
        job: 'job1',
        instance: 'instance1',
        devices: '/dva/3',
      },
    ];

    const output = transformData(input, [joinTransform]);
    expect(output).toEqual(result);
  });

  it('keeps one row per timestamp when PivotByLabel follows a join', () => {
    const input: Array<Record<string, unknown>> = [
      { timestamp: 100, farm: 'A', value: 1 },
      { timestamp: 100, farm: 'B', value: 2 },
      { timestamp: 200, farm: 'A', value: 3 },
      { timestamp: 200, farm: 'B', value: 4 },
    ];

    const output = transformData(input, [
      { kind: 'JoinByColumnValue', spec: { columns: ['farm'] } },
      { kind: 'PivotByLabel', spec: { columnLabel: 'farm', rowColumnName: 'Time' } },
    ]);

    expect(output).toEqual([
      { Time: 200, A: 3, B: 4 },
      { Time: 100, A: 1, B: 2 },
    ]);
  });

  it('joins across timestamps when no later transform needs each sample', () => {
    const input: Array<Record<string, unknown>> = [
      { timestamp: 100, farm: 'A', value: 1 },
      { timestamp: 200, farm: 'A', value: 3 },
    ];

    const output = transformData(input, [{ kind: 'JoinByColumnValue', spec: { columns: ['farm'] } }]);

    expect(output).toEqual([{ farm: 'A', timestamp: 200, value: 3 }]);
  });

  it('ignores a disabled PivotByLabel when joining', () => {
    const input: Array<Record<string, unknown>> = [
      { timestamp: 100, farm: 'A', value: 1 },
      { timestamp: 200, farm: 'A', value: 3 },
    ];

    const output = transformData(input, [
      { kind: 'JoinByColumnValue', spec: { columns: ['farm'] } },
      { kind: 'PivotByLabel', spec: { columnLabel: 'farm', disabled: true } },
    ]);

    expect(output).toEqual([{ farm: 'A', timestamp: 200, value: 3 }]);
  });

  it('keeps indexed timestamps apart when PivotByLabel follows', () => {
    const input: Array<Record<string, unknown>> = [
      { 'timestamp #1': 100, farm: 'A', value: 1 },
      { 'timestamp #1': 200, farm: 'A', value: 3 },
    ];

    const output = transformData(input, [
      { kind: 'JoinByColumnValue', spec: { columns: ['farm'] } },
      { kind: 'PivotByLabel', spec: { columnLabel: 'farm' } },
    ]);

    expect(output).toEqual([
      { timestamp: 200, A: 3 },
      { timestamp: 100, A: 1 },
    ]);
  });

  it('lets a join after PivotByLabel collapse rows', () => {
    const input: Array<Record<string, unknown>> = [
      { timestamp: 100, farm: 'A', value: 1 },
      { timestamp: 200, farm: 'A', value: 1 },
    ];

    const output = transformData(input, [
      { kind: 'PivotByLabel', spec: { columnLabel: 'farm' } },
      { kind: 'JoinByColumnValue', spec: { columns: ['A'] } },
    ]);

    // Pivot emits newest first, and join keeps the last row.
    expect(output).toEqual([{ A: 1, timestamp: 100 }]);
  });

  it('applies PivotByLabel to build a time × label matrix', () => {
    const input: Array<Record<string, unknown>> = [
      { timestamp: 100, farm_short: 'FARM_B', value: 0 },
      { timestamp: 100, farm_short: 'FARM_A', value: 3 },
      { timestamp: 200, farm_short: 'FARM_A', value: 7 },
      { timestamp: 200, farm_short: 'FARM_B', value: 1 },
      { timestamp: 300, farm_short: 'FARM_A', value: 12 },
      // FARM_B missing at t=300 → sparse cell
    ];

    const pivot: Transform = {
      kind: 'PivotByLabel',
      spec: {
        columnLabel: 'farm_short',
        rowField: 'timestamp',
        valueField: 'value',
        rowColumnName: 'Time',
      },
    };

    const output = transformData(input, [pivot]);
    // Newest timestamp first
    expect(output).toEqual([
      { Time: 300, FARM_A: 12 },
      { Time: 200, FARM_A: 7, FARM_B: 1 },
      { Time: 100, FARM_A: 3, FARM_B: 0 },
    ]);
  });

  it('PivotByLabel disabled is a no-op', () => {
    const input: Array<Record<string, unknown>> = [{ timestamp: 1, farm_short: 'A', value: 5 }];
    const pivot: Transform = {
      kind: 'PivotByLabel',
      spec: { columnLabel: 'farm_short', disabled: true },
    };
    const output = transformData(input, [pivot]);
    expect(output).toEqual([{ farm_short: 'A', timestamp: 1, value: 5 }]);
  });

  it('PivotByLabel treats empty rowField/valueField as defaults', () => {
    const input: Array<Record<string, unknown>> = [
      { timestamp: 10, farm_short: 'X', value: 1 },
      { timestamp: 10, farm_short: 'Y', value: 2 },
    ];
    const pivot: Transform = {
      kind: 'PivotByLabel',
      spec: {
        columnLabel: 'farm_short',
        rowField: '',
        valueField: '  ',
        rowColumnName: '',
      },
    };
    const output = transformData(input, [pivot]);
    expect(output).toEqual([{ timestamp: 10, X: 1, Y: 2 }]);
  });

  it('PivotByLabel disambiguates label colliding with row column name', () => {
    const input: Array<Record<string, unknown>> = [{ timestamp: 1, farm_short: 'Time', value: 42 }];
    const pivot: Transform = {
      kind: 'PivotByLabel',
      spec: {
        columnLabel: 'farm_short',
        rowField: 'timestamp',
        valueField: 'value',
        rowColumnName: 'Time',
      },
    };
    const output = transformData(input, [pivot]);
    expect(output).toEqual([{ Time: 1, 'Time (value)': 42 }]);
  });

  it('PivotByLabel does not treat inherited Object keys as cells', () => {
    const input: Array<Record<string, unknown>> = [
      { timestamp: 1, farm_short: 'A', value: 9 },
      // sparse: no B at t=1
    ];
    const pivot: Transform = {
      kind: 'PivotByLabel',
      spec: { columnLabel: 'farm_short', rowColumnName: 'Time' },
    };
    const output = transformData(input, [pivot]);
    expect(output[0]).toEqual({ Time: 1, A: 9 });
    expect(Object.prototype.hasOwnProperty.call(output[0], 'toString')).toBe(false);
  });

  it('PivotByLabel skips empty / whitespace-only labels', () => {
    const input: Array<Record<string, unknown>> = [
      { timestamp: 100, farm_short: '', value: 0 },
      { timestamp: 100, farm_short: '   ', value: 1 },
      { timestamp: 100, farm_short: 'A', value: 3 },
      { timestamp: 200, farm_short: 'A', value: 7 },
    ];
    const pivot: Transform = {
      kind: 'PivotByLabel',
      spec: { columnLabel: 'farm_short', rowColumnName: 'Time' },
    };
    const output = transformData(input, [pivot]);
    expect(output).toEqual([
      { Time: 200, A: 7 },
      { Time: 100, A: 3 },
    ]);
  });
});
