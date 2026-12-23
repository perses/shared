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

import { Select as BaseSelect } from '@base-ui/react/select';
import { clsx } from 'clsx';
import { useMemo, useRef } from 'react';
import type { ReactElement, ReactNode, Ref } from 'react';

import { hasContent } from '../hasContent';
import { Icon } from '../Icon';
import { SELECT_ALL_VALUE, resolveSelectAllChange, selectableValues } from './selectAll';
import { SelectAllItem } from './SelectAllItem';
import { SelectChips } from './SelectChips';
import type { SelectValue } from './SelectItem';
import { SelectListHeader, SelectShell } from './SelectShell';
import type { SelectEngineProps, SelectShellProps } from './SelectShell';
import { isEmptySelection, isMultipleValue } from './selectValue';
import type { SelectCurrentValue } from './selectValue';

const renderIcon = <Icon />;

function BasicPopup({ engine, wrapperRef }: Pick<SelectShellProps, 'engine' | 'wrapperRef'>): ReactElement {
  const {
    slotProps,
    themeMode,
    placement,
    align,
    offset,
    size,
    listHeader,
    selectAll,
    options,
    loading,
    loadingText,
    emptyText,
    optionNodes,
    value,
    optionsByValue,
  } = engine;
  const allValues = useMemo(() => options.map((option) => option.value), [options]);
  const selectable = useMemo(() => selectableValues(allValues, optionsByValue), [allValues, optionsByValue]);
  const selected = isMultipleValue(value) ? value : [];
  const hasSelectAllRow = selectAll !== undefined && selectable.length > 0;
  return (
    <BaseSelect.Portal>
      <BaseSelect.Positioner
        className={clsx('ps-Select__positioner', slotProps?.positioner?.className)}
        style={slotProps?.positioner?.style}
        data-perses-mode={themeMode}
        anchor={wrapperRef}
        side={placement}
        align={align}
        sideOffset={offset}
        alignItemWithTrigger={false}
      >
        <BaseSelect.Popup
          className={clsx('ps-Select__popup', slotProps?.popup?.className)}
          style={slotProps?.popup?.style}
          data-size={size}
        >
          <SelectListHeader listHeader={listHeader} filteredValues={allValues} />
          {options.length === 0 && <div className="ps-Select__empty">{loading ? loadingText : emptyText}</div>}
          <BaseSelect.List
            className={clsx('ps-Select__list', slotProps?.list?.className)}
            style={slotProps?.list?.style}
            data-has-select-all={hasSelectAllRow || undefined}
          >
            {selectAll && (
              <SelectAllItem
                engine="basic"
                config={selectAll}
                selected={selected}
                filtered={selectable}
                matching={false}
              />
            )}
            {optionNodes}
          </BaseSelect.List>
        </BaseSelect.Popup>
      </BaseSelect.Positioner>
    </BaseSelect.Portal>
  );
}

/** The button-trigger engine: a Base UI `Select` whose value and open state are owned by `Select`. */
export function BasicEngine(props: SelectEngineProps): ReactElement {
  const {
    forwardedRef,
    focusableProps,
    label,
    placeholder,
    icon,
    required,
    readOnly,
    disabled,
    name,
    form,
    multiple,
    chips,
    loading,
    loadingText,
    value,
    setValue,
    open,
    setOpen,
    options,
    optionsByValue,
    renderValue,
    selectAll,
    slotProps,
  } = props;
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const hasSelectAll = selectAll !== undefined;
  // From `optionsByValue`, not `options`, so a selected value that dropped out of the current items keeps its label.
  const baseItems = useMemo(() => {
    const items = Array.from(optionsByValue.values(), (option) => ({ value: option.value, label: option.content }));
    return hasSelectAll ? [{ value: SELECT_ALL_VALUE, label: 'Select all' }, ...items] : items;
  }, [optionsByValue, hasSelectAll]);
  const selectable = useMemo(
    () =>
      selectableValues(
        options.map((option) => option.value),
        optionsByValue,
      ),
    [options, optionsByValue],
  );
  const values = isMultipleValue(value) ? value : [];
  // The chips sit outside the button, so the trigger keeps the labels for screen readers (they are visually hidden).
  const renderTriggerValue = (current: SelectCurrentValue): ReactNode => {
    if (isEmptySelection(current)) return placeholder;
    const labels = values.map((selected) => optionsByValue.get(selected)?.label ?? String(selected));
    return <span className="ps-Select__visually-hidden">{labels.join(', ')}</span>;
  };

  return (
    <BaseSelect.Root<SelectValue, boolean>
      items={baseItems}
      multiple={multiple}
      value={value as SelectValue | SelectValue[] | null}
      onValueChange={(next) => setValue(resolveSelectAllChange(next as SelectCurrentValue, value, () => selectable))}
      name={name}
      form={form}
      required={required}
      readOnly={readOnly}
      disabled={disabled}
      open={open}
      onOpenChange={setOpen}
      modal={false}
    >
      <SelectShell
        engine={props}
        wrapperRef={wrapperRef}
        labelRef={labelRef}
        label={
          hasContent(label) ? (
            <BaseSelect.Label
              ref={labelRef}
              className={clsx('ps-Select__label', slotProps?.label?.className)}
              style={slotProps?.label?.style}
            >
              {label}
            </BaseSelect.Label>
          ) : null
        }
        field={
          <>
            {chips && values.length > 0 && <SelectChips engine={props} />}
            <BaseSelect.Trigger
              {...focusableProps}
              aria-busy={loading || undefined}
              ref={forwardedRef as Ref<HTMLButtonElement>}
              className={clsx('ps-Select__trigger', slotProps?.trigger?.className)}
              style={slotProps?.trigger?.style}
            >
              <BaseSelect.Value className="ps-Select__value" placeholder={placeholder}>
                {chips ? renderTriggerValue : renderValue}
              </BaseSelect.Value>
            </BaseSelect.Trigger>
          </>
        }
        trailing={
          hasContent(icon) ? (
            <BaseSelect.Icon className="ps-Select__icon" render={renderIcon}>
              {icon}
            </BaseSelect.Icon>
          ) : null
        }
        liveRegion={
          // `<output>` is an implicit live region; `aria-live` covers screen readers that do not treat it as one.
          <output aria-live="polite" className="ps-Select__status ps-Select__visually-hidden">
            {loading && open ? loadingText : null}
          </output>
        }
        popup={<BasicPopup engine={props} wrapperRef={wrapperRef} />}
      />
    </BaseSelect.Root>
  );
}
