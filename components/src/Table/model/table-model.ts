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

import type { Theme } from '@mui/material';
import type { URLLink } from '@perses-dev/spec';
import type { RankingInfo, rankings } from '@tanstack/match-sorter-utils';
import type {
  AccessorKeyColumnDef,
  CellContext,
  CellData,
  ColumnDef,
  FilterFn,
  PaginationState,
  RowData,
  RowSelectionState,
  SortFnOption,
  SortingState,
  TableFeatures as TableFeaturesBase,
  TableOptions,
} from '@tanstack/react-table';
import {
  columnFacetingFeature,
  columnFilteringFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createExpandedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_arrIncludesSome,
  globalFilteringFeature,
  metaHelper,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_alphanumericCaseSensitive,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  sortFn_textCaseSensitive,
  tableFeatures,
} from '@tanstack/react-table';
import type { CSSProperties, ReactNode } from 'react';

interface FuzzyFilterMeta {
  itemRank?: RankingInfo;
}

// Checks whether the cell's scalar value is present in the filter array.
// Unlike arrIncludesSome (which expects the cell value itself to be an array),
// this works with string/number columns where the filter is a list of allowed values.
export const columnValueInFilterList: FilterFn<TableFeaturesBase, RowData> = (row, columnId, filterValue: unknown[]) =>
  filterValue.includes(row.getValue(columnId));

// Defined outside Table component so tableFeatures() is called once, not on every render.
export const TABLE_FEATURES = tableFeatures({
  rowSortingFeature,
  rowSelectionFeature,
  columnVisibilityFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnFilteringFeature,
  columnFacetingFeature,
  globalFilteringFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  facetedUniqueValues: createFacetedUniqueValues(),
  filterMeta: metaHelper<FuzzyFilterMeta>(),
  // Registers TanStack Table's built-in sort functions so that columns without
  // an explicit `sortingFn` can rely on auto-detection (e.g. `datetime` for
  // `Date` values, `alphanumeric`/`text` for strings) instead of throwing/warning
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    alphanumericCaseSensitive: sortFn_alphanumericCaseSensitive,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
    text: sortFn_text,
    textCaseSensitive: sortFn_textCaseSensitive,
  },
  filterFns: {
    columnValueInFilterList,
    arrIncludesSome: filterFn_arrIncludesSome,
  },
});

export type TableFeatures = typeof TABLE_FEATURES;

export const DEFAULT_COLUMN_WIDTH = 150;
export const DEFAULT_COLUMN_MIN_WIDTH = 60;
export const DEFAULT_COLUMN_MAX_WIDTH = 1000;
export const DEFAULT_COLUMN_HEIGHT = 40;

export type TableDensity = 'compact' | 'standard' | 'comfortable';
export type SortDirection = 'asc' | 'desc' | undefined;

export type TableRowEventOpts = {
  /**
   * Unique identifier for the row.
   */
  id: string;

  /**
   * Index of the row in the original data.
   */
  index: number;
};

export interface TableProps<TableData extends RowData, CellValueType extends CellData = CellData> {
  /**
   * Height of the table.
   */
  height: number;

  /**
   * Width of the table.
   */
  width: number | string;

  /**
   * Array of data to render in the table. Each entry in the array will be
   * rendered as a row in the table.
   */
  data: TableData[];

  /**
   * Array of column configuration for the table. Each entry in the array will
   * be rendered as a column header and impact the rendering of cells within
   * table rows.
   */
  columns: Array<TableColumnConfig<TableData, CellValueType>>;

  /**
   * Custom render cell configurations. Each entry of the object should be an
   * id for cell `${rowIndex}_${columnIndex}`, can apply custom text, text color
   * and background color.
   */
  cellConfigs?: TableCellConfigs;

  /**
   * The density of the table layout. This impacts the size and space taken up
   * by content in the table (e.g. font size, padding).
   */
  density?: TableDensity;

  /**
   *  When using "auto", the table will try to automatically adjust the width of columns to fit without overflowing.
   *  If there is not enough width for each column, the display can unreadable.
   */
  defaultColumnWidth?: 'auto' | number;

