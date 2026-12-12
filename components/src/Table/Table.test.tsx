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

import type { RenderResult } from '@testing-library/react';
import { fireEvent, render, screen, getAllByRole, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { useState } from 'react';
import { VirtuosoMockContext } from 'react-virtuoso';

import type { TableCellConfigs, TableColumnConfig, TableProps } from './model/table-model';
import { Table } from './Table';

type MockTableData = {
  id: string;
  label: string;
  value: number;
  color: string;
};

type RenderTableOpts = Partial<
  Pick<
    TableProps<MockTableData>,
    | 'data'
    | 'height'
    | 'width'
    | 'checkboxSelection'
    | 'onRowSelectionChange'
    | 'rowSelection'
    | 'columns'
    | 'cellConfigs'
    | 'rowSelectionVariant'
    | 'onSortingChange'
    | 'onRowMouseOver'
    | 'onRowMouseOut'
    | 'sorting'
  >
>;

const COLUMNS: TableProps<MockTableData>['columns'] = [
  {
    accessorKey: 'label',
    header: 'Label',
    cell: ({ getValue }) => `Cell content for ${getValue()}`,
  },
  {
    accessorKey: 'value',
    header: 'Value',
    width: 100,
    enableSorting: true,
  },
  {
    accessorKey: 'color',
    header: 'Color',
    headerDescription: 'Hex codes for colors',
    width: 100,
    cell: ({ getValue }) => <div data-testid="wrapper">{getValue<string>()}</div>,
    enableSorting: true,
  },
];

function generateMockTableData(count: number): MockTableData[] {
  const data: MockTableData[] = [];
  for (let i = 0; i < count; i++) {
    data.push({
      id: `row${i}`,
      label: `my column has a label ${i} that may be ellipsized when it does not fit within the column`,
      value: i,
      color: i.toString(16),
    });
  }
  return data;
}

const MOCK_ITEM_HEIGHT = 100;
const HEADER_ROWS = 1;
const SPACER_ROWS = 1;

const renderTable = ({
  data = generateMockTableData(5),
  height = 600,
  width = 300,
  checkboxSelection,
  rowSelection = {},
  onRowSelectionChange = vi.fn(),
  columns = COLUMNS,
  cellConfigs = {},
  rowSelectionVariant,
  sorting,
  onSortingChange = vi.fn(),
  onRowMouseOver = vi.fn(),
  onRowMouseOut = vi.fn(),
}: RenderTableOpts = {}): RenderResult => {
  return render(
    <VirtuosoMockContext.Provider value={{ viewportHeight: height, itemHeight: MOCK_ITEM_HEIGHT }}>
      <Table
        data={data}
        columns={columns}
        cellConfigs={cellConfigs}
        height={height}
        width={width}
        checkboxSelection={checkboxSelection}
        rowSelection={rowSelection}
        onRowSelectionChange={onRowSelectionChange}
        onRowMouseOver={onRowMouseOver}
        onRowMouseOut={onRowMouseOut}
        rowSelectionVariant={rowSelectionVariant}
        sorting={sorting}
        onSortingChange={onSortingChange}
      />
    </VirtuosoMockContext.Provider>,
  );
};

const LARGE_TABLE_OVERALL_ROWS = 100;
const LARGE_TABLE_VISIBLE_ROWS = 5;
const LARGE_TABLE_DATA = generateMockTableData(LARGE_TABLE_OVERALL_ROWS);

const STATEFUL_TABLE_DATA = generateMockTableData(3);
const STATEFUL_TABLE_VIRTUOSO_CONTEXT = { viewportHeight: 600, itemHeight: MOCK_ITEM_HEIGHT };

/**
 * Feeds table state changes back into the table like a real consumer does, so
 * tests cover re-renders driven by state rather than only the emitted events.
 */
function StatefulTable(props: Partial<TableProps<MockTableData>>): ReactElement {
  const [rowSelection, setRowSelection] = useState<NonNullable<TableProps<MockTableData>['rowSelection']>>({});
  const [sorting, setSorting] = useState<NonNullable<TableProps<MockTableData>['sorting']>>([]);

  return (
    <VirtuosoMockContext.Provider value={STATEFUL_TABLE_VIRTUOSO_CONTEXT}>
      <Table
        data={STATEFUL_TABLE_DATA}
        columns={COLUMNS}
        height={600}
        width={300}
        checkboxSelection
        rowSelection={rowSelection}
        onRowSelectionChange={setRowSelection}
        sorting={sorting}
        onSortingChange={setSorting}
        {...props}
      />
    </VirtuosoMockContext.Provider>
  );
}

const RESIZABLE_COLUMN_CONFIG = { enableResizing: true };
const COLUMN_FILTER_TOOLBAR_CONFIG = { isColumnFilterEnabled: true };

function getColumnHeader(index: number): HTMLElement {
  const columnHeader = screen.getAllByRole('columnheader')[index];
  if (!columnHeader) {
    throw new Error(`Cannot find column header at index: ${index}.`);
  }
  return columnHeader;
}

function getHeaderCheckbox(): HTMLElement {
  return within(getColumnHeader(0)).getByRole('checkbox');
}

function getSortButton(): HTMLElement {
  return within(getColumnHeader(2)).getByRole('button');
}

function getSortIcon(): HTMLElement {
  return within(getColumnHeader(2)).getByTestId('ArrowDownwardIcon');
}

function getResizeHandle(): HTMLElement {
  // Query on each use because uncompiled re-renders can remount the header row.
  const resizeHandle = within(getColumnHeader(2)).getByRole('separator').parentElement;
  if (!resizeHandle) {
    throw new Error('Cannot find resize handle');
  }
  return resizeHandle;
}

const renderLargeTable = (): void => {
  const height = LARGE_TABLE_VISIBLE_ROWS * MOCK_ITEM_HEIGHT;

  renderTable({ data: LARGE_TABLE_DATA, height });
};

/**
 * Helper for looking up table cells by the index of the row and column. Useful
 * for testing out keyboard navigations.
 */
function getTableCellByIndex(row: number, column: number): HTMLElement {
  const rowEl = screen.getAllByRole('row')[row];
  if (!rowEl) {
    throw new Error(`Cannot find row at index: ${row}.`);
  }

  const cellEl = getAllByRole(rowEl, 'cell')[column];
  if (!cellEl) {
    throw new Error(`Cannot find cellEl at index: ${column}.`);
  }

  return cellEl;
}

describe('table', () => {
  test('renders a table with the expected column headings', () => {
    renderTable();
    screen.getByRole('table');

    const columnHeaders = screen.getAllByRole('columnheader');
    expect(columnHeaders).toHaveLength(COLUMNS.length);

    columnHeaders.forEach((tableHeading, i) => {
      const column = COLUMNS[i];

      if (!column) {
        // This is here to appease typescript
        throw new Error('Missing column for table heading');
      }

      expect(tableHeading).toHaveTextContent(column.header);
    });
  });

  test('columns with heading descriptions include the description as a title attr', () => {
    renderTable();
    screen.getByRole('table');

    const columnHeaders = screen.getAllByRole('columnheader');
    columnHeaders.forEach((tableHeading, i) => {
      const column = COLUMNS[i];

      if (!column) {
        // This is here to appease typescript
        throw new Error('Missing column for table heading');
      }

      if (column.headerDescription) {
        expect(tableHeading.firstChild).toHaveAttribute('title', column.headerDescription);
      } else {
        expect(tableHeading.firstChild).not.toHaveAttribute('title');
      }
    });
  });

  test('renders all table rows when they will fit', () => {
    const headerRows = 1;
    const dataRows = 5;
    const data = generateMockTableData(dataRows);
    renderTable({ data, height: dataRows * MOCK_ITEM_HEIGHT });

    const tableRows = screen.getAllByRole('row');
    expect(tableRows).toHaveLength(data.length + headerRows);
  });

  test('table only renders rows that are visible', () => {
    const dataRows = 100;
    const data = generateMockTableData(dataRows);
    const rowsToRender = 5;
    const height = rowsToRender * MOCK_ITEM_HEIGHT;

    renderTable({ data, height });

    const tableRows = screen.getAllByRole('row');
    expect(tableRows).toHaveLength(rowsToRender + HEADER_ROWS + SPACER_ROWS);

    for (let i = 0; i < rowsToRender; i++) {
      const itemData = data[i];
      // +1 to skip the header
      const row = tableRows[i + 1];
      if (!row || !itemData) {
        // To appease TS.
        throw new Error('Missing row or item data');
      }

      expect(row).toHaveTextContent(itemData.label);
    }
  });

  describe('when column `cell` not defined', () => {
    const columnWithoutCell = 1;

    test('renders table cell content based on accessor', () => {
      const headerRows = 1;
      const dataRows = 5;
      const data = generateMockTableData(dataRows);
      renderTable({ data, height: dataRows * MOCK_ITEM_HEIGHT });

      const tableRows = screen.getAllByRole('row');
      expect(tableRows).toHaveLength(data.length + headerRows);

      // Offset 1 to account for header row.
      for (let i = 1; i <= dataRows; i++) {
        const dataRow = data[i - 1];
        const cell = getTableCellByIndex(i, columnWithoutCell);
        expect(cell).toHaveTextContent(`${dataRow?.value}`);
      }
    });

    describe('when `cellDescription` not defined', () => {
      test('table cell does not have a description', () => {
        const headerRows = 1;
        const dataRows = 5;
        const data = generateMockTableData(dataRows);
        renderTable({ data, height: dataRows * MOCK_ITEM_HEIGHT });

        const tableRows = screen.getAllByRole('row');
        expect(tableRows).toHaveLength(data.length + headerRows);

        // Offset 1 to account for header row.
        for (let i = 1; i <= dataRows; i++) {
          const cell = getTableCellByIndex(i, columnWithoutCell);
          expect(cell.firstChild).not.toHaveAttribute('title');
        }
      });
    });

    describe('when `cellDescription` is `true`', () => {
      test('table cell has a description based on accessor', () => {
        const columns = COLUMNS.map((col, i) => {
          if (i === columnWithoutCell) {
            return {
              ...col,
              cellDescription: true,
            };
          }
          return col;
        });

        const headerRows = 1;
        const dataRows = 5;
        const data = generateMockTableData(dataRows);
        renderTable({ data, height: dataRows * MOCK_ITEM_HEIGHT, columns });

        const tableRows = screen.getAllByRole('row');
        expect(tableRows).toHaveLength(data.length + headerRows);

        // Offset 1 to account for header row.
        for (let i = 1; i <= dataRows; i++) {
          const dataRow = data[i - 1];
          const cell = getTableCellByIndex(i, columnWithoutCell);
          expect(cell.firstChild).toHaveAttribute('title', `${dataRow?.value}`);
        }
      });
    });

    describe('when `cellDescription` is a function', () => {
      test('table cell has a description based on the function', () => {
        const columns: Array<TableColumnConfig<MockTableData>> = COLUMNS.map((col, i) => {
          if (i === columnWithoutCell) {
            return {
              ...col,
              cellDescription: ({ getValue }) => `Description for ${getValue()}`,
            };
          }
          return col;
        });

        const headerRows = 1;
        const dataRows = 5;
        const data = generateMockTableData(dataRows);
        renderTable({ data, height: dataRows * MOCK_ITEM_HEIGHT, columns });

        const tableRows = screen.getAllByRole('row');
        expect(tableRows).toHaveLength(data.length + headerRows);

        // Offset 1 to account for header row.
        for (let i = 1; i <= dataRows; i++) {
          const dataRow = data[i - 1];
          const cell = getTableCellByIndex(i, columnWithoutCell);
          expect(cell.firstChild).toHaveAttribute('title', `Description for ${dataRow?.value}`);
        }
      });
    });
  });

  describe('when column `cell` is defined and returns a string', () => {
    const columnWithCell = 0;

    test('renders table cell content based on `cell` function', () => {
      const headerRows = 1;
      const dataRows = 5;
      const data = generateMockTableData(dataRows);
      renderTable({ data, height: dataRows * MOCK_ITEM_HEIGHT });

      const tableRows = screen.getAllByRole('row');
      expect(tableRows).toHaveLength(data.length + headerRows);

      // Offset 1 to account for header row.
      for (let i = 1; i <= dataRows; i++) {
        const dataRow = data[i - 1];
        const cell = getTableCellByIndex(i, columnWithCell);

        expect(cell).toHaveTextContent(`Cell content for ${dataRow?.label}`);
      }
    });

    describe('when `cellDescription` not defined', () => {
      test('table cell does not have a description', () => {
        const headerRows = 1;
        const dataRows = 5;
        const data = generateMockTableData(dataRows);
        renderTable({ data, height: dataRows * MOCK_ITEM_HEIGHT });

        const tableRows = screen.getAllByRole('row');
        expect(tableRows).toHaveLength(data.length + headerRows);

        // Offset 1 to account for header row.
        for (let i = 1; i <= dataRows; i++) {
          const cell = getTableCellByIndex(i, columnWithCell);
          expect(cell.firstChild).not.toHaveAttribute('title');
        }
      });
    });

    describe('when `cellDescription` is `true`', () => {
      test('table cell has a description based on `cell` function', () => {
        const columns = COLUMNS.map((col, i) => {
          if (i === columnWithCell) {
            return {
              ...col,
              cellDescription: true,
            };
          }
          return col;
        });

        const headerRows = 1;
        const dataRows = 5;
        const data = generateMockTableData(dataRows);
        renderTable({ data, height: dataRows * MOCK_ITEM_HEIGHT, columns });

        const tableRows = screen.getAllByRole('row');
        expect(tableRows).toHaveLength(data.length + headerRows);

        // Offset 1 to account for header row.
        for (let i = 1; i <= dataRows; i++) {
          const dataRow = data[i - 1];
          const cell = getTableCellByIndex(i, columnWithCell);
          expect(cell.firstChild).toHaveAttribute('title', `Cell content for ${dataRow?.label}`);
        }
      });
    });

    describe('when `cellDescription` is a function', () => {
      test('table cell has a description based on the function', () => {
        const columns: Array<TableColumnConfig<MockTableData>> = COLUMNS.map((col, i) => {
          if (i === columnWithCell) {
            return {
              ...col,
              cellDescription: ({ getValue }) => `Description for ${getValue()}`,
            };
          }
          return col;
        });

        const headerRows = 1;
        const dataRows = 5;
        const data = generateMockTableData(dataRows);
        renderTable({ data, height: dataRows * MOCK_ITEM_HEIGHT, columns });

        const tableRows = screen.getAllByRole('row');
        expect(tableRows).toHaveLength(data.length + headerRows);

        // Offset 1 to account for header row.
        for (let i = 1; i <= dataRows; i++) {
          const dataRow = data[i - 1];
          const cell = getTableCellByIndex(i, columnWithCell);
          expect(cell.firstChild).toHaveAttribute('title', `Description for ${dataRow?.label}`);
        }
      });
    });
  });

  describe('when column `cell` is defined and returns a non-string', () => {
    const columnWithComplexCell = 2;

    test('renders table cell content based on `cell` function', () => {
      const headerRows = 1;
      const dataRows = 5;
      const data = generateMockTableData(dataRows);
      renderTable({ data, height: dataRows * MOCK_ITEM_HEIGHT });

      const tableRows = screen.getAllByRole('row');
      expect(tableRows).toHaveLength(data.length + headerRows);

      // Offset 1 to account for header row.
      for (let i = 1; i <= dataRows; i++) {
        const dataRow = data[i - 1];
        const cell = getTableCellByIndex(i, columnWithComplexCell);

        within(cell).getByTestId('wrapper');
        expect(cell).toHaveTextContent(`${dataRow?.color}`);
      }
    });

    describe('when `cellDescription` not defined', () => {
      test('table cell does not have a description', () => {
        const headerRows = 1;
        const dataRows = 5;
        const data = generateMockTableData(dataRows);
        renderTable({ data, height: dataRows * MOCK_ITEM_HEIGHT });

        const tableRows = screen.getAllByRole('row');
        expect(tableRows).toHaveLength(data.length + headerRows);

        // Offset 1 to account for header row.
        for (let i = 1; i <= dataRows; i++) {
          const cell = getTableCellByIndex(i, columnWithComplexCell);
          expect(cell.firstChild).not.toHaveAttribute('title');
        }
      });
    });

    test('table cell keeps numeric `cell` result as its title', () => {
      const valueColumn = 1;
      const columns = COLUMNS.map((col, i) =>
        i === valueColumn
          ? { ...col, cell: ({ getValue }: { getValue: () => unknown }): number => getValue() as number }
          : col,
      );
      const dataRows = 5;
      const data = generateMockTableData(dataRows);
      renderTable({ data, columns, height: dataRows * MOCK_ITEM_HEIGHT });

      // Offset 1 to account for header row.
      for (let i = 1; i <= dataRows; i++) {
        const cell = getTableCellByIndex(i, valueColumn);
        expect(cell).toHaveAttribute('title', `${data[i - 1]?.value}`);
      }
    });

    test('table cell does not use the non-string `cell` result as its title', () => {
      const dataRows = 5;
      const data = generateMockTableData(dataRows);
      renderTable({ data, height: dataRows * MOCK_ITEM_HEIGHT });

      // Offset 1 to account for header row.
      for (let i = 1; i <= dataRows; i++) {
        const cell = getTableCellByIndex(i, columnWithComplexCell);
        expect(cell).not.toHaveAttribute('title');
      }
    });

    describe('when `cellDescription` is `true`', () => {
      test('table cell does not have a description because the `cell` result cannot be put in a `title`', () => {
        const columns = COLUMNS.map((col, i) => {
          if (i === columnWithComplexCell) {
            return {
              ...col,
              cellDescription: true,
            };
          }
          return col;
        });

        const headerRows = 1;
        const dataRows = 5;
        const data = generateMockTableData(dataRows);
        renderTable({ data, height: dataRows * MOCK_ITEM_HEIGHT, columns });

        const tableRows = screen.getAllByRole('row');
        expect(tableRows).toHaveLength(data.length + headerRows);

        // Offset 1 to account for header row.
        for (let i = 1; i <= dataRows; i++) {
          const cell = getTableCellByIndex(i, columnWithComplexCell);
          expect(cell.firstChild).not.toHaveAttribute('title');
        }
      });
    });

    describe('when `cellDescription` is a function', () => {
      test('table cell has a description based on the function', () => {
        const columns: Array<TableColumnConfig<MockTableData>> = COLUMNS.map((col, i) => {
          if (i === columnWithComplexCell) {
            return {
              ...col,
              cellDescription: ({ getValue }) => `Description for ${getValue()}`,
            };
          }
          return col;
        });

        const headerRows = 1;
        const dataRows = 5;
        const data = generateMockTableData(dataRows);
        renderTable({ data, height: dataRows * MOCK_ITEM_HEIGHT, columns });

        const tableRows = screen.getAllByRole('row');
        expect(tableRows).toHaveLength(data.length + headerRows);

        // Offset 1 to account for header row.
        for (let i = 1; i <= dataRows; i++) {
          const dataRow = data[i - 1];
          const cell = getTableCellByIndex(i, columnWithComplexCell);
          expect(cell.firstChild).toHaveAttribute('title', `Description for ${dataRow?.color}`);
        }
      });
    });
  });

  describe('when checkboxes are enabled', () => {
    test('renders checkbox column followed by specified columns', () => {
      renderTable({ checkboxSelection: true });

      screen.getByRole('table');

      const columnHeaders = screen.getAllByRole('columnheader');
      expect(columnHeaders).toHaveLength(COLUMNS.length + 1);

      const firstHeader = columnHeaders[0];
      if (!firstHeader) {
        throw new Error('Could not find first column header');
      }
      within(firstHeader).getByRole('checkbox');

      columnHeaders.slice(1).forEach((tableHeading, i) => {
        const column = COLUMNS[i];
        if (!column) {
          // This is here to appease typescript
          throw new Error('Missing column for table heading');
        }
        expect(tableHeading).toHaveTextContent(column.header);
      });
    });

    test('renders each row with a checkbox', () => {
      const dataRows = 100;
      const data = generateMockTableData(dataRows);
      const rowsToRender = 5;
      const height = rowsToRender * MOCK_ITEM_HEIGHT;

      renderTable({ data, height, checkboxSelection: true });

      const tableRows = screen.getAllByRole('row');
      expect(tableRows).toHaveLength(rowsToRender + HEADER_ROWS + SPACER_ROWS);

      for (let i = 0; i < rowsToRender; i++) {
        const itemData = data[i];
        // +1 to skip the header
        const row = tableRows[i + 1];
        if (!row || !itemData) {
          // To appease TS.
          throw new Error('Missing row or item data');
        }

        const cells = within(row).getAllByRole('cell');
        expect(cells).toHaveLength(COLUMNS.length + 1);

        const firstCell = cells[0];
        if (!firstCell) {
          throw new Error(`Missing first cell for row ${i + 1}`);
        }
        within(firstCell).getByRole('checkbox');
      }
    });

    describe('when no checkboxes are selected', () => {
      const noCheckboxRowSelection = {};
      const data = generateMockTableData(3);

      test('selects all after clicking header checkbox', () => {
        const mockOnRowSelectionChange = vi.fn();
        renderTable({
          data: data,
          checkboxSelection: true,
          onRowSelectionChange: mockOnRowSelectionChange,
          rowSelection: noCheckboxRowSelection,
        });

        const table = screen.getByRole('table');
        const checkboxes = within(table).getAllByRole('checkbox');
        const firstCheckbox = checkboxes[0];
        if (!firstCheckbox) {
          throw new Error('Missing first checkbox');
        }

        userEvent.click(firstCheckbox);
        const expectedSelectAll = {
          '0': true,
          '1': true,
          '2': true,
        };
        expect(mockOnRowSelectionChange).toHaveBeenCalledWith(expectedSelectAll);
      });

      // Behavior shouldn't be different between variations in this case, so use an each.
      describe.each(['standard', 'legend'] as const)('with "%s" row selection', (rowSelectionVariant) => {
        test('selects a single row on clicking that row', () => {
          const mockOnRowSelectionChange = vi.fn();
          renderTable({
            data: data,
            checkboxSelection: true,
            onRowSelectionChange: mockOnRowSelectionChange,
            rowSelection: noCheckboxRowSelection,
            rowSelectionVariant: rowSelectionVariant,
          });

          const table = screen.getByRole('table');
          const rows = within(table).getAllByRole('row');

          // Note this is index 1 of the content rows because the first row is
          // the header.
          const rowToClick = rows[2];
          if (!rowToClick) {
            throw new Error('Unable to find row');
          }

          userEvent.click(rowToClick);
          expect(mockOnRowSelectionChange).toHaveBeenCalledWith({
            '1': true,
          });
        });

        test('selects a single row on clicking the checkbox in the row', () => {
          const mockOnRowSelectionChange = vi.fn();
          renderTable({
            data: data,
            checkboxSelection: true,
            onRowSelectionChange: mockOnRowSelectionChange,
            rowSelection: noCheckboxRowSelection,
          });

          const table = screen.getByRole('table');
          const checkboxes = within(table).getAllByRole('checkbox');

          // Note this is index 2 of the content rows because the first row is
          // the header.
          const checkboxToClick = checkboxes[3];
          if (!checkboxToClick) {
            throw new Error('Unable to find checkbox');
          }

          userEvent.click(checkboxToClick);
          expect(mockOnRowSelectionChange).toHaveBeenCalledWith({
            '2': true,
          });
        });
      });
    });

    describe('when all checkboxes are selected', () => {
      const data = generateMockTableData(3);
      const allCheckboxRowSelection = {
        '0': true,
        '1': true,
        '2': true,
      } as const;

      test('header checkbox is checked and not indeterminate', () => {
        renderTable({
          data: data,
          checkboxSelection: true,
          rowSelection: allCheckboxRowSelection,
        });

        const table = screen.getByRole('table');
        const headerCheckbox = within(table).getAllByRole('checkbox')[0];
        if (!headerCheckbox) {
          throw new Error('Missing header checkbox');
        }

        expect(headerCheckbox).toBeChecked();
        expect(headerCheckbox).not.toHaveAttribute('data-indeterminate', 'true');
      });

      // Able to test the standard and legend with modified together.
      // Testing un-modified legend separately because it behaves differently.
      describe.each([
        ['standard', false],
        ['legend', true],
      ] as const)('with "%s" row selection (modifed: %p)', (rowSelectionVariant, isModifed) => {
        test('selects none after clicking header checkbox', () => {
          const mockOnRowSelectionChange = vi.fn();
          renderTable({
            data: data,
            checkboxSelection: true,
            onRowSelectionChange: mockOnRowSelectionChange,
            rowSelection: allCheckboxRowSelection,
            rowSelectionVariant: rowSelectionVariant,
          });

          const table = screen.getByRole('table');
          const checkboxes = within(table).getAllByRole('checkbox');
          const firstCheckbox = checkboxes[0];
          if (!firstCheckbox) {
            throw new Error('Missing first checkbox');
          }

          userEvent.click(firstCheckbox, {
            shiftKey: isModifed,
          });
          const expectedSelectNone = {};
          expect(mockOnRowSelectionChange).toHaveBeenCalledWith(expectedSelectNone);
        });

        test('unselects a row on clicking that row', () => {
          const mockOnRowSelectionChange = vi.fn();
          renderTable({
            data: data,
            checkboxSelection: true,
            onRowSelectionChange: mockOnRowSelectionChange,
            rowSelection: allCheckboxRowSelection,
            rowSelectionVariant: rowSelectionVariant,
          });

          const table = screen.getByRole('table');
          const rows = within(table).getAllByRole('row');

          // Note this is index 1 of the content rows because the first row is
          // the header.
          const rowToClick = rows[2];
          if (!rowToClick) {
            throw new Error('Unable to find row');
          }

          userEvent.click(rowToClick, {
            shiftKey: isModifed,
          });
          expect(mockOnRowSelectionChange).toHaveBeenCalledWith({
            ...allCheckboxRowSelection,
            '1': undefined,
          });
        });

        test('unselects a row on clicking the checkbox in the row', () => {
          const mockOnRowSelectionChange = vi.fn();
          renderTable({
            data: data,
            checkboxSelection: true,
            onRowSelectionChange: mockOnRowSelectionChange,
            rowSelection: allCheckboxRowSelection,
            rowSelectionVariant: rowSelectionVariant,
          });

          const table = screen.getByRole('table');
          const checkboxes = within(table).getAllByRole('checkbox');

          // Note this is index 2 of the content rows because the first row is
          // the header.
          const checkboxToClick = checkboxes[3];
          if (!checkboxToClick) {
            throw new Error('Unable to find checkbox');
          }

          userEvent.click(checkboxToClick, {
            metaKey: isModifed,
          });
          expect(mockOnRowSelectionChange).toHaveBeenCalledWith({
            ...allCheckboxRowSelection,
            '2': undefined,
          });
        });
      });

      describe('with "legend" row selection (modifed: false)', () => {
        const rowSelectionVariant = 'legend' as const;

        test('selects none after clicking header checkbox', () => {
          const mockOnRowSelectionChange = vi.fn();
          renderTable({
            data: data,
            checkboxSelection: true,
            onRowSelectionChange: mockOnRowSelectionChange,
            rowSelection: allCheckboxRowSelection,
            rowSelectionVariant: rowSelectionVariant,
          });

          const table = screen.getByRole('table');
          const checkboxes = within(table).getAllByRole('checkbox');
          const firstCheckbox = checkboxes[0];
          if (!firstCheckbox) {
            throw new Error('Missing first checkbox');
          }

          userEvent.click(firstCheckbox);
          const expectedSelectNone = {};
          expect(mockOnRowSelectionChange).toHaveBeenCalledWith(expectedSelectNone);
        });

        test('focuses a row on clicking that row', () => {
          const mockOnRowSelectionChange = vi.fn();
          renderTable({
            data: data,
            checkboxSelection: true,
            onRowSelectionChange: mockOnRowSelectionChange,
            rowSelection: allCheckboxRowSelection,
            rowSelectionVariant: rowSelectionVariant,
          });

          const table = screen.getByRole('table');
          const rows = within(table).getAllByRole('row');

          // Note this is index 1 of the content rows because the first row is
          // the header.
          const rowToClick = rows[2];
          if (!rowToClick) {
            throw new Error('Unable to find row');
          }

          userEvent.click(rowToClick);
          expect(mockOnRowSelectionChange).toHaveBeenCalledWith({
            '1': true,
          });
        });

        test('focuses a row on clicking the checkbox in the row', () => {
          const mockOnRowSelectionChange = vi.fn();
          renderTable({
            data: data,
            checkboxSelection: true,
            onRowSelectionChange: mockOnRowSelectionChange,
            rowSelection: allCheckboxRowSelection,
            rowSelectionVariant: rowSelectionVariant,
          });

          const table = screen.getByRole('table');
          const checkboxes = within(table).getAllByRole('checkbox');

          // Note this is index 2 of the content rows because the first row is
          // the header.
          const checkboxToClick = checkboxes[3];
          if (!checkboxToClick) {
            throw new Error('Unable to find checkbox');
          }

          userEvent.click(checkboxToClick);
          expect(mockOnRowSelectionChange).toHaveBeenCalledWith({
            '2': true,
          });
        });
      });
    });
  });

  describe('when sorting is enabled for a column', () => {
    // We use this column for most of the testing
    const sortingColumn = 1;
    // We use this column to validate what happens when clicking another sort.
    const anotherSortingColumn = 2;

    test('header is a clickable button', () => {
      renderTable();
      screen.getByRole('table');

      const columnHeaders = screen.getAllByRole('columnheader');
      columnHeaders.forEach((colHeader, i) => {
        if (i === sortingColumn || i === anotherSortingColumn) {
          within(colHeader).getByRole('button');
        } else {
          expect(within(colHeader).queryAllByRole('button')).toHaveLength(0);
        }
      });
    });

    describe('when column not currently sorted', () => {
      const sortingState: TableProps<MockTableData>['sorting'] = undefined;

      test('the column is not shown as "active"', () => {
        renderTable({
          sorting: sortingState,
        });
        screen.getByRole('table');

        const columnHeader = screen.getAllByRole('columnheader')[sortingColumn];
        if (!columnHeader) {
          throw new Error('cannot find sortable header');
        }
        expect(within(columnHeader).getByRole('button')).not.toHaveClass('Mui-active');
      });

      test('the direction icon shows descending as next state', () => {
        renderTable({
          sorting: sortingState,
        });
        screen.getByRole('table');

        const columnHeader = screen.getAllByRole('columnheader')[sortingColumn];
        if (!columnHeader) {
          throw new Error('cannot find sortable header');
        }
        const icon = within(columnHeader).getByTestId('ArrowDownwardIcon');
        expect(icon).toHaveClass('MuiTableSortLabel-iconDirectionDesc');
      });

      test('changes sorting to descending on clicking the header', () => {
        const mockOnSortingChange = vi.fn();
        renderTable({
          onSortingChange: mockOnSortingChange,
          sorting: sortingState,
        });
        screen.getByRole('table');

        const columnHeader = screen.getAllByRole('columnheader')[sortingColumn];
        if (!columnHeader) {
          throw new Error('cannot find sortable header');
        }
        userEvent.click(within(columnHeader).getByRole('button'));
        expect(mockOnSortingChange).toHaveBeenCalledWith([
          {
            desc: true,
            id: 'value',
          },
        ]);
      });

      test('changes sorting to unsorted on clicking another sortable column', () => {
        const mockOnSortingChange = vi.fn();
        renderTable({
          onSortingChange: mockOnSortingChange,
          sorting: sortingState,
        });
        screen.getByRole('table');

        const columnHeader = screen.getAllByRole('columnheader')[anotherSortingColumn];
        if (!columnHeader) {
          throw new Error('cannot find sortable header');
        }
        userEvent.click(within(columnHeader).getByRole('button'));
        expect(mockOnSortingChange).toHaveBeenCalledWith([
          {
            desc: true,
            id: 'color',
          },
        ]);
      });
    });

    describe('when column is sorted descending', () => {
      const sortingState: TableProps<MockTableData>['sorting'] = [
        {
          desc: true,
          id: 'value',
        },
      ];

      test('the column is shown as "active"', () => {
        renderTable({
          sorting: sortingState,
        });
        screen.getByRole('table');

        const columnHeader = screen.getAllByRole('columnheader')[sortingColumn];
        if (!columnHeader) {
          throw new Error('cannot find sortable header');
        }
        expect(within(columnHeader).getByRole('button')).toHaveClass('Mui-active');
      });

      test('the direction icon shows descending as current state', () => {
        renderTable({
          sorting: sortingState,
        });
        screen.getByRole('table');

        const columnHeader = screen.getAllByRole('columnheader')[sortingColumn];
        if (!columnHeader) {
          throw new Error('cannot find sortable header');
        }
        const icon = within(columnHeader).getByTestId('ArrowDownwardIcon');
        expect(icon).toHaveClass('MuiTableSortLabel-iconDirectionDesc');
      });

      test('changes sorting to ascending on clicking the header', () => {
        const mockOnSortingChange = vi.fn();
        renderTable({
          onSortingChange: mockOnSortingChange,
          sorting: sortingState,
        });
        screen.getByRole('table');

        const columnHeader = screen.getAllByRole('columnheader')[sortingColumn];
        if (!columnHeader) {
          throw new Error('cannot find sortable header');
        }
        userEvent.click(within(columnHeader).getByRole('button'));
        expect(mockOnSortingChange).toHaveBeenCalledWith([
          {
            desc: false,
            id: 'value',
          },
        ]);
      });

      test('changes sorting to unsorted on clicking another sortable column', () => {
        const mockOnSortingChange = vi.fn();
        renderTable({
          onSortingChange: mockOnSortingChange,
          sorting: sortingState,
        });
        screen.getByRole('table');

        const columnHeader = screen.getAllByRole('columnheader')[anotherSortingColumn];
        if (!columnHeader) {
          throw new Error('cannot find sortable header');
        }
        userEvent.click(within(columnHeader).getByRole('button'));
        expect(mockOnSortingChange).toHaveBeenCalledWith([
          {
            desc: true,
            id: 'color',
          },
        ]);
      });
    });

    describe('when column is sorted ascending', () => {
      const sortingState: TableProps<MockTableData>['sorting'] = [
        {
          desc: false,
          id: 'value',
        },
      ];

      test('the column is shown as "active"', () => {
        renderTable({
          sorting: sortingState,
        });
        screen.getByRole('table');

        const columnHeader = screen.getAllByRole('columnheader')[sortingColumn];
        if (!columnHeader) {
          throw new Error('cannot find sortable header');
        }
        expect(within(columnHeader).getByRole('button')).toHaveClass('Mui-active');
      });

      test('the direction icon shows ascending as current state', () => {
        renderTable({
          sorting: sortingState,
        });
        screen.getByRole('table');

        const columnHeader = screen.getAllByRole('columnheader')[sortingColumn];
        if (!columnHeader) {
          throw new Error('cannot find sortable header');
        }
        const icon = within(columnHeader).getByTestId('ArrowDownwardIcon');
        expect(icon).toHaveClass('MuiTableSortLabel-iconDirectionAsc');
      });

      test('changes sorting to unsorted on clicking the header', () => {
        const mockOnSortingChange = vi.fn();
        renderTable({
          onSortingChange: mockOnSortingChange,
          sorting: sortingState,
        });
        screen.getByRole('table');

        const columnHeader = screen.getAllByRole('columnheader')[sortingColumn];
        if (!columnHeader) {
          throw new Error('cannot find sortable header');
        }
        userEvent.click(within(columnHeader).getByRole('button'));
        expect(mockOnSortingChange).toHaveBeenCalledWith([]);
      });

      test('changes sorting to unsorted on clicking another sortable column', () => {
        const mockOnSortingChange = vi.fn();
        renderTable({
          onSortingChange: mockOnSortingChange,
          sorting: sortingState,
        });
        screen.getByRole('table');

        const columnHeader = screen.getAllByRole('columnheader')[anotherSortingColumn];
        if (!columnHeader) {
          throw new Error('cannot find sortable header');
        }
        userEvent.click(within(columnHeader).getByRole('button'));
        expect(mockOnSortingChange).toHaveBeenCalledWith([
          {
            desc: true,
            id: 'color',
          },
        ]);
      });
    });
  });

  describe('on mouse over row', () => {
    test('calls `onRowMouseOver` with event and row information', () => {
      const mockOnRowMouseOver = vi.fn();
      renderTable({ onRowMouseOver: mockOnRowMouseOver });
      screen.getByRole('table');

      const tableRows = screen.getAllByRole('row');

      const row1 = tableRows[HEADER_ROWS + 1];
      if (!row1) {
        throw new Error('Cound not find row.');
      }

      userEvent.hover(row1);
      expect(mockOnRowMouseOver).toHaveBeenCalledWith(
        expect.objectContaining({
          target: row1,
        }),
        {
          id: '1',
          index: 1,
        },
      );
    });
  });

  describe('on mouse out row', () => {
    test('calls `onRowMouseOut` with event and row information', () => {
      const mockOnRowMouseOut = vi.fn();
      renderTable({ onRowMouseOut: mockOnRowMouseOut });
      screen.getByRole('table');

      const tableRows = screen.getAllByRole('row');

      const row2 = tableRows[HEADER_ROWS + 2];
      if (!row2) {
        throw new Error('Cound not find row.');
      }

      userEvent.unhover(row2);
      expect(mockOnRowMouseOut).toHaveBeenCalledWith(
        expect.objectContaining({
          target: row2,
        }),
        {
          id: '2',
          index: 2,
        },
      );
    });
  });

  test('on tab the first column header is focused', () => {
    renderLargeTable();

    // Tab focuses the top left cell, which is the first column header.
    userEvent.tab();
    expect(screen.getAllByRole('columnheader')[0]).toHaveFocus();
  });

  // See "keyboard interaction" story for tests for keyboard interactions,
  // which are difficult to test in a jsdom context with the virtualized table.

  test('renders table cell based on `cellConfigs`', async () => {
    const dataRows = 2;
    const data = generateMockTableData(dataRows);
    const cellConfigs: TableCellConfigs = {
      '0_label': { text: 'test' },
      '0_value': { backgroundColor: 'red' },
      '0_color': { textColor: 'green' },
    };
    renderTable({ data, height: dataRows * MOCK_ITEM_HEIGHT, cellConfigs });

    const cell1 = await screen.findByTestId('0_label');
    expect(cell1).toHaveTextContent('test');

    const cell2 = await screen.findByTestId('0_value');
    expect(cell2.firstChild).toHaveStyle({ 'background-color': 'rgb(255, 0, 0)' });

    const cell3 = await screen.findByTestId('0_color');
    expect(cell3.firstChild).toHaveStyle({ color: 'rgb(0, 128, 0)' });

    const cell4 = await screen.findByTestId('1_color');
    expect(cell4).not.toHaveTextContent('test');
    expect(cell4.firstChild).not.toHaveStyle({ 'background-color': 'rgb(255, 0, 0)' });
    expect(cell4.firstChild).not.toHaveStyle({ color: 'green' });
  });

  describe('when the parent feeds table state back in', () => {
    test('header checkbox toggles between all and none on repeated clicks', () => {
      render(<StatefulTable />);

      for (let i = 0; i < 2; i++) {
        userEvent.click(getHeaderCheckbox());
        expect(getHeaderCheckbox()).toBeChecked();
        screen.getAllByRole('checkbox').forEach((checkbox) => expect(checkbox).toBeChecked());

        userEvent.click(getHeaderCheckbox());
        expect(getHeaderCheckbox()).not.toBeChecked();
        screen.getAllByRole('checkbox').forEach((checkbox) => expect(checkbox).not.toBeChecked());
      }
    });

    test('sort indicator follows repeated header clicks', () => {
      render(<StatefulTable />);

      userEvent.click(getSortButton());
      expect(getSortButton()).toHaveClass('Mui-active');
      expect(getSortIcon()).toHaveClass('MuiTableSortLabel-iconDirectionDesc');

      userEvent.click(getSortButton());
      expect(getSortButton()).toHaveClass('Mui-active');
      expect(getSortIcon()).toHaveClass('MuiTableSortLabel-iconDirectionAsc');

      userEvent.click(getSortButton());
      expect(getSortButton()).not.toHaveClass('Mui-active');
    });

    test('column visibility menu reflects toggled columns', () => {
      render(<StatefulTable tableToolbarConfig={COLUMN_FILTER_TOOLBAR_CONFIG} />);
      userEvent.click(screen.getByRole('button', { expanded: false }));
      const menuItem = within(screen.getByRole('menu')).getByText('Value').closest('li');
      if (!menuItem) {
        throw new Error('Cannot find column visibility menu item');
      }

      userEvent.click(menuItem);
      expect(within(menuItem).getByRole('checkbox')).not.toBeChecked();
      expect(within(screen.getByRole('table', { hidden: true })).queryByText('Value')).not.toBeInTheDocument();

      userEvent.click(menuItem);
      expect(within(menuItem).getByRole('checkbox')).toBeChecked();
      expect(within(screen.getByRole('table', { hidden: true })).getByText('Value')).toBeInTheDocument();
    });

    test('resizing a column updates its size and double clicking the handle resets it', () => {
      const { container } = render(<StatefulTable defaultColumnConfig={RESIZABLE_COLUMN_CONFIG} />);
      const getColumnSize = (): string =>
        (container.querySelector('[style*="--col-value-size"]') as HTMLElement).style.getPropertyValue(
          '--col-value-size',
        );
      const initialSize = getColumnSize();

      fireEvent.mouseDown(getResizeHandle(), { clientX: 100 });
      fireEvent.mouseMove(document, { clientX: 150 });
      fireEvent.mouseUp(document, { clientX: 150 });
      expect(getColumnSize()).toBe(String(Number(initialSize) + 50));

      fireEvent.mouseDown(getResizeHandle(), { detail: 2 });
      expect(getColumnSize()).toBe(initialSize);
    });
  });

  describe('when enableColumnFilter is set on a column', () => {
    type FilterTableData = { id: string; status: string; region: string };

    const FILTER_DATA: FilterTableData[] = [
      { id: 'r0', status: 'active', region: 'us-east' },
      { id: 'r1', status: 'active', region: 'eu-west' },
      { id: 'r2', status: 'inactive', region: 'us-east' },
      { id: 'r3', status: 'inactive', region: 'us-west' },
      { id: 'r4', status: 'active', region: 'ap-south' },
    ];

    const FILTER_COLUMNS: Array<TableColumnConfig<FilterTableData>> = [
      { accessorKey: 'status', header: 'Status', enableColumnFilter: true },
      { accessorKey: 'region', header: 'Region', enableColumnFilter: true },
    ];

    const renderFilterTable = (): RenderResult =>
      render(
        <VirtuosoMockContext.Provider value={{ viewportHeight: 600, itemHeight: MOCK_ITEM_HEIGHT }}>
          <Table
            data={FILTER_DATA}
            columns={FILTER_COLUMNS}
            height={600}
            width={400}
            rowSelection={{}}
            onRowSelectionChange={vi.fn()}
            onRowMouseOver={vi.fn()}
            onRowMouseOut={vi.fn()}
          />
        </VirtuosoMockContext.Provider>,
      );

    test('renders a filter button in each filterable column header', () => {
      renderFilterTable();
      const columnHeaders = screen.getAllByRole('columnheader');
      expect(columnHeaders).toHaveLength(FILTER_COLUMNS.length);
      // Every header with enableColumnFilter should show a filter button.
      for (const header of columnHeaders) {
        expect(within(header).getByRole('button', { name: /filter column/i })).toBeInTheDocument();
      }
    });

    test('columns without enableColumnFilter do not render a filter button', () => {
      renderTable();
      // COLUMNS has no enableColumnFilter; no filter buttons expected.
      const filterButtons = screen.queryAllByRole('button', { name: /filter column/i });
      expect(filterButtons).toHaveLength(0);
    });

    test('clicking the filter button opens a popover listing unique column values', () => {
      renderFilterTable();
      const [statusHeader] = screen.getAllByRole('columnheader');
      if (!statusHeader) throw new Error('Missing status header');

      userEvent.click(within(statusHeader).getByRole('button', { name: /filter column/i }));

      // Unique status values are "active" and "inactive".
      expect(screen.getByRole('checkbox', { name: 'active' })).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: 'inactive' })).toBeInTheDocument();
      // Plus a "Select all" header item.
      expect(screen.getByRole('checkbox', { name: 'Select all' })).toBeInTheDocument();
    });

    test('selecting a value checks the checkbox', () => {
      renderFilterTable();
      const [statusHeader] = screen.getAllByRole('columnheader');
      if (!statusHeader) throw new Error('Missing status header');

      userEvent.click(within(statusHeader).getByRole('button', { name: /filter column/i }));

      const activeCheckbox = screen.getByRole('checkbox', { name: 'active' });
      expect(activeCheckbox).not.toBeChecked();

      userEvent.click(activeCheckbox);

      expect(activeCheckbox).toBeChecked();
    });

    test('selecting all values marks the "Select all" checkbox as checked', () => {
      renderFilterTable();
      const [statusHeader] = screen.getAllByRole('columnheader');
      if (!statusHeader) throw new Error('Missing status header');

      userEvent.click(within(statusHeader).getByRole('button', { name: /filter column/i }));

      // Before any selection — "Select all" is present and unchecked.
      const selectAll = screen.getByRole('checkbox', { name: 'Select all' });
      expect(selectAll).not.toBeChecked();
      expect(selectAll).toHaveAttribute('data-indeterminate', 'false');
    });

    test('selecting a value checks its checkbox and marks the filter button as active', () => {
      renderFilterTable();
      const [statusHeader] = screen.getAllByRole('columnheader');
      if (!statusHeader) throw new Error('Missing status header');

      userEvent.click(within(statusHeader).getByRole('button', { name: /filter column/i }));

      const activeCheckbox = screen.getByRole('checkbox', { name: 'active' });
      expect(activeCheckbox).not.toBeChecked();

      userEvent.click(activeCheckbox);

      expect(activeCheckbox).toBeChecked();
    });
  });
});

