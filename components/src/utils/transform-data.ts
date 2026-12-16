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
import { transformSampleKey } from '../model/transforms';

/*
 * Join: Regroup rows with equal cell value in a column.
 * If there are multiple line with same value, next row values override the current one
 *
 * Example: Join on 'mount' column
 * INPUT:
 * | timestamp  | value #1 | value #3 | mount     |
 * |------------|----------|----------|-----------|
 * | 1630000000 | 1        |          | /         |
 * | 1630000000 | 2        |          | /boot/efi |
 * | 1630000000 |          | 3        | /         |
 * | 1630000000 |          | 4        | /boot/efi |
 *
 * OUTPUT:
 * | timestamp  | value #1 | value #3 | mount     |
 * |------------|----------|----------|-----------|
 * | 1630000000 | 1        | 3        | /         |
 * | 1630000000 | 2        | 4        | /boot/efi |
 */
export function applyJoinTransform(
  data: Array<Record<string, unknown>>,
  columns: string[],
  preserve: readonly string[] = [],
): Array<Record<string, unknown>> {
  // If column is undefined or empty, return data as is
  if (columns.length === 0) {
    return data;
  }

  const rowHashed: { [key: string]: Record<string, unknown> } = {};

  for (const row of data) {
    const rowHash = joinRowHash(row, columns, preserve);

    const rowHashedValue = rowHashed[rowHash];
    if (rowHashedValue) {
      rowHashed[rowHash] = { ...rowHashedValue, ...row };
    } else {
      rowHashed[rowHash] = { ...row };
    }
  }
  return Object.values(rowHashed);
}

/** True when key is the sample column or an indexed form such as "timestamp #1". */
function matchesSampleKey(key: string, base: string): boolean {
  return key === base || key.startsWith(base + ' #') || key.startsWith(base + '#');
}

function joinRowHash(row: Record<string, unknown>, columns: string[], preserve: readonly string[]): string {
  const parts: unknown[] = [];
  const used = new Set<string>();
  const add = (key: string): void => {
    if (used.has(key) || !Object.hasOwn(row, key)) {
      return;
    }
    used.add(key);
    parts.push(row[key]);
  };
  for (const key of Object.keys(row)) {
    if (columns.includes(key)) {
      add(key);
    }
  }
  for (const base of preserve) {
    for (const key of Object.keys(row)) {
      if (matchesSampleKey(key, base)) {
        add(key);
      }
    }
  }
  return parts.join('|');
}

/*
 * Merges selected columns into a single column.
 *
 * Example: Merge columns 'value #1' and 'value #2' into a single column 'MERGED'
 * INPUT:
 * +------------+----------+----------+-----------+-----------+
 * | timestamp  | value #1 | value #2 | mount #1  | mount #2  |
 * +------------+----------+----------+-----------+-----------+
 * | 1630000000 | 1        |          | /         |           |
 * | 1630000000 | 2        |          | /boot/efi |           |
 * | 1630000000 |          | 3        |           | /         |
 * | 1630000000 |          | 4        |           | /boot/efi |
 * +------------+----------+----------+-----------+-----------+
 *
 * OUTPUT:
 * +------------+--------+-----------+-----------+
 * | timestamp  | MERGED | mount #1  | mount #2  |
 * +------------+--------+-----------+-----------+
 * | 1630000000 | 1      | /         |           |
 * | 1630000000 | 2      | /boot/efi |           |
 * | 1630000000 | 2      |           | /         |
 * | 1630000000 | 3      |           | /boot/efi |
 * +------------+--------+-----------+-----------+
 */
export function applyMergeColumnsTransform(
  data: Array<Record<string, unknown>>,
  selectedColumns: string[],
  outputName: string,
): Array<Record<string, unknown>> {
  const result: Array<Record<string, unknown>> = [];

  for (const row of data) {
    const columns = Object.keys(row).filter((k) => selectedColumns.includes(k));

    const selectedColumnValues: Record<string, unknown> = {};

    for (const column of columns) {
      selectedColumnValues[column] = row[column];
      delete row[column];
    }

    for (const column of columns) {
      result.push({ ...row, [outputName]: selectedColumnValues[column] });
    }

    if (columns.length === 0) {
      result.push(row);
    }
  }

  return result;
}