  /**
   *  When using "auto", the table will calculate the cell height based on the line height of the theme and the density setting of the table.
   */
  defaultColumnHeight?: 'auto' | number;

  /**
   * When `true`, the first column of the table will include checkboxes.
   */
  checkboxSelection?: boolean;

  /**
   * Determines the behavior of row selection.
   *
   * - `standard`: clicking a checkbox will toggle that rows's selected/unselected
   *    state and will not impact other rows.
   * - `legend`: clicking a checkbox will "focus" that row by selecting it and
   *    unselecting other rows. Clicking a checkbox with a modifier key pressed,
   *    will change this behavior to behave like `standard`.
   *
   * @default 'standard'
   */
  rowSelectionVariant?: 'standard' | 'legend';

  /**
   * State of selected rows in the table when `checkboxSelection` is enabled.
   *
   * Selected row state is a controlled value that should be managed using a
   * combination of this prop and `onRowSelectionChange`.
   */
  rowSelection?: RowSelectionState;

  /**
   * Callback fired when the mouse is moved over a table row.
   */
  onRowMouseOver?: (e: React.MouseEvent, opts: TableRowEventOpts) => void;

  /**
   * Callback fired when the mouse is moved out of a table row.
   */
  onRowMouseOut?: (e: React.MouseEvent, opts: TableRowEventOpts) => void;

  /**
   * State of the column sorting in the table.
   *
   * The column sorting is a controlled value that should be managed using a
   * combination fo this prop and `onSortingChange`.
   */
  sorting?: SortingState;

  /**
   * Callback fired when the selected rows in the table changes.
   */
  onRowSelectionChange?: (rowSelection: RowSelectionState) => void;

  /**
   * Callback fired when the table sorting changes.
   */
  onSortingChange?: (sorting: SortingState) => void;

  /**
   * State of the pagination in the table.
   * Default: undefined, i.e. pagination is disabled.
   */
  pagination?: PaginationState;

  /**
   * Callback fired when the table pagination changes.
   */
  onPaginationChange?: (pagination: PaginationState) => void;

  /**
   * Function used to determine the unique identifier used for each row. This
   * value is used to key `rowSelection`. If this value is not set, the index
   * is used as the unique identifier.
   */
  getRowId?: TableOptions<TableFeatures, TableData>['getRowId'];

  /**
   * Function used to determine the color of the checkbox when `checkboxSelection`
   * is enabled. If not set, a default color is used.
   */
  getCheckboxColor?: (rowData: TableData) => string;

  /**
   * Item actions to render for each row.
   */
  getItemActions?: ({ id, data }: { id: string; data: TableData }) => ReactNode[];

  /**
   * Item actions should be created
   */
  hasItemActions?: boolean;

  /**
   * Returns the sub rows for a given row, or `undefined` if there are none.
   */
  getSubRows?: (originalRow: TableData, index: number) => undefined | TableData[];

  /**
   * List of column ids that should be hidden when the table is initially rendered.
   */
  hiddenColumns?: string[];

  /**
   * Configuration for the table toolbar at the top of table, which includes the search input and column filter button.
   * If not provided, the toolbar will not be rendered.
   */
  tableToolbarConfig?: TableToolbarConfig;

  /**
   * Determines when column resizing updates the column width.
   * When set to `onChange`, the column width will update as the user drags the resize handle.
   * When set to `onEnd`, the column width will only update when the user releases the resize handle.
   * @default 'onChange'
   */
  columnResizeMode?: 'onChange' | 'onEnd';

  /**
   * Default configuration applied to all columns in the table. Individual
   * column configurations can override these values. Useful for setting
   * consistent constraints (e.g. min/max width) or enabling resizing across
   * all columns without repeating the configuration per column.
   */
  defaultColumnConfig?: DefaultColumnConfig;
}

export interface DefaultColumnConfig {
  /**
   * Minimum width of a column in pixels.
   * @default 60
   */
  minWidth?: number;