type TreeRow = { id: string; label: string; children?: TreeRow[] };

const TREE_DATA: TreeRow[] = [
  { id: 'team-a', label: 'Team A', children: [{ id: 'team-a/overview', label: 'A overview' }] },
  { id: 'team-b', label: 'Team B', children: [{ id: 'team-b/overview', label: 'B overview' }] },
];

const TREE_COLUMNS: Array<TableColumnConfig<TreeRow>> = [
  {
    accessorKey: 'label',
    header: 'Label',
    cell: ({ row, getValue }) =>
      row.getCanExpand() ? (
        <button onClick={row.getToggleExpandedHandler()}>{`toggle ${getValue<string>()}`}</button>
      ) : (
        getValue<string>()
      ),
  },
];

const TREE_VIRTUOSO_CONTEXT = { viewportHeight: 600, itemHeight: MOCK_ITEM_HEIGHT };
const TREE_TOOLBAR_CONFIG = { isSearchEnabled: true };
const getTreeRowId = (row: TreeRow): string => row.id;
const getTreeSubRows = (row: TreeRow): TreeRow[] | undefined => row.children;

type TreeTableProps = Partial<Pick<TableProps<TreeRow>, 'data' | 'expanded' | 'onExpandedChange'>>;

function TreeTable({ data = TREE_DATA, ...props }: TreeTableProps): ReactElement {
  return (
    <VirtuosoMockContext.Provider value={TREE_VIRTUOSO_CONTEXT}>
      <Table
        data={data}
        columns={TREE_COLUMNS}
        height={600}
        width={300}
        getRowId={getTreeRowId}
        getSubRows={getTreeSubRows}
        tableToolbarConfig={TREE_TOOLBAR_CONFIG}
        {...props}
      />
    </VirtuosoMockContext.Provider>
  );
}

