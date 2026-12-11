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

import type {
  AlertProps,
  AlertSeverity,
  BoxProps,
  ButtonProps,
  ButtonVariant,
  CardContentProps,
  CardHeaderProps,
  CardProps,
  CardVariant,
  CheckboxProps,
  ChipProps,
  ChipSize,
  ChipStyle,
  ChipVariant,
  ColorVariant,
  DividerProps,
  DrawerAnchor,
  DrawerContentProps,
  DrawerHeaderProps,
  DrawerProps,
  DrawerSlotProps,
  DrawerStyle,
  FieldLabelPlacement,
  FormControlLabelPlacement,
  FormControlLabelProps,
  FormControlProps,
  FormGroupProps,
  FormHelperTextProps,
  FormLabelProps,
  GridItemProps,
  GridProps,
  IconProps,
  MenuCheckboxItemProps,
  MenuItemProps,
  MenuItemSize,
  MenuAlign,
  MenuLinkItemProps,
  MenuPlacement,
  MenuProps,
  Size,
  SelectAlign,
  SelectGroupProps,
  SelectItemData,
  SelectItemProps,
  SelectPlacement,
  SelectProps,
  SelectStyle,
  SelectValue,
  SortDirection,
  SpacingValue,
  SpinnerProps,
  StackProps,
  Status,
  SwitchProps,
  TableCellProps,
  TableProps,
  TableRowProps,
  TabListProps,
  TabListVariant,
  TabPanelProps,
  TabProps,
  TabsOrientation,
  TabsProps,
  TabStyle,
  TabsValue,
  TabsVariant,
  TextFieldProps,
  TextFieldStyle,
  TextHelperProps,
  TextProps,
  TooltipProps,
} from './index';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Checkbox,
  Chip,
  Divider,
  Drawer,
  DrawerContent,
  DrawerHeader,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormHelperText,
  FormLabel,
  Grid,
  GridItem,
  Icon,
  Menu,
  MenuItem,
  MenuLinkItem,
  MenuCheckboxItem,
  Select,
  SelectGroup,
  SelectItem,
  Spinner,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableFooter,
  TableHead,
  TablePagination,
  TableRow,
  TableRowExpandButton,
  TableSortLabel,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  TextField,
  TextHelper,
  Tooltip,
  useResponsiveValue,
} from './index';