/*
 * Merge Indexed Columns: All indexed columns are merged to one column
 *
 * Example: Join on 'value' column
 * INPUT:
 * | timestamp #1 | timestamp #2 | value #1 | value #2 | instance #1 | instance #2 |
 * |--------------|--------------|----------|----------|-------------|-------------|
 * | 1630000000   |              | 55       |          | toto        |             |
 * | 1630000000   |              | 33       |          | toto        |             |
 * | 1630000000   |              | 45       |          | toto        |             |
 * |              | 1630000000   |          | 112      |             | titi        |
 * |              | 1630000000   |          | 20       |             | titi        |
 * |              | 1630000000   |          | 10       |             | titi        |
 *
 * OUTPUT:
 * | timestamp #1 | timestamp #2 | value | instance #1 | instance #2 |
 * |--------------|--------------|-------|-------------|-------------|
 * | 1630000000   |              | 55    | toto        |             |
 * | 1630000000   |              | 33    | toto        |             |
 * | 1630000000   |              | 45    | toto        |             |
 * |              | 1630000000   | 112   |             | titi        |
 * |              | 1630000000   | 20    |             | titi        |
 * |              | 1630000000   | 10    |             | titi        |
 */
export function applyMergeIndexedColumnsTransform(
  data: Array<Record<string, unknown>>,
  column: string,
): Array<Record<string, unknown>> {
  const result: Array<Record<string, unknown>> = [];

  for (const entry of data) {
    const indexedColumns = Object.keys(entry).filter((k) =>
      new RegExp('^((' + column + ' #\\d+)|(' + column + '))$').test(k),
    );
    const indexedColumnValues: Record<string, unknown> = {};

    for (const indexedColumn of indexedColumns) {
      indexedColumnValues[indexedColumn] = entry[indexedColumn];
      delete entry[indexedColumn];
    }

    for (const indexedColumn of indexedColumns) {
      result.push({ ...entry, [column]: indexedColumnValues[indexedColumn] });
    }

    if (indexedColumns.length === 0) {
      result.push(entry);
    }
  }

  return result;
}

/*
 * Merge Indexed Columns: All indexed columns are merged to one column
 *
 * INPUT:
 * | timestamp  | value #1 | value #2 | mount #1  | mount #2  | instance #1 | instance #2 | env #1 | env #2 |
 * |------------|----------|----------|-----------|-----------|-------------|-------------|--------|--------|
 * | 1630000000 | 1        |          | /         |           | test:44     |             | prd    |        |
 * | 1630000000 | 2        |          | /boot/efi |           | test:44     |             | prd    |        |
 * | 1630000000 |          | 5        |           | /         |             | test:44     |        | prd    |
 * | 1630000000 |          | 6        |           | /boot/efi |             | test:44     |        | prd    |
 *
 * OUTPUT:
 * | timestamp  | value #1 | value #2 | mount     | instance | env |
 * |------------|----------|----------|-----------|----------|-----|
 * | 1630000000 | 1        | 5        | /         | test:44  | prd |
 * | 1630000000 | 2        | 6        | /boot/efi | test:44  | prd |
 */