  /**
   * Maximum width of a column in pixels.
   * @default 1000
   */
  maxWidth?: number;

  /**
   * When `true`, columns will be resizable by dragging the column header border.
   * @default false
   */
  enableResizing?: boolean;
}

export type FuzzyMatchThreshold = keyof typeof rankings;

export type TableToolbarConfig = {
  /**
   * When `true`, a search bar will be rendered above the table that allows
   * the user to filter rows using a fuzzy global filter.
   */
  isSearchEnabled?: boolean;

  /**
   * When `isSearchEnabled` is `true`, this determines how fuzzy the matching should be when filtering results.
   * @default 'CONTAINS'
   */
  fuzzyMatchThreshold?: FuzzyMatchThreshold;

  /**
   * When `true`, a "Columns" button will be rendered above the table that
   * opens a dropdown allowing the user to toggle column visibility.
   */
  isColumnFilterEnabled?: boolean;

  /**
   * Max height for the column filter menu.
   */
  columnFilterMenuMaxHeight?: number | string;
};

function calculateTableCellHeight(lineHeight: CSSProperties['lineHeight'], paddingY: string): number {
  // Doing a bunch of math to enforce height to avoid weirdness with mismatched
  // heights based on customization of cell contents.
  const lineHeightNum = typeof lineHeight === 'string' ? parseInt(lineHeight, 10) : (lineHeight ?? 0);
  const verticalPaddingNum = typeof paddingY === 'string' ? parseInt(paddingY, 10) : paddingY;

  return lineHeightNum + verticalPaddingNum * 2;
}

type TableCellLayout = NonNullable<Pick<React.CSSProperties, 'padding' | 'fontSize' | 'lineHeight'>> & {
  height: number;
};

type GetTableCellLayoutOpts = {
  isHeader?: boolean;
  isLastColumn?: boolean;
  isFirstColumn?: boolean;
  defaultColumnHeight?: 'auto' | number;
};

/**
 * Returns the properties to lay out the content of table cells based on the
 * theme and density.
 */
export function getTableCellLayout(
  theme: Theme,
  density: TableDensity,
  { isHeader, isLastColumn, isFirstColumn, defaultColumnHeight }: GetTableCellLayoutOpts = {},
): TableCellLayout {
  // Density Standard
  let paddingY = theme.spacing(1);
  let basePaddingX = theme.spacing(1.25);
  let edgePaddingX = theme.spacing(2);
  let paddingLeft = isFirstColumn ? edgePaddingX : basePaddingX;
  let paddingRight = isLastColumn ? edgePaddingX : basePaddingX;
  let lineHeight = theme.typography.body1.lineHeight;
  let fontSize = theme.typography.body1.fontSize;

  if (density === 'compact') {
    paddingY = theme.spacing(0.5);
    basePaddingX = theme.spacing(0.5);
    edgePaddingX = theme.spacing(1);
    paddingLeft = isFirstColumn ? edgePaddingX : basePaddingX;
    paddingRight = isLastColumn ? edgePaddingX : basePaddingX;
    lineHeight = theme.typography.body2.lineHeight;
    fontSize = theme.typography.body2.fontSize;
  }

  if (density === 'comfortable') {
    paddingY = theme.spacing(2);
    basePaddingX = theme.spacing(1.5);
    edgePaddingX = theme.spacing(2);
    paddingLeft = isFirstColumn ? edgePaddingX : basePaddingX;
    paddingRight = isLastColumn ? edgePaddingX : basePaddingX;
    lineHeight = theme.typography.body1.lineHeight;
    fontSize = theme.typography.body1.fontSize;
  }

  const height =
    isHeader || !defaultColumnHeight || defaultColumnHeight === 'auto'
      ? calculateTableCellHeight(lineHeight, paddingY)
      : defaultColumnHeight;

  return {
    padding: `${paddingY} ${paddingRight} ${paddingY} ${paddingLeft}`,
    height: height,
    fontSize: fontSize,
    lineHeight: lineHeight,
  };
}

export type TableCellAlignment = 'left' | 'right' | 'center';