describe('primitives barrel exports', () => {
  it('exports the concrete component implementations', () => {
    expect(Alert).toBeDefined();
    expect(Box).toBeDefined();
    expect(Button).toBeDefined();
    expect(Card).toBeDefined();
    expect(CardHeader).toBeDefined();
    expect(CardContent).toBeDefined();
    expect(Checkbox).toBeDefined();
    expect(Chip).toBeDefined();
    expect(Divider).toBeDefined();
    expect(Drawer).toBeDefined();
    expect(DrawerHeader).toBeDefined();
    expect(DrawerContent).toBeDefined();
    expect(FormControl).toBeDefined();
    expect(FormLabel).toBeDefined();
    expect(FormHelperText).toBeDefined();
    expect(FormGroup).toBeDefined();
    expect(FormControlLabel).toBeDefined();
    expect(Grid).toBeDefined();
    expect(GridItem).toBeDefined();
    expect(Icon).toBeDefined();
    expect(Select).toBeDefined();
    expect(SelectItem).toBeDefined();
    expect(SelectGroup).toBeDefined();
    expect(Spinner).toBeDefined();
    expect(Stack).toBeDefined();
    expect(Switch).toBeDefined();
    expect(Tooltip).toBeDefined();
    expect(Menu).toBeDefined();
    expect(MenuItem).toBeDefined();
    expect(MenuLinkItem).toBeDefined();
    expect(MenuCheckboxItem).toBeDefined();
    expect(useResponsiveValue).toBeDefined();
    expect(Table).toBeDefined();
    expect(TableBody).toBeDefined();
    expect(TableCell).toBeDefined();
    expect(TableContainer).toBeDefined();
    expect(TableFooter).toBeDefined();
    expect(TableHead).toBeDefined();
    expect(TablePagination).toBeDefined();
    expect(TableRow).toBeDefined();
    expect(TableRowExpandButton).toBeDefined();
    expect(TableSortLabel).toBeDefined();
    expect(Tabs).toBeDefined();
    expect(TabList).toBeDefined();
    expect(Tab).toBeDefined();
    expect(TabPanel).toBeDefined();
    expect(TextField).toBeDefined();
    expect(Text).toBeDefined();
    expect(TextHelper).toBeDefined();
  });

  it('exports their prop types', () => {
    const alertProps: AlertProps = {};
    const severity: AlertSeverity = 'info';
    const spacingToken: SpacingValue = 'md';
    const spacingValue: SpacingValue = 100;
    const boxProps: BoxProps = { p: { default: spacingToken, md: spacingValue, xl: '50%' } };
    const buttonProps: ButtonProps = {};
    const variant: ButtonVariant = 'solid';
    const cardProps: CardProps = {};
    const cardHeaderProps: CardHeaderProps = {};
    const cardContentProps: CardContentProps = {};
    const cardVariant: CardVariant = 'outline';
    const color: ColorVariant | Status = 'primary';
    const size: Size = 'md';
    const checkboxProps: CheckboxProps = { 'aria-label': 'Select' };
    const checkboxColor: ColorVariant = 'primary';
    const checkboxSize: Size = 'md';
    const chipProps: ChipProps = { children: 'Production' };
    const chipSize: ChipSize = 'xs';
    const chipVariant: ChipVariant = 'outline';
    const chipStyle: ChipStyle = { '--perses-chip-size-sm': '2.5rem' };
    const dividerProps: DividerProps = {};
    const drawerAnchor: DrawerAnchor = 'left';
    const drawerProps: DrawerProps = {
      open: false,
      onClose: () => {},
      anchor: drawerAnchor,
      'aria-label': 'Drawer',
    };
    const drawerHeaderProps: DrawerHeaderProps = {};
    const drawerStyle: DrawerStyle = { '--perses-drawer-width': '960px' };
    const drawerSlotProps: DrawerSlotProps = { backdrop: { className: 'scrim' } };
    const drawerContentProps: DrawerContentProps = {};
    const formControlProps: FormControlProps = { size: 'sm', status: 'error', required: true, flex: 1 };
    const formLabelProps: FormLabelProps = { htmlFor: 'name', mb: 'xs' };
    const formHelperTextProps: FormHelperTextProps = { status: 'warning' };
    const formGroupProps: FormGroupProps = { legend: 'Columns', direction: { default: 'column', md: 'row' } };
    const labelPlacement: FormControlLabelPlacement = 'start';
    const formControlLabelProps: FormControlLabelProps = { label: 'Enabled', labelPlacement, children: null };
    const gridProps: GridProps = { columns: 24 };
    const gridItemProps: GridItemProps = { size: 6 };
    const iconProps: IconProps = {};
    const selectValue: SelectValue = 'bytes';
    const selectPlacement: SelectPlacement = 'top';
    const fieldLabelPlacement: FieldLabelPlacement = 'notched';
    const selectAlign: SelectAlign = 'end';
    const selectProps: SelectProps = {
      label: 'Unit',
      labelPlacement: fieldLabelPlacement,
      value: selectValue,
      placement: selectPlacement,
      align: selectAlign,
    };
    const selectItemData: SelectItemData = { value: 'b', label: 'Bytes' };
    const selectItemProps: SelectItemProps = { value: 1 };
    const selectGroupProps: SelectGroupProps = { label: 'Units' };
    const selectStyle: SelectStyle = { '--perses-select-size-md': '2.5rem' };
    const spinnerProps: SpinnerProps = {};
    const stackProps: StackProps = {};
    const switchProps: SwitchProps = { 'aria-label': 'Toggle' };
    const tooltipProps: TooltipProps = { title: 'tip', children: <button type="button">trigger</button> };
    const menuPlacement: MenuPlacement = 'bottom';
    const menuAlign: MenuAlign = 'start';
    const menuProps: MenuProps = {
      trigger: <button type="button">open</button>,
      children: null,
      placement: menuPlacement,
      align: menuAlign,
    };
    const menuItemSize: MenuItemSize = 'sm';
    const menuItemProps: MenuItemProps = { size: menuItemSize, selected: true };
    const menuLinkItemProps: MenuLinkItemProps = { href: '/docs', target: '_blank', size: menuItemSize };
    const menuCheckboxItemProps: MenuCheckboxItemProps = { checked: true, size: menuItemSize };
    const tableProps: TableProps = {};
    const tableRowProps: TableRowProps = {};
    const tableCellProps: TableCellProps = {};
    const sortDirection: SortDirection = 'asc';
    const sharedSize: Size = 'md';
    const sharedStatus: Status = 'error';
    const tabsVariant: TabsVariant = 'enclosed';
    const tabsProps: TabsProps = { defaultValue: 'one', variant: tabsVariant };
    const tabsValue: TabsValue = 1;
    const noTab: TabsProps['value'] = null;
    const tabsOrientation: TabsOrientation = 'vertical';
    const tabListProps: TabListProps = { 'aria-label': 'Sections' };
    const tabListVariant: TabListVariant = 'fullWidth';
    const tabProps: TabProps = { value: 'one' };
    const tabStyle: TabStyle = { '--perses-tab-min-height': '3rem' };
    const tabPanelProps: TabPanelProps = { value: 'one' };
    const textFieldProps: TextFieldProps = { label: 'Name' };
    const textFieldStyle: TextFieldStyle = { '--perses-textfield-size-md': '2.5rem' };
    const textProps: TextProps = { as: 'p', size: 'sm', weight: 'medium', color: 'secondary' };
    const textHelperProps: TextHelperProps = { status: 'error' };

    expect(alertProps).toBeDefined();
    expect(severity).toBe('info');
    expect(boxProps).toBeDefined();
    expect(spacingToken).toBe('md');
    expect(spacingValue).toBe(100);
    expect(buttonProps).toBeDefined();
    expect(variant).toBe('solid');
    expect(color).toBe('primary');
    expect(size).toBe('md');
    expect(cardProps).toBeDefined();
    expect(cardHeaderProps).toBeDefined();
    expect(cardContentProps).toBeDefined();
    expect(cardVariant).toBe('outline');
    expect(checkboxProps).toBeDefined();
    expect(checkboxColor).toBe('primary');
    expect(checkboxSize).toBe('md');
    expect(chipProps).toBeDefined();
    expect(chipSize).toBe('xs');
    expect(chipVariant).toBe('outline');
    expect(chipStyle).toBeDefined();
    expect(dividerProps).toBeDefined();
    expect(drawerProps).toBeDefined();
    expect(drawerHeaderProps).toBeDefined();
    expect(drawerStyle).toBeDefined();
    expect(drawerSlotProps).toBeDefined();
    expect(drawerContentProps).toBeDefined();
    expect(formControlProps.size).toBe('sm');
    expect(formLabelProps.htmlFor).toBe('name');
    expect(formHelperTextProps.status).toBe('warning');
    expect(formGroupProps.legend).toBe('Columns');
    expect(formControlLabelProps.labelPlacement).toBe('start');
    expect(gridProps.columns).toBe(24);
    expect(gridItemProps.size).toBe(6);
    expect(iconProps).toBeDefined();
    expect(selectProps).toBeDefined();
    expect(selectItemData.label).toBe('Bytes');
    expect(selectItemProps.value).toBe(1);
    expect(selectGroupProps).toBeDefined();
    expect(selectStyle).toBeDefined();
    expect(spinnerProps).toBeDefined();
    expect(stackProps).toBeDefined();
    expect(switchProps).toBeDefined();
    expect(tooltipProps).toBeDefined();
    expect(menuProps).toBeDefined();
    expect(menuItemProps).toBeDefined();
    expect(menuLinkItemProps).toBeDefined();
    expect(menuCheckboxItemProps).toBeDefined();
    expect(tableProps).toBeDefined();
    expect(tableRowProps).toBeDefined();
    expect(tableCellProps).toBeDefined();
    expect(sortDirection).toBe('asc');
    expect(sharedSize).toBe('md');
    expect(sharedStatus).toBe('error');
    expect(tabsProps).toBeDefined();
    expect(tabsProps.variant).toBe('enclosed');
    expect(tabsValue).toBe(1);
    expect(noTab).toBeNull();
    expect(tabsOrientation).toBe('vertical');
    expect(tabListProps).toBeDefined();
    expect(tabListVariant).toBe('fullWidth');
    expect(tabProps).toBeDefined();
    expect(tabStyle).toBeDefined();
    expect(tabPanelProps).toBeDefined();
    expect(textFieldProps).toBeDefined();
    expect(textFieldStyle).toBeDefined();
    expect(textProps).toBeDefined();
    expect(textHelperProps).toBeDefined();
  });
});
