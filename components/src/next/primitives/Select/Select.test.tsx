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

import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import type { ReactElement } from 'react';

import { FormControl, FormLabel } from '../FormControl';
import type { Size, Status } from '../types';
import { Select } from './Select';
import { MODES, getRoot, getTrigger, getWrapper, modeProps, open, renderSelect, units } from './Select.test.utils';
import { SelectGroup } from './SelectGroup';
import { SelectItem } from './SelectItem';
import type { SelectValue } from './SelectItem';

const START_ICON = <span data-testid="start-icon" />;
const END_ICON = <span data-testid="end-icon" />;
const CUSTOM_ICON = <span data-testid="custom-icon" />;
const BOLD_LABEL = (
  <>
    Two <b>bold</b>
  </>
);

function ControlledSelect({ onValueChange }: { onValueChange: (value: SelectValue | null) => void }): ReactElement {
  const [value, setValue] = useState<SelectValue | null>('bytes');
  return (
    <Select
      label="Unit"
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onValueChange(next);
      }}
    >
      {units}
    </Select>
  );
}

describe('Select', () => {
  it('renders a combobox trigger associated with its label', () => {
    renderSelect();
    const trigger = screen.getByLabelText('Unit');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('role', 'combobox');
    expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
    expect(trigger).toHaveClass('ps-Select__trigger');
  });

  it('applies the ps-Select class to the root and does not render the list until opened', () => {
    renderSelect();
    expect(getRoot()).toHaveClass('ps-Select');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('opens on click with options and classes', async () => {
    renderSelect();
    const listbox = await open();
    expect(listbox).toHaveClass('ps-Select__list');
    expect(listbox.parentElement).toHaveClass('ps-Select__popup');
    expect(listbox.parentElement).toHaveAttribute('role', 'presentation');
    expect(listbox.parentElement?.parentElement).toHaveClass('ps-Select__positioner');
    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(3);
    for (const option of options) expect(option).toHaveClass('ps-SelectItem');
    expect(getTrigger()).toHaveAttribute('aria-expanded', 'true');
    expect(getTrigger()).toHaveAttribute('data-popup-open');
  });

  it('selects an option by click and reports the value', async () => {
    const onValueChange = vi.fn();
    renderSelect({ onValueChange });
    await open();
    await userEvent.click(screen.getByRole('option', { name: 'Seconds' }));
    expect(onValueChange).toHaveBeenCalledWith('seconds');
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    expect(getTrigger()).toHaveTextContent('Seconds');
  });

  it('works controlled through value and onValueChange', async () => {
    const onValueChange = vi.fn();
    render(<ControlledSelect onValueChange={onValueChange} />);
    expect(getTrigger()).toHaveTextContent('Bytes');
    await open();
    await userEvent.click(screen.getByRole('option', { name: 'Seconds' }));
    expect(onValueChange).toHaveBeenCalledWith('seconds');
    expect(getTrigger()).toHaveTextContent('Seconds');
  });

  it('works uncontrolled with defaultValue', async () => {
    renderSelect({ defaultValue: 'seconds' });
    expect(getTrigger()).toHaveTextContent('Seconds');
    await open();
    expect(screen.getByRole('option', { name: 'Seconds' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('option', { name: 'Seconds' })).toHaveAttribute('data-selected');
  });

  it('shows the selected item content in the trigger, not the raw value', () => {
    renderSelect({ defaultValue: 2 }, [
      <SelectItem key="2" value={2}>
        {BOLD_LABEL}
      </SelectItem>,
    ]);
    const trigger = getTrigger();
    expect(trigger).toHaveTextContent('Two bold');
    expect(trigger.querySelector('b')).toHaveTextContent('bold');
    expect(trigger).not.toHaveTextContent('2');
  });

  it('keeps the selected label when items no longer include the value', () => {
    const alpha = [{ value: 'a1', label: 'Alpha' }];
    const { rerender } = render(<Select label="Unit" value="a1" items={alpha} />);
    expect(getTrigger()).toHaveTextContent('Alpha');

    rerender(<Select label="Unit" value="a1" items={[]} loading />);

    expect(getTrigger()).toHaveTextContent('Alpha');
  });

  it('shows the content of an item nested in a group', () => {
    renderSelect({ defaultValue: 'alertname' }, [
      <SelectGroup key="g" label="Labels">
        <SelectItem value="alertname">Alert name</SelectItem>
      </SelectGroup>,
    ]);
    expect(getTrigger()).toHaveTextContent('Alert name');
  });

  it('shows the placeholder while nothing is selected', () => {
    renderSelect({ placeholder: 'Pick a unit' });
    const trigger = getTrigger();
    expect(trigger).toHaveTextContent('Pick a unit');
    expect(trigger).toHaveAttribute('data-placeholder');
  });

  it('treats an empty-string value as a normal option', async () => {
    const onValueChange = vi.fn();
    renderSelect({ onValueChange }, [
      <SelectItem key="none" value="">
        None
      </SelectItem>,
      ...units,
    ]);
    await open();
    await userEvent.click(screen.getByRole('option', { name: 'None' }));
    expect(onValueChange).toHaveBeenCalledWith('');
    expect(getTrigger()).toHaveTextContent('None');
  });

  it('warns, without throwing, when a placeholder is combined with an empty-string item', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const message = expect.stringMatching(/should not be combined with a `SelectItem` whose value is ""/);

    const { unmount } = renderSelect({ placeholder: 'Pick a unit' }, [
      <SelectItem key="none" value="">
        None
      </SelectItem>,
      ...units,
    ]);
    expect(getTrigger()).toHaveTextContent('Pick a unit');
    expect(spy).toHaveBeenCalledWith(message);
    unmount();
    spy.mockClear();

    renderSelect({ placeholder: 'Pick a unit' }, [
      <SelectGroup key="g" label="Other">
        <SelectItem value="">None</SelectItem>
      </SelectGroup>,
      ...units,
    ]);
    expect(spy).toHaveBeenCalledWith(message);

    spy.mockRestore();
  });

  it('does not warn about an empty-string item without a placeholder', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderSelect({}, [
      <SelectItem key="none" value="">
        None
      </SelectItem>,
      ...units,
    ]);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('keeps numeric values without coercion', async () => {
    const onValueChange = vi.fn();
    renderSelect({ onValueChange, defaultValue: 0 }, [
      <SelectItem key="0" value={0}>
        Zero
      </SelectItem>,
      <SelectItem key="1" value={1}>
        One
      </SelectItem>,
    ]);
    expect(getTrigger()).toHaveTextContent('Zero');
    await open();
    await userEvent.click(screen.getByRole('option', { name: 'One' }));
    expect(onValueChange).toHaveBeenCalledWith(1);
    expect(onValueChange).not.toHaveBeenCalledWith('1');
  });

  it('renders helper text and data attributes for status, size and fullWidth', () => {
    renderSelect({ helperText: 'Pick one', status: 'warning', size: 'sm', fullWidth: true });
    expect(screen.getByText('Pick one')).toHaveClass('ps-Select__helper');
    const root = getRoot();
    expect(root).toHaveAttribute('data-status', 'warning');
    expect(root).toHaveAttribute('data-size', 'sm');
    expect(root).toHaveAttribute('data-full-width');
  });

  it('renders 0 as a label, helper text and adornment, and skips an empty string', () => {
    renderSelect({ label: 0, helperText: 0, startElement: 0 });
    const trigger = getTrigger('0');
    expect(trigger).toHaveAccessibleDescription('0');
    expect(getRoot('0').querySelector('.ps-Select__adornment--start')).toHaveTextContent('0');

    renderSelect({ label: undefined, 'aria-label': 'Empty', helperText: '', startElement: '' });
    const empty = getRoot('Empty');
    expect(empty.querySelector('.ps-Select__helper')).toBeNull();
    expect(empty.querySelector('.ps-Select__adornment--start')).toBeNull();
  });

  it('renders 0 as a SelectItem startElement', async () => {
    renderSelect({}, [
      <SelectItem key="bytes" value="bytes" startElement={0}>
        Bytes
      </SelectItem>,
    ]);
    await open();
    expect(screen.getByRole('option', { name: /Bytes/ }).querySelector('.ps-SelectItem__start')).toHaveTextContent('0');
  });

  it('applies every size and status combination', () => {
    const sizes: Size[] = ['xs', 'sm', 'md', 'lg'];
    const statuses: Array<Status | undefined> = [undefined, 'error', 'warning', 'success', 'info'];
    for (const size of sizes) {
      for (const status of statuses) {
        const { unmount } = renderSelect({ size, status });
        const root = getRoot();
        expect(root).toHaveAttribute('data-size', size);
        if (status) {
          expect(root).toHaveAttribute('data-status', status);
        } else {
          expect(root).not.toHaveAttribute('data-status');
        }
        unmount();
      }
    }
  });

  it('defaults to the md size', () => {
    renderSelect();
    expect(getRoot()).toHaveAttribute('data-size', 'md');
  });

  it('forwards a ref to the trigger button', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <Select label="Unit" ref={ref}>
        {units}
      </Select>,
    );
    expect(ref.current).toBe(getTrigger());
  });

  it('renders a hidden form input carrying name, value and required', async () => {
    const { container } = renderSelect({ name: 'unit', defaultValue: 'bytes', required: true });
    const input = container.querySelector<HTMLInputElement>('input[name="unit"]');
    expect(input).toHaveValue('bytes');
    expect(input).toBeRequired();
    await open();
    await userEvent.click(screen.getByRole('option', { name: 'Seconds' }));
    expect(input).toHaveValue('seconds');
  });

  it('associates the hidden input with an external form through the form attribute', () => {
    render(
      <>
        <form id="settings" data-testid="settings" />
        <Select label="Unit" name="unit" form="settings" defaultValue="bytes">
          {units}
        </Select>
      </>,
    );
    const form = screen.getByTestId<HTMLFormElement>('settings');
    expect(new FormData(form).get('unit')).toBe('bytes');
  });

  it('renders startElement and endElement around the value', () => {
    renderSelect({ startElement: START_ICON, endElement: END_ICON, defaultValue: 'bytes' });
    const trigger = getTrigger();
    const wrapper = getWrapper();
    const start = screen.getByTestId('start-icon').parentElement;
    const end = screen.getByTestId('end-icon').parentElement;
    expect(start).toHaveClass('ps-Select__adornment', 'ps-Select__adornment--start');
    expect(end).toHaveClass('ps-Select__adornment', 'ps-Select__adornment--end');
    expect(start?.parentElement).toBe(wrapper);
    expect(end?.parentElement).toHaveClass('ps-Select__actions');
    expect(end?.parentElement?.parentElement).toBe(wrapper);
    expect(trigger.parentElement).toBe(wrapper);
    expect(trigger).not.toContainElement(start);
    expect(trigger).not.toContainElement(end);
    expect(start?.compareDocumentPosition(trigger)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(trigger.compareDocumentPosition(end as Node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('renders a default chevron, marked for rotation, that icon replaces without the rotation mark', () => {
    const { rerender } = render(<Select label="Unit">{units}</Select>);
    const icon = getRoot().querySelector('.ps-Select__icon');
    expect(icon).toHaveClass('ps-Icon');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon?.querySelector('svg')).toBeInTheDocument();
    expect(icon?.querySelector('.ps-Select__chevron')).toBeInTheDocument();
    expect(getTrigger()).not.toContainElement(icon as HTMLElement);

    rerender(
      <Select label="Unit" icon={CUSTOM_ICON}>
        {units}
      </Select>,
    );
    expect(getRoot().querySelector('.ps-Select__icon')).toContainElement(screen.getByTestId('custom-icon'));
    expect(getRoot().querySelector('.ps-Select__chevron')).toBeNull();
  });

  it('renders no icon wrapper when icon is null', () => {
    renderSelect({ icon: null });
    expect(getRoot().querySelector('.ps-Select__icon')).toBeNull();
  });

  it('supports controlled open state', async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <Select label="Unit" open={false} onOpenChange={onOpenChange}>
        {units}
      </Select>,
    );
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await userEvent.click(getTrigger());
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    rerender(
      <Select label="Unit" open onOpenChange={onOpenChange}>
        {units}
      </Select>,
    );
    expect(await screen.findByRole('listbox')).toBeInTheDocument();
  });

  it('supports defaultOpen', async () => {
    renderSelect({ defaultOpen: true });
    expect(await screen.findByRole('listbox')).toBeInTheDocument();
  });

  it('passes placement and align to the positioner', async () => {
    renderSelect({ placement: 'top', align: 'end' });
    const listbox = await open();
    expect(listbox.parentElement).toHaveAttribute('data-side', 'top');
    expect(listbox.parentElement).toHaveAttribute('data-align', 'end');
  });

  describe('control', () => {
    it('mirrors the open state on the control', async () => {
      renderSelect();
      const wrapper = getWrapper();
      expect(wrapper).not.toHaveAttribute('data-open');
      await open();
      expect(wrapper).toHaveAttribute('data-open');
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(wrapper).not.toHaveAttribute('data-open'));
    });
  });

  describe('value', () => {
    it('accepts a readonly controlled value and hands callbacks a fresh array', async () => {
      const frozen = Object.freeze(['bytes']);
      const renderValue = vi.fn((value: SelectValue[]) => value.join(', '));
      const onValueChange = vi.fn();
      renderSelect({ multiple: true, value: frozen, renderValue, onValueChange });
      const argument = renderValue.mock.calls[0]?.[0];
      expect(argument).toEqual(['bytes']);
      expect(argument).not.toBe(frozen);
      expect(Object.isFrozen(argument)).toBe(false);

      await open();
      await userEvent.click(screen.getByRole('option', { name: 'Seconds' }));
      expect(onValueChange).toHaveBeenCalledWith(['bytes', 'seconds']);
    });
  });

  describe('multiple', () => {
    it('reports an array and joins the selected labels in the trigger', async () => {
      const onValueChange = vi.fn();
      renderSelect({ multiple: true, defaultValue: ['bytes'], onValueChange });
      expect(getTrigger()).toHaveTextContent('Bytes');
      await open();
      await userEvent.click(screen.getByRole('option', { name: 'Seconds' }));
      expect(onValueChange).toHaveBeenCalledWith(['bytes', 'seconds']);
      expect(getTrigger()).toHaveTextContent('Bytes, Seconds');
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    it('toggles an already selected option off', async () => {
      const onValueChange = vi.fn();
      renderSelect({ multiple: true, defaultValue: ['bytes', 'seconds'], onValueChange });
      await open();
      await userEvent.click(screen.getByRole('option', { name: 'Bytes' }));
      expect(onValueChange).toHaveBeenCalledWith(['seconds']);
    });

    it('keeps the selected labels in the trigger for screen readers while chips show them', () => {
      renderSelect({ multiple: true, chips: true, defaultValue: ['bytes', 'seconds'] });
      const trigger = getTrigger();
      expect(trigger.textContent).toBe('Bytes, Seconds');
      expect(trigger.querySelector('span.ps-Select__visually-hidden')).toHaveTextContent('Bytes, Seconds');
    });

    it('types value and onValueChange per mode', () => {
      const single = <Select label="Unit" value="bytes" onValueChange={(v: SelectValue | null) => v} />;
      const many = <Select label="Unit" multiple value={['bytes']} onValueChange={(v: SelectValue[]) => v} />;
      // @ts-expect-error -- single mode does not accept an array value
      const badSingle = <Select label="Unit" value={['bytes']} />;
      // @ts-expect-error -- multiple mode does not accept a scalar value
      const badMany = <Select label="Unit" multiple value="bytes" />;
      expect([single, many, badSingle, badMany]).toHaveLength(4);
    });
  });

  describe('renderValue', () => {
    it('overrides the trigger content for a single value', () => {
      renderSelect({ defaultValue: 'bytes', renderValue: (value: SelectValue | null) => `Unit: ${String(value)}` });
      expect(getTrigger()).toHaveTextContent('Unit: bytes');
    });

    it('overrides the trigger content for multiple values', () => {
      renderSelect({
        multiple: true,
        defaultValue: ['bytes', 'seconds'],
        renderValue: (value: SelectValue[]) => `${value.length} selected`,
      });
      expect(getTrigger()).toHaveTextContent('2 selected');
    });

    it('shows the placeholder instead of calling renderValue while nothing is selected', async () => {
      const renderValue = vi.fn((value: SelectValue | null) => `Unit: ${String(value)}`);
      renderSelect({ placeholder: 'Pick a unit', renderValue });
      const trigger = getTrigger();
      expect(trigger).toHaveTextContent('Pick a unit');
      expect(trigger).toHaveAttribute('data-placeholder');
      expect(renderValue).not.toHaveBeenCalled();

      await open();
      await userEvent.click(screen.getByRole('option', { name: 'Seconds' }));
      expect(trigger).toHaveTextContent('Unit: seconds');
    });

    it('shows the placeholder instead of calling renderValue while no values are selected', async () => {
      renderSelect({
        multiple: true,
        placeholder: 'Pick some units',
        renderValue: (value: SelectValue[]) => `${value.length} selected`,
      });
      const trigger = getTrigger();
      expect(trigger).toHaveTextContent('Pick some units');

      await open();
      await userEvent.click(screen.getByRole('option', { name: 'Bytes' }));
      expect(trigger).toHaveTextContent('1 selected');
      await userEvent.click(screen.getByRole('option', { name: 'Bytes' }));
      expect(trigger).toHaveTextContent('Pick some units');
    });

    it('calls renderValue for an empty selection when there is no placeholder', () => {
      renderSelect({ renderValue: (value: SelectValue | null) => (value === null ? 'Any unit' : String(value)) });
      expect(getTrigger()).toHaveTextContent('Any unit');
    });
  });

  it('marks the basic status region as a polite live region', () => {
    renderSelect({ loading: true });

    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
  });

  describe('labelPlacement', () => {
    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });
    it.each(MODES)('renders the label above the wrapper by default, with no notch (%s)', (mode) => {
      renderSelect(modeProps(mode));
      const label = screen.getByText('Unit');
      expect(getRoot()).toHaveAttribute('data-label-placement', 'top');
      expect(label.closest('.ps-Select__wrapper')).toBeNull();
      expect(label.nextElementSibling).toHaveClass('ps-Select__wrapper');
      expect(getRoot().querySelector('.ps-FieldNotch')).toBeNull();
    });

    it.each(MODES)('renders the label inside the wrapper over a hidden notch, as the accessible name (%s)', (mode) => {
      renderSelect({
        ...modeProps(mode),
        labelPlacement: 'notched',
        slotProps: { label: { className: 'custom-label' } },
      });
      const notch = getWrapper().querySelector('fieldset');
      expect(getRoot()).toHaveAttribute('data-label-placement', 'notched');
      expect(getWrapper().querySelector('.ps-Select__label')).toHaveClass('custom-label');
      expect(getWrapper().querySelector('.ps-Select__label')).toHaveTextContent('Unit');
      expect(getTrigger()).toHaveAccessibleName('Unit');
      expect(notch).toHaveClass('ps-FieldNotch');
      expect(notch).toHaveAttribute('aria-hidden', 'true');
      expect(notch?.querySelector('legend')).toBeEmptyDOMElement();
      expect(screen.getAllByText('Unit')).toHaveLength(1);
    });

    it.each(MODES)('sizes the notch gap from the measured label width (%s)', (mode) => {
      const widthSpy = vi
        .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
        .mockReturnValue({ width: 42 } as DOMRect);
      renderSelect({ ...modeProps(mode), labelPlacement: 'notched' });
      expect(getWrapper().querySelector('legend')).toHaveStyle({ width: '42px' });
      widthSpy.mockRestore();
    });

    it.each(MODES)('resizes the notch gap when the label resizes and stops observing on unmount (%s)', (mode) => {
      const callbacks: ResizeObserverCallback[] = [];
      const observe = vi.fn();
      const disconnect = vi.fn();
      vi.stubGlobal(
        'ResizeObserver',
        class {
          observe = observe;
          disconnect = disconnect;
          unobserve = vi.fn();
          constructor(callback: ResizeObserverCallback) {
            callbacks.push(callback);
          }
        },
      );
      const widthSpy = vi
        .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
        .mockReturnValue({ width: 42 } as DOMRect);
      const { unmount } = renderSelect({ ...modeProps(mode), labelPlacement: 'notched' });
      const legend = getWrapper().querySelector('legend');
      expect(observe).toHaveBeenCalledWith(getWrapper().querySelector('.ps-Select__label'));
      expect(legend).toHaveStyle({ width: '42px' });

      widthSpy.mockReturnValue({ width: 80 } as DOMRect);
      act(() => {
        for (const callback of callbacks) callback([], {} as ResizeObserver);
      });
      expect(legend).toHaveStyle({ width: '80px' });

      unmount();
      expect(disconnect).toHaveBeenCalled();
    });

    it.each(MODES)('opens the list when a notched label is pressed, unlike a top label (%s)', async (mode) => {
      const { unmount } = renderSelect({ ...modeProps(mode), labelPlacement: 'top' });
      await userEvent.click(screen.getByText('Unit'));
      expect(screen.queryByRole('listbox')).toBeNull();
      unmount();

      renderSelect({ ...modeProps(mode), labelPlacement: 'notched' });
      await userEvent.click(screen.getByText('Unit'));
      expect(await screen.findByRole('listbox')).toBeInTheDocument();
    });

    it.each(MODES)('falls back to the top placement with only an aria-label (%s)', (mode) => {
      renderSelect({ ...modeProps(mode), label: undefined, 'aria-label': 'Unit', labelPlacement: 'notched' });
      expect(getRoot()).toHaveAttribute('data-label-placement', 'top');
      expect(getRoot().querySelector('.ps-FieldNotch')).toBeNull();
    });

    it('falls back to the top placement when a FormControl provides the label', () => {
      render(
        <FormControl>
          <FormLabel>Unit</FormLabel>
          <Select labelPlacement="notched">{units}</Select>
        </FormControl>,
      );
      expect(getRoot()).toHaveAttribute('data-label-placement', 'top');
      expect(getRoot().querySelector('.ps-FieldNotch')).toBeNull();
    });

    it('keeps the notch with a status and helper text', () => {
      renderSelect({ labelPlacement: 'notched', status: 'error', helperText: 'Hint' });
      expect(getRoot()).toHaveAttribute('data-status', 'error');
      expect(getWrapper().querySelector('.ps-FieldNotch')).not.toBeNull();
      expect(getTrigger()).toHaveAccessibleDescription('Hint');
    });

    it.each(MODES)('renders an inline label beside the wrapper, with no notch, as the accessible name (%s)', (mode) => {
      renderSelect({
        ...modeProps(mode),
        labelPlacement: 'inline',
        helperText: 'Hint',
        className: 'custom',
        slotProps: { label: { className: 'custom-label' } },
      });
      const label = screen.getByText('Unit');
      expect(getRoot()).toHaveAttribute('data-label-placement', 'inline');
      expect(getRoot()).toHaveClass('custom');
      expect(label).toHaveClass('ps-Select__label', 'custom-label');
      expect(label.parentElement).toBe(getRoot());
      expect(label.nextElementSibling).toHaveClass('ps-Select__wrapper');
      expect(getRoot().querySelector('.ps-FieldNotch')).toBeNull();
      expect(getTrigger()).toHaveAccessibleName('Unit');
      expect(getTrigger()).toHaveAccessibleDescription('Hint');
    });

    it.each(MODES)('falls back to the top placement for an inline label with only an aria-label (%s)', (mode) => {
      renderSelect({ ...modeProps(mode), label: undefined, 'aria-label': 'Unit', labelPlacement: 'inline' });
      expect(getRoot()).toHaveAttribute('data-label-placement', 'top');
    });

    it.each(MODES)('uses the enclosing label when its own fragment is empty (%s)', (mode) => {
      const label = (
        <>
          {null}
          {false}
        </>
      );
      const field = { label, labelPlacement: 'inline' as const, children: units };
      render(
        <FormControl>
          <FormLabel>Unit</FormLabel>
          {mode === 'searchable' ? <Select searchable {...field} /> : <Select {...field} />}
        </FormControl>,
      );
      expect(getRoot()).toHaveAttribute('data-label-placement', 'top');
      expect(getRoot().querySelector('.ps-Select__label')).toBeNull();
      expect(getTrigger()).toHaveAccessibleName('Unit');
    });

    it('falls back to the top placement for an inline label when a FormControl provides the label', () => {
      render(
        <FormControl>
          <FormLabel>Unit</FormLabel>
          <Select labelPlacement="inline">{units}</Select>
        </FormControl>,
      );
      expect(getRoot()).toHaveAttribute('data-label-placement', 'top');
    });
  });
});