export function applyMergeSeriesTransform(
  data: Array<Record<string, unknown>>,
  preserve: readonly string[] = [],
): Array<Record<string, unknown>> {
  let result: Array<Record<string, unknown>> = [...data];

  const labelColumns = Array.from(
    new Set(
      data
        .flatMap(Object.keys)
        .map((label) => label.replace(/ #\d+/, ''))
        .filter((label) => label !== 'value'),
    ),
  );

  for (const label of labelColumns) {
    result = applyMergeIndexedColumnsTransform(result, label);
  }

  result = applyJoinTransform(result, labelColumns, preserve);

  return result;
}

/** Treat empty string like omitted (editor / CUE can emit ""). */
function nonEmpty(s: string | undefined, fallback: string): string {
  return s?.trim() || fallback;
}

/** Resolve column key including MergeSeries suffixes ("value #2"). */
function resolvePivotKey(row: Record<string, unknown>, base: string): string | undefined {
  if (Object.hasOwn(row, base)) return base;
  return Object.keys(row).find((k) => k === base || k.startsWith(base + ' #') || k.startsWith(base + '#'));
}

/**
 * Pivot: rows grouped by rowField, dynamic columns from columnLabel values.
 * Last value wins on duplicate (time, label).
 */
export function applyPivotByLabelTransform(
  data: Array<Record<string, unknown>>,
  columnLabel: string,
  rowField = 'timestamp',
  valueField = 'value',
  rowColumnName?: string,
): Array<Record<string, unknown>> {
  if (!columnLabel || data.length === 0) {
    return data;
  }

  const rowFieldName = nonEmpty(rowField, 'timestamp');
  const valueFieldName = nonEmpty(valueField, 'value');
  const rowCol = nonEmpty(rowColumnName, rowFieldName);

  const labelSet = new Set<string>();
  const groups = new Map<string, Record<string, unknown>>();

  for (const row of data) {
    const rowKeyName = resolvePivotKey(row, rowFieldName);
    const labelKeyName = resolvePivotKey(row, columnLabel);
    const valueKeyName = resolvePivotKey(row, valueFieldName);
    if (rowKeyName === undefined || labelKeyName === undefined) {
      continue;
    }

    const rowKey = row[rowKeyName];
    const label = row[labelKeyName];
    if (rowKey === undefined || rowKey === null || label === undefined || label === null) {
      continue;
    }

    // Avoid clobbering the row identity column when a series label equals rowCol.
    // Skip blank labels (empty string / whitespace-only) — not meaningful column headers.
    let labelStr = String(label).trim();
    if (!labelStr) {
      continue;
    }
    if (labelStr === rowCol) {
      labelStr = `${labelStr} (value)`;
    }
    labelSet.add(labelStr);
    const groupId = String(rowKey);

    let out = groups.get(groupId);
    if (!out) {
      out = { [rowCol]: rowKey };
      groups.set(groupId, out);
    }
    if (valueKeyName !== undefined) {
      out[labelStr] = row[valueKeyName];
    }
  }

  // Fresh copy from Set — mutate with sort() (no need for toSorted extra copy).
  const labels = [...labelSet];
  labels.sort((a, b) => a.localeCompare(b));
  const entries = [...groups.entries()];
  entries.sort((a, b) => {
    const va = a[1][rowCol];
    const vb = b[1][rowCol];
    if (typeof va === 'number' && typeof vb === 'number') {
      return vb - va;
    }
    return String(vb).localeCompare(String(va));
  });
  return entries.map(([, row]) => {
    const ordered: Record<string, unknown> = { [rowCol]: row[rowCol] };
    for (const lab of labels) {
      if (Object.hasOwn(row, lab)) {
        ordered[lab] = row[lab];
      }
    }
    return ordered;
  });
}

/** Sample columns declared by enabled transforms that still have to run. */
function sampleKeysAfter(transforms: Transform[], index: number): string[] {
  const keys: string[] = [];
  for (let later = index + 1; later < transforms.length; later++) {
    for (const key of transformSampleKey(transforms[later])) {
      if (!keys.includes(key)) {
        keys.push(key);
      }
    }
  }
  return keys;
}

/*
 * Transforms query data with the given transforms
 */
export function transformData(
  data: Array<Record<string, unknown>>,
  transforms: Transform[],
): Array<Record<string, unknown>> {
  const steps = transforms ?? [];
  let result: Array<Record<string, unknown>> = data;
  // Only skip final alpha sort when the last *enabled* transform is PivotByLabel
  // (pivot already orders: row column first, then labels). Intermediate pivots must
  // not leave skipAlphaSort stuck true for later transforms.
  let lastEnabledKind: Transform['kind'] | undefined;

  // Apply transforms by their orders
  for (let index = 0; index < steps.length; index++) {
    const transform = steps[index];
    if (transform.spec.disabled) continue;
    lastEnabledKind = transform.kind;
    const preserve = sampleKeysAfter(steps, index);

    switch (transform.kind) {
      case 'JoinByColumnValue': {
        if (transform.spec.columns && transform.spec.columns.length > 0) {
          result = applyJoinTransform(result, transform.spec.columns, preserve);
        }
        break;
      }
      case 'MergeIndexedColumns': {
        if (transform.spec.column) {
          result = applyMergeIndexedColumnsTransform(result, transform.spec.column);
        }
        break;
      }
      case 'MergeColumns': {
        if (transform.spec.columns && transform.spec.columns.length > 0 && transform.spec.name) {
          result = applyMergeColumnsTransform(result, transform.spec.columns, transform.spec.name);
        }
        break;
      }
      case 'MergeSeries': {
        result = applyMergeSeriesTransform(result, preserve);
        break;
      }
      case 'PivotByLabel': {
        if (transform.spec.columnLabel) {
          result = applyPivotByLabelTransform(
            result,
            transform.spec.columnLabel,
            nonEmpty(transform.spec.rowField, 'timestamp'),
            nonEmpty(transform.spec.valueField, 'value'),
            transform.spec.rowColumnName,
          );
        }
        break;
      }
    }
  }

  if (lastEnabledKind === 'PivotByLabel') {
    return result;
  }

  // Ordering data column alphabetically
  result = result.map((row) => {
    return Object.keys(row)
      .toSorted()
      .reduce((obj: Record<string, unknown>, key: string) => {
        obj[key] = row[key];
        return obj;
      }, {});
  });
  return result;
}
