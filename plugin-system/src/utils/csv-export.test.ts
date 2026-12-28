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

import type { DataSeries } from './csv-export';
import { exportDataAsCSV } from './csv-export';

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => resolve(String(reader.result)));
    reader.addEventListener('error', () => reject(reader.error));
    reader.readAsText(blob);
  });
}

async function exportLines(series: DataSeries[]): Promise<string[]> {
  return (await readBlob(exportDataAsCSV({ data: { series } }))).trim().split('\n');
}

function createSeries(name: string, value: number): DataSeries {
  return { name, formattedName: name, values: [[1700000000000, value]] };
}

describe('exportDataAsCSV()', () => {
  it('exports one column per series', async () => {
    expect(await exportLines([createSeries('cpu', 1), createSeries('memory', 2)])).toEqual([
      'DateTime,cpu,memory',
      '2023-11-14T22:13:20.000Z,1,2',
    ]);
  });

  it('keeps the values of every series when they have the same name', async () => {
    expect(
      await exportLines([createSeries('node-1', 1), createSeries('node-1', 2), createSeries('node-1', 3)]),
    ).toEqual(['DateTime,node-1,node-1_2,node-1_3', '2023-11-14T22:13:20.000Z,1,2,3']);
  });

  it('keeps the values of every series when their names are the same once sanitized', async () => {
    expect(await exportLines([createSeries('node 1', 1), createSeries('node_1', 2)])).toEqual([
      'DateTime,node_1,node_1_2',
      '2023-11-14T22:13:20.000Z,1,2',
    ]);
  });

  it('keeps the values of every series when their names only differ after the maximum length', async () => {
    const prefix = 'a'.repeat(255);
    expect(await exportLines([createSeries(`${prefix}b`, 1), createSeries(`${prefix}c`, 2)])).toEqual([
      `DateTime,${prefix},${prefix}_2`,
      '2023-11-14T22:13:20.000Z,1,2',
    ]);
  });

  it('does not reuse the name of another series when adding a suffix', async () => {
    expect(await exportLines([createSeries('a', 1), createSeries('a_2', 2), createSeries('a', 3)])).toEqual([
      'DateTime,a,a_2,a_3',
      '2023-11-14T22:13:20.000Z,1,2,3',
    ]);
  });
});