export interface TableCellConfigs {
  [id: string]: TableCellConfig;
}

export interface TableCellConfig {
  text?: string;
  textColor?: string;
  backgroundColor?: string;
}

// Overrides of meta value, so it can have a meaningful type in our code instead
// of `any`. Putting this in the model instead of a separate .d.ts file because
// I couldn't get it to work properly that way and punted on figuring it out
// after trying several things.
declare module '@tanstack/table-core' {
  interface ColumnMeta<TFeatures extends TableFeaturesBase, TData extends RowData, TValue> {
    align?: TableColumnConfig<TData>['align'];
    headerDescription?: TableColumnConfig<TData>['headerDescription'];
    cellDescription?: TableColumnConfig<TData>['cellDescription'];
    dataLink?: TableColumnConfig<TData>['dataLink'];
  }

  interface FilterFns {
    columnValueInFilterList: FilterFn<TableFeaturesBase, RowData>;
    arrIncludesSome: FilterFn<TableFeaturesBase, RowData>;
  }
}

// Column link settings
// The URL could be set to a static link or could be constructed dynamically
// The URL may include reference to the variables or neighboring cells in the row
export type DataLink = Omit<URLLink, 'name'>;

// Only exposing a very simplified version of the very extensive column definitions
// possible with tanstack table to make it easier for us to control rendering
// and functionality.
/**
 * Cell values default to `unknown`. In cell callbacks, use `getValue<ValueType>()`
 * when the column's value type is known, or narrow the value before using it.
 */
export interface TableColumnConfig<TableData extends RowData, TValue extends CellData = CellData> extends Pick<
  AccessorKeyColumnDef<TableFeatures, TableData, TValue>,
  | 'accessorKey'
  | 'cell'
  | 'id'
  | 'enableResizing'
  | 'filterFn'
  | 'enableColumnFilter'
  | 'getUniqueValues'
  | 'enableGlobalFilter'
> {
  /**
   * Text to display in the header for the column.
   */
  header: string;

  /**
   * Alignment of the content in the cell.
   */
  align?: TableCellAlignment;

  /**
   * Text to display when hovering over a cell. This can be useful for
   * providing additional information about the column when the content is
   * ellipsized to fit in the space.
   *
   * If set to `true`, it will use the value generated by the `cell` prop if it
   * can be treated as a string.
   */
  cellDescription?: ((props: CellContext<TableFeatures, TableData, TValue>) => string) | boolean | undefined;

  /**
   * When `true`, the column will be sortable.
   * @default false
   */
  enableSorting?: boolean;

  /**
   * The sorting function to use with this column.
   * - A `string` referencing a built-in sorting function
   * - A custom sorting function
   */
  sortingFn?: SortFnOption<TableFeatures, TableData>;
  /**
   * Text to display when hovering over the header text. This can be useful for
   * providing additional information about the column when you want to keep the
   * header text relatively short to manage the column width.
   */
  headerDescription?: string;

  // Tanstack Table does not support an "auto" value to naturally size to fit
  // the space in a table. Adding a custom setting to manage this ourselves.
  /**
   * Width of the column when rendered in a table. It should be a number in pixels
   * or "auto" to allow the table to automatically adjust the width to fill
   * space.
   * @default 'auto'
   */
  width?: number | 'auto';

  /**
   * Dynamic link setting. If available the the cell content should turn into
   * a link with the value of the cell as the dynamic section
   */
  dataLink?: DataLink;
}

function getDottedAccessorValue(row: unknown, key: string): unknown {
  if (typeof row === 'object' && row !== null && Object.prototype.hasOwnProperty.call(row, key)) {
    return (row as Record<string, unknown>)[key];
  }

  return key.split('.').reduce<unknown>((current, part) => {
    if (typeof current === 'object' && current !== null) {
      return (current as Record<string, unknown>)[part];
    }
    return undefined;
  }, row);
}

/**
 * Takes in a perses table column and transforms it into a tanstack column.
 */