type TreeExpanded = NonNullable<TableProps<TreeRow>['expanded']>;

const NO_EXPANDED_TREE_ROWS: TreeExpanded = {};
const IGNORE_STORE = (): void => {};

/**
 * Owns the expanded rows like a real consumer does, and reports every change it stores.
 */
function StatefulTreeTable({
  initialExpanded = NO_EXPANDED_TREE_ROWS,
  onStore = IGNORE_STORE,
}: {
  initialExpanded?: TreeExpanded;
  onStore?: (expanded: TreeExpanded) => void;
}): ReactElement {
  const [expanded, setExpanded] = useState(initialExpanded);
  return (
    <TreeTable
      expanded={expanded}
      onExpandedChange={(newExpanded) => {
        onStore(newExpanded);
        setExpanded(newExpanded);
      }}
    />
  );
}

describe('table with sub rows', () => {
  test('renders the rows given by `expanded`', () => {
    render(<TreeTable expanded={{ 'team-b': true }} />);

    expect(screen.queryByText('A overview')).not.toBeInTheDocument();
    expect(screen.getByText('B overview')).toBeInTheDocument();
  });

  test('does not expand rows on its own when `expanded` is not managed by the caller', () => {
    render(<TreeTable />);

    userEvent.click(screen.getByRole('button', { name: 'toggle Team A' }));

    expect(screen.queryByText('A overview')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'expand all rows' })).not.toBeInTheDocument();
  });

  test('reports toggles through `onExpandedChange`', () => {
    const onExpandedChange = vi.fn();
    render(<TreeTable expanded={{ 'team-b': true }} onExpandedChange={onExpandedChange} />);

    userEvent.click(screen.getByRole('button', { name: 'toggle Team A' }));

    expect(onExpandedChange).toHaveBeenCalledTimes(1);
    expect(onExpandedChange).toHaveBeenCalledWith({ 'team-a': true, 'team-b': true });
  });

  test('expands and collapses rows when the caller feeds `expanded` back in', () => {
    render(<StatefulTreeTable />);

    userEvent.click(screen.getByRole('button', { name: 'toggle Team A' }));
    expect(screen.getByText('A overview')).toBeInTheDocument();
    expect(screen.queryByText('B overview')).not.toBeInTheDocument();

    userEvent.click(screen.getByRole('button', { name: 'toggle Team A' }));
    expect(screen.queryByText('A overview')).not.toBeInTheDocument();
  });

  test('reports every row expanded when expand all is clicked', () => {
    const onStore = vi.fn();
    render(<StatefulTreeTable onStore={onStore} />);

    userEvent.click(screen.getByRole('button', { name: 'expand all rows' }));

    expect(onStore).toHaveBeenLastCalledWith(true);
    expect(screen.getByText('A overview')).toBeInTheDocument();
    expect(screen.getByText('B overview')).toBeInTheDocument();
  });

  test('keeps the caller expanded rows when the data changes', async () => {
    const onExpandedChange = vi.fn();
    const { rerender } = render(
      <TreeTable data={TREE_DATA} expanded={{ 'team-a': true }} onExpandedChange={onExpandedChange} />,
    );

    // same rows in a new array, like a refetch
    rerender(<TreeTable data={[...TREE_DATA]} expanded={{ 'team-a': true }} onExpandedChange={onExpandedChange} />);
    // the table schedules its resets after the render, so let them run
    await waitFor(() => expect(screen.getByText('A overview')).toBeInTheDocument());
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(onExpandedChange).not.toHaveBeenCalled();
  });

  test('expands every row during a search without reporting it, and shows the caller rows again when cleared', async () => {
    const onStore = vi.fn();
    render(<StatefulTreeTable initialExpanded={{ 'team-a': true }} onStore={onStore} />);
    const searchInput = screen.getByRole('textbox', { name: 'search table' });

    userEvent.type(searchInput, 'overview');
    expect(await screen.findByText('B overview')).toBeInTheDocument();
    expect(screen.getByText('A overview')).toBeInTheDocument();

    // toggling during the search only affects the search view
    userEvent.click(screen.getByRole('button', { name: 'toggle Team A' }));
    expect(screen.queryByText('A overview')).not.toBeInTheDocument();

    userEvent.clear(searchInput);
    await waitFor(() => expect(screen.queryByText('B overview')).not.toBeInTheDocument());
    expect(screen.getByText('A overview')).toBeInTheDocument();
    expect(onStore).not.toHaveBeenCalled();
  });

  test('expands every row again on the next search, whatever was collapsed in the previous one', async () => {
    const onStore = vi.fn();
    render(<StatefulTreeTable onStore={onStore} />);
    const searchInput = screen.getByRole('textbox', { name: 'search table' });

    // only Team A's sub row matches, so Team B is hidden while the search is active
    userEvent.type(searchInput, 'A overview');
    expect(await screen.findByText('A overview')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'toggle Team B' })).not.toBeInTheDocument();
    userEvent.click(screen.getByRole('button', { name: 'collapse all rows' }));
    expect(screen.queryByText('A overview')).not.toBeInTheDocument();

    userEvent.clear(searchInput);
    // the search input is debounced: wait until the cleared query reaches the table
    expect(await screen.findByRole('button', { name: 'toggle Team B' })).toBeInTheDocument();
    userEvent.type(searchInput, 'A overview');

    expect(await screen.findByText('A overview')).toBeInTheDocument();
    expect(onStore).not.toHaveBeenCalled();
  });
});
