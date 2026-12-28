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

import { Box, TablePagination, TableRow as MuiTableRow } from '@mui/material';
import type { ReactTable, Row, RowData } from '@tanstack/react-table';
import { flexRender } from '@tanstack/react-table';
import type { ReactElement } from 'react';
import { forwardRef, useMemo, useRef } from 'react';
import type { TableComponents, TableVirtuosoHandle, TableVirtuosoProps } from 'react-virtuoso';
import { TableVirtuoso } from 'react-virtuoso';

import { useVirtualizedTableKeyboardNav } from './hooks/useVirtualizedTableKeyboardNav';
import { InnerTable } from './InnerTable';
import type { TableCellConfigs, TableFeatures, TableProps, TableRowEventOpts } from './model/table-model';
import { TableBody } from './TableBody';
import type { TableCellProps } from './TableCell';
import { TableCell } from './TableCell';
import { TableFoot } from './TableFoot';
import { TableHead } from './TableHead';
import type { FilterConfig } from './TableHeaderCell';
import { TableHeaderCell } from './TableHeaderCell';
import { TableRow } from './TableRow';
import type { TableToolbarProps } from './TableToolbar';
import { TableToolbar } from './TableToolbar';
import { VirtualizedTableContainer } from './VirtualizedTableContainer';

type TableCellPosition = {
  row: number;
  column: number;
};

function toCssVarSafeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9-]/gu, (ch) => (ch === '_' ? '__' : `_${ch.codePointAt(0)?.toString(16)}_`));
}

type TableContext<TableData extends RowData> = {
  width: number | string;
  density: VirtualizedTableProps<TableData>['density'];
  onTableKeyDown: React.KeyboardEventHandler<HTMLTableElement>;
  onTableBlur: React.FocusEventHandler<HTMLTableElement>;
  onRowClick: VirtualizedTableProps<TableData>['onRowClick'];
  onRowMouseOver: VirtualizedTableProps<TableData>['onRowMouseOver'];
  onRowMouseOut: VirtualizedTableProps<TableData>['onRowMouseOut'];
};

// Defined outside VirtualizedTable so the object reference is stable and
// TableVirtuoso never remounts its internal components due to a changed prop.
// Props that vary per-render are passed via the `context` prop instead.
const VirtuosoTableComponents: TableComponents<Row<TableFeatures, RowData>, TableContext<RowData>> = {
  Scroller: forwardRef(({ context: _, ...props }, ref) => <VirtualizedTableContainer {...props} ref={ref} />),
  Table: ({ context, ...props }): ReactElement => (
    <InnerTable
      {...props}
      width={context.width}
      density={context.density}
      onKeyDown={context.onTableKeyDown}
      onBlur={context.onTableBlur}
    />
  ),
  TableHead: forwardRef(({ context: _, ...props }, ref) => <TableHead {...props} ref={ref} />),
  TableFoot: forwardRef(({ context: _, ...props }, ref) => <TableFoot {...props} ref={ref} />),
  TableRow: ({ item, context, ...props }): ReactElement | null => {
    if (!item) {
      return null;
    }

    const rowEventOpts: TableRowEventOpts = { id: item.id, index: item.index };

    return (
      <TableRow
        {...props}
        onClick={(e) => context.onRowClick(e, item)}
        density={context.density}
        onMouseOver={(e) => {
          context.onRowMouseOver?.(e, rowEventOpts);
        }}
        onMouseOut={(e) => {
          context.onRowMouseOut?.(e, rowEventOpts);
        }}
      />
    );
  },
  TableBody: forwardRef(({ context: _, ...props }, ref) => <TableBody {...props} ref={ref} />),
};

export type VirtualizedTableProps<TableData extends RowData> = Required<
  Pick<TableProps<TableData>, 'height' | 'width' | 'density' | 'defaultColumnHeight' | 'defaultColumnWidth'>
> &
  Pick<TableProps<TableData>, 'onRowMouseOver' | 'onRowMouseOut' | 'pagination' | 'onPaginationChange'> & {
    onRowClick: (e: React.MouseEvent<HTMLDivElement, MouseEvent>, row: Row<TableFeatures, TableData>) => void;
    /**
     * The value returned by `useTable`. Its identity changes whenever table
     * state or options change, unlike the row, column, and header objects it
     * returns, which keep their identities across state changes.
     */
    table: ReactTable<TableFeatures, TableData>;
    cellConfigs?: TableCellConfigs;
    toolbarConfig: Pick<
      TableToolbarProps<TableData>,
      | 'isSearchEnabled'
      | 'globalFilter'
      | 'onGlobalFilterChange'
      | 'isColumnFilterEnabled'
      | 'columns'
      | 'columnFilterMenuMaxHeight'
      | 'isExpandAllEnabled'
      | 'isAllExpanded'
      | 'onExpandAllChange'
    >;
  };