export function persesColumnsToTanstackColumns<TableData extends RowData>(
  columns: Array<TableColumnConfig<TableData>>,
  defaultColumnConfig?: DefaultColumnConfig,
): Array<ColumnDef<TableFeatures, TableData>> {
  return columns.map(
    ({
      width,
      align,
      headerDescription,
      cellDescription,
      enableSorting,
      dataLink,
      enableResizing,
      enableColumnFilter,
      filterFn,
      sortingFn,
      accessorKey,
      id,
      ...otherProps
    }) => {
      const isResizingEnabled = enableResizing ?? defaultColumnConfig?.enableResizing ?? false;
      const sizeProps =
        width === 'auto' || width === undefined
          ? getDefaultSizeProps(isResizingEnabled, defaultColumnConfig?.minWidth, defaultColumnConfig?.maxWidth)
          : getUserProvidedSizeProps(
              isResizingEnabled,
              width,
              defaultColumnConfig?.minWidth,
              defaultColumnConfig?.maxWidth,
            );

      // TanStack Table v9 treats dots in `accessorKey` as nested paths and rewrites `.` to `_` in column IDs.
      // Replacing dotted keys with an explicit `id` + `accessorFn` preserves flat keys like `k8s.node` while
      // keeping nested-path lookup working when the literal key is absent.
      const accessorProps =
        typeof accessorKey === 'string' && accessorKey.includes('.')
          ? {
              id: id ?? accessorKey,
              accessorFn: (row: TableData): unknown => getDottedAccessorValue(row, accessorKey),
            }
          : {
              ...(id !== undefined ? { id } : {}),
              ...(accessorKey !== undefined ? { accessorKey } : {}),
            };

      return {
        ...otherProps,
        ...accessorProps,
        ...sizeProps,

        // Default sorting to false, so it is very explicitly set per column.
        enableSorting: !!enableSorting,
        ...(sortingFn ? { sortFn: sortingFn } : {}),
        enableResizing: isResizingEnabled,

        ...(enableColumnFilter ? { enableColumnFilter, filterFn: filterFn ?? 'columnValueInFilterList' } : {}),

        // Open-ended store for extra metadata in TanStack Table, so you can bake
        // in your own features.
        meta: {
          align,
          headerDescription,
          cellDescription,
          dataLink,
        },
      };
    },
  );
}

function getUserProvidedSizeProps(
  isResizingEnabled: boolean,
  width: number,
  minWidth?: number,
  maxWidth?: number,
): Pick<ColumnDef<TableFeatures, RowData>, 'size' | 'minSize' | 'maxSize'> {
  // When resizing is enabled, we need to set min and max size to ensure the column can be resized within a reasonable range.
  return isResizingEnabled
    ? {
        size: width,
        minSize: minWidth ?? DEFAULT_COLUMN_MIN_WIDTH,
        maxSize: maxWidth ?? DEFAULT_COLUMN_MAX_WIDTH,
      }
    : {
        size: width,
      };
}

function getDefaultSizeProps(
  isResizingEnabled: boolean,
  minWidth?: number,
  maxWidth?: number,
): Pick<ColumnDef<TableFeatures, RowData>, 'size' | 'minSize' | 'maxSize'> {
  return isResizingEnabled
    ? {
        // When resizing is enabled, we need to set a default size for the column
        // so that relative value can be calculated when resizing and column is visible.
        size: DEFAULT_COLUMN_WIDTH,
        minSize: minWidth ?? DEFAULT_COLUMN_MIN_WIDTH,
        maxSize: maxWidth ?? DEFAULT_COLUMN_MAX_WIDTH,
      }
    : // Tanstack Table does not support an "auto" value to naturally size to fit
      // the space in a table. We translate our custom "auto" setting to 0 size
      // for these columns, so it is easy to fall back to auto when rendering.
      // Taking from a recommendation in this github discussion:
      // https://github.com/TanStack/table/discussions/4179#discussioncomment-3631326
      {
        // All zero values are used as shorthand for "auto" when rendering
        // because it makes it easy to fall back. (e.g. `row.size || "auto"`)
        size: 0,
        minSize: 0,
        maxSize: 0,
      };
}