// Separating out the virtualized table because we may want a paginated table
// in the future that does not need virtualization, and we'd likely lay them
// out differently.
export function VirtualizedTable<TableData extends RowData>({
  width,
  height,
  density,
  defaultColumnWidth,
  defaultColumnHeight,
  onRowClick,
  onRowMouseOver,
  onRowMouseOut,
  table,
  cellConfigs,
  pagination,
  onPaginationChange,
  toolbarConfig,
}: VirtualizedTableProps<TableData>): ReactElement {
  // Rows, columns, and headers keep their identities when table state such as
  // selection, sorting, or sizing changes. Anything that reads that state
  // through their methods must call `table` directly in the same expression or
  // callback, so the React Compiler invalidates it whenever `table` changes.
  const rows = table.getRowModel().rows;
  const columnCount = table.getVisibleFlatColumns().length;

  const virtuosoRef = useRef<TableVirtuosoHandle>(null);
  // Use a ref for these values because they are only needed for keyboard
  // focus interactions and setting them on state will lead to a significant
  // amount of unnecessary re-renders.
  const visibleRange = useRef({
    startIndex: 0,
    endIndex: 0,
  });

  const setVisibleRange: TableVirtuosoProps<TableData, unknown>['rangeChanged'] = (newVisibleRange) => {
    visibleRange.current = newVisibleRange;
  };

  const keyboardNav = useVirtualizedTableKeyboardNav({
    visibleRange: visibleRange,
    virtualTable: virtuosoRef,

    // We add 1 here for the header.
    maxRows: rows.length + 1,
    maxColumns: columnCount,
  });

  const getFocusState = (cellPosition: TableCellPosition): TableCellProps['focusState'] => {
    if (cellPosition.row === keyboardNav.activeCell.row && cellPosition.column === keyboardNav.activeCell.column) {
      return keyboardNav.isActive ? 'trigger-focus' : 'focus-next';
    }

    return 'none';
  };

  const tableContext: TableContext<TableData> = useMemo(
    () => ({
      width,
      density,
      onTableKeyDown: keyboardNav.onTableKeyDown,
      onTableBlur: keyboardNav.onTableBlur,
      onRowClick,
      onRowMouseOver,
      onRowMouseOut,
    }),
    [width, density, keyboardNav.onTableKeyDown, keyboardNav.onTableBlur, onRowClick, onRowMouseOver, onRowMouseOut],
  );

  const handleChangePage = (_event: React.MouseEvent<HTMLButtonElement> | null, newPage: number): void => {
    if (!pagination || !onPaginationChange) return;
    onPaginationChange({ ...pagination, pageIndex: newPage });
  };

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
    if (!pagination || !onPaginationChange) return;
    onPaginationChange({ pageIndex: 0, pageSize: parseInt(event.target.value, 10) });
  };

  /**
   * Instead of calling `column.getSize()` on every render for every header
   * and especially every data cell (very expensive),
   * we calculate all column sizes once per render at the root table level
   * and pass the column sizes down as CSS variables to the <table> element.
   */
  const columnSizeVars: { [key: string]: number } = {};
  table.getHeaderGroups().forEach((headerGroup) => {
    headerGroup.headers
      .filter((header) => header.column.getCanResize())
      .forEach((header) => {
        columnSizeVars[`--header-${toCssVarSafeId(header.id)}-size`] = header.getSize();
        columnSizeVars[`--col-${toCssVarSafeId(header.column.id)}-size`] = header.column.getSize();
      });
  });

  return (
    <Box style={{ width, height, ...columnSizeVars }}>
      <TableToolbar {...toolbarConfig} width={width} />
      <TableVirtuoso
        ref={virtuosoRef}
        data={rows}
        components={VirtuosoTableComponents as TableComponents<Row<TableFeatures, TableData>, TableContext<TableData>>}
        context={tableContext}
        // Note: this value is impacted by overscan. See this issue if overscan
        // is added.
        // https://github.com/petyosi/react-virtuoso/issues/118#issuecomment-642156138
        rangeChanged={setVisibleRange}
        fixedHeaderContent={() => {
          return (
            <>
              {table.getHeaderGroups().map((headerGroup) => {
                return (
                  <TableRow key={headerGroup.id} density={density}>
                    {headerGroup.headers.map((header, i, headers) => {
                      const column = header.column;
                      const position: TableCellPosition = {
                        row: 0,
                        column: i,
                      };

                      const isSorted = column.getIsSorted();
                      const nextSorting = column.getNextSortingOrder();
                      const isFilterEnabled = !!column.columnDef.enableColumnFilter;

                      const filterConfig: FilterConfig | undefined = isFilterEnabled
                        ? {
                            uniqueValues: column.getFacetedUniqueValues(),
                            filterValues: (column.getFilterValue() as unknown[] | undefined) ?? [],
                            onFilterChange: (values: unknown[]): void => {
                              column.setFilterValue(values.length > 0 ? values : undefined);
                            },
                          }
                        : undefined;

                      return (
                        <TableHeaderCell
                          key={header.id}
                          onSort={column.getCanSort() ? column.getToggleSortingHandler() : undefined}
                          sortDirection={typeof isSorted === 'string' ? isSorted : undefined}
                          nextSortDirection={typeof nextSorting === 'string' ? nextSorting : undefined}
                          width={
                            header.column.getCanResize()
                              ? `calc(var(--header-${toCssVarSafeId(header.id)}-size) * 1px)`
                              : column.getSize() || defaultColumnWidth
                          }
                          defaultColumnHeight={defaultColumnHeight}
                          align={column.columnDef.meta?.align}
                          variant="head"
                          density={density}
                          description={column.columnDef.meta?.headerDescription}
                          focusState={getFocusState(position)}
                          onFocusTrigger={() => keyboardNav.onCellFocus(position)}
                          isFirstColumn={i === 0}
                          isLastColumn={i === headers.length - 1}
                          resizeConfig={
                            header.column.getCanResize()
                              ? {
                                  resizeHandler: header.getResizeHandler(),
                                  resetSizeHandler: () => header.column.resetSize(),
                                  isResizing: header.column.getIsResizing(),
                                }
                              : undefined
                          }
                          filterConfig={filterConfig}
                        >
                          {flexRender(column.columnDef.header, header.getContext())}
                        </TableHeaderCell>
                      );
                    })}
                  </TableRow>
                );
              })}
            </>
          );
        }}
        fixedFooterContent={
          pagination
            ? (): ReactElement => (
                <MuiTableRow sx={{ backgroundColor: (theme) => theme.palette.background.default }}>
                  <TablePagination
                    colSpan={table.getVisibleFlatColumns().length}
                    count={table.getRowCount()}
                    page={pagination.pageIndex}
                    rowsPerPage={pagination.pageSize}
                    onPageChange={handleChangePage}
                    onRowsPerPageChange={handleChangeRowsPerPage}
                  />
                </MuiTableRow>
              )
            : undefined
        }
        itemContent={(index) => {
          const row = table.getRowModel().rows[index];
          if (!row) {
            return null;
          }

          return (
            <>
              {row.getVisibleCells().map((cell, i, cells) => {
                const position: TableCellPosition = {
                  row: index + 1,
                  column: i,
                };

                const cellContext = cell.getContext();
                const cellConfig = cellConfigs?.[cellContext.cell.id];

                const cellRenderFn = cell.column.columnDef.cell;
                const cellContent = typeof cellRenderFn === 'function' ? cellRenderFn(cellContext) : null;

                /*
                     IMPORTANT:
                     If Variables exist in the link, they should have been translated by the plugin already. (Being developed at the moment)
                     Components have no access to any context (Which is intentional and correct)
                     We may want to add parameters to a link from neighboring cells in the future as well.
                     If this is the case, the value of the neighboring cells should be read from here and be replaced. (Bing discussed at the moment, not decided yet)
                  */

                const cellDescriptionDef = cell.column.columnDef.meta?.cellDescription;
                let description: string | undefined = undefined;
                if (typeof cellDescriptionDef === 'function') {
                  // If the cell description is a function, set the value using
                  // the function.
                  description = cellDescriptionDef(cellContext);
                } else if (cellDescriptionDef && typeof cellContent === 'string') {
                  // If the cell description is `true` AND the cell content is
                  // a string (and thus viable as a `title` attribute), use the
                  // cell content.
                  description = cellContent;
                }

                /* this has been specifically added for the data link,
                     therefore, non string and numeric values should be excluded
                  */
                const adjacentCellsValuesMap = Object.entries(row.original as Record<string, unknown>)
                  ?.filter(([_, value]) => ['string', 'number'].includes(typeof value))
                  .reduce(
                    (acc, [key, value]) => ({
                      ...acc,
                      [key]: String(value),
                    }),
                    {},
                  );

                return (
                  <TableCell
                    key={cell.id}
                    data-testid={cell.id}
                    title={
                      description ||
                      cellConfig?.text ||
                      (typeof cellContent === 'string' || typeof cellContent === 'number'
                        ? String(cellContent)
                        : undefined)
                    }
                    width={
                      cell.column.getCanResize()
                        ? `calc(var(--col-${toCssVarSafeId(cell.column.id)}-size) * 1px)`
                        : cell.column.getSize() || defaultColumnWidth
                    }
                    defaultColumnHeight={defaultColumnHeight}
                    align={cell.column.columnDef.meta?.align}
                    density={density}
                    focusState={getFocusState(position)}
                    onFocusTrigger={() => keyboardNav.onCellFocus(position)}
                    isFirstColumn={i === 0}
                    isLastColumn={i === cells.length - 1}
                    description={description}
                    color={cellConfig?.textColor ?? undefined}
                    backgroundColor={cellConfig?.backgroundColor ?? undefined}
                    dataLink={cell.column.columnDef.meta?.dataLink}
                    adjacentCellsValuesMap={adjacentCellsValuesMap}
                  >
                    {cellConfig?.text || cellContent}
                  </TableCell>
                );
              })}
            </>
          );
        }}
      />
    </Box>
  );
}
