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

import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';

import { FormControl, FormLabel } from '../FormControl';
import type { Size, Status } from '../types';
import { TextField } from './TextField';
import type { TextFieldStyle } from './TextField';

const responsiveWidth = { default: '100%', md: '20rem' };
const STYLE_OVERRIDE = { width: '99px' };
const COLOR_STYLE = { color: 'red' };
const SIZE_OVERRIDE_STYLE: TextFieldStyle = { '--perses-textfield-size-md': '40px' };
const DOLLAR = <span>$</span>;
const PERCENT = <span>%</span>;
const START_ICON = <span data-testid="start-icon" />;
const END_ICON = <span data-testid="end-icon" />;
/** Root element of the field whose control is named by `label`. */
const getRoot = (label = 'Name'): HTMLElement => screen.getByLabelText(label).closest('.ps-TextField') as HTMLElement;

describe('TextField', () => {
  it('renders an input associated with its label', () => {
    render(<TextField label="Name" />);
    expect(screen.getByLabelText('Name')).toBeInTheDocument();
  });

  it('applies the ps-TextField class to the root', () => {
    render(<TextField label="Name" />);
    expect(getRoot()).toHaveClass('ps-TextField');
  });

  it('renders helper text', () => {
    render(<TextField label="Name" helperText="Required" />);
    expect(screen.getByText('Required')).toBeInTheDocument();
  });

  it('renders 0 as a label and helper text, and skips an empty string', () => {
    render(<TextField label={0} helperText={0} startElement={0} />);
    expect(screen.getByRole('textbox', { name: '0' })).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveAccessibleDescription('0');
    expect(document.querySelector('.ps-TextField__adornment--start')).toHaveTextContent('0');

    render(<TextField aria-label="Empty" helperText="" startElement="" />);
    const empty = screen.getByRole('textbox', { name: 'Empty' });
    expect(empty.closest('.ps-TextField')?.querySelector('.ps-TextField__helper')).toBeNull();
    expect(empty.closest('.ps-TextField')?.querySelector('.ps-TextField__adornment--start')).toBeNull();
  });

  it('sets data-status="error" when status is error', () => {
    render(<TextField label="Name" status="error" />);
    expect(getRoot()).toHaveAttribute('data-status', 'error');
  });

  it('sets data-status="warning" when status is warning', () => {
    render(<TextField label="Name" status="warning" />);
    expect(getRoot()).toHaveAttribute('data-status', 'warning');
  });

  it('sets data-status="success" when status is success', () => {
    render(<TextField label="Name" status="success" />);
    expect(getRoot()).toHaveAttribute('data-status', 'success');
  });

  it('sets data-full-width when fullWidth is true', () => {
    render(<TextField label="Name" fullWidth />);
    expect(getRoot()).toHaveAttribute('data-full-width');
  });

  it('sets data-size on the root', () => {
    render(<TextField label="Name" size="lg" />);
    expect(getRoot()).toHaveAttribute('data-size', 'lg');
  });

  it('accepts a value and calls onChange', async () => {
    const handleChange = vi.fn();
    render(<TextField label="Name" value="" onChange={handleChange} />);
    await userEvent.type(screen.getByLabelText('Name'), 'a');
    expect(handleChange).toHaveBeenCalled();
  });

  it('works uncontrolled with defaultValue and still reports onChange', async () => {
    const handleChange = vi.fn();
    render(<TextField label="Name" defaultValue="a" onChange={handleChange} />);
    const input = screen.getByLabelText('Name');
    expect(input).toHaveValue('a');
    await userEvent.type(input, 'bc');
    expect(input).toHaveValue('abc');
    expect(handleChange).toHaveBeenCalledTimes(2);
  });

  it('supports disabled state', () => {
    render(<TextField label="Name" disabled />);
    expect(screen.getByLabelText('Name')).toBeDisabled();
  });

  it('forwards a ref to the underlying input', () => {
    const ref = createRef<HTMLInputElement | HTMLTextAreaElement>();
    render(<TextField label="Name" ref={ref} />);
    expect(ref.current).toBeInstanceOf(HTMLInputElement);
  });

  it('renders without a visible label when aria-label is provided', () => {
    render(<TextField aria-label="Search" placeholder="Search" />);
    expect(screen.getByPlaceholderText('Search')).toBeInTheDocument();
  });

  it('rejects overriding a visible label with aria-label or aria-labelledby at the type level', () => {
    // @ts-expect-error -- aria-label would override the visible label as the accessible name (WCAG 2.5.3)
    const withAriaLabel = <TextField label="Name" aria-label="Different" />;
    // @ts-expect-error -- aria-labelledby would override the visible label as the accessible name (WCAG 2.5.3)
    const withAriaLabelledBy = <TextField label="Name" aria-labelledby="other" />;
    expect([withAriaLabel, withAriaLabelledBy]).toHaveLength(2);
  });

  it('renders a textarea when multiline is true', () => {
    render(<TextField label="Comment" multiline />);
    expect(screen.getByLabelText('Comment').tagName).toBe('TEXTAREA');
  });

  it('sets rows on the textarea when multiline', () => {
    render(<TextField label="Comment" multiline rows={5} />);
    expect(screen.getByLabelText('Comment')).toHaveAttribute('rows', '5');
  });

  it('sets data-multiline on the root when multiline is true', () => {
    render(<TextField label="Comment" multiline />);
    expect(getRoot('Comment')).toHaveAttribute('data-multiline');
  });

  it('forwards a ref to the underlying textarea when multiline', () => {
    const ref = createRef<HTMLInputElement | HTMLTextAreaElement>();
    render(<TextField label="Comment" multiline ref={ref} />);
    expect(ref.current).toBeInstanceOf(HTMLTextAreaElement);
  });

  it.each([false, true])('renders startElement before the control (multiline=%s)', (multiline) => {
    render(<TextField label="Search" multiline={multiline} startElement={START_ICON} />);
    const input = screen.getByRole('textbox', { name: 'Search' });
    expect(input.previousElementSibling).toContainElement(screen.getByTestId('start-icon'));
    expect(input).not.toHaveAttribute('startelement');
  });

  it.each([false, true])('renders endElement after the control (multiline=%s)', (multiline) => {
    render(<TextField label="Search" multiline={multiline} endElement={END_ICON} />);
    const input = screen.getByRole('textbox', { name: 'Search' });
    expect(input.nextElementSibling).toContainElement(screen.getByTestId('end-icon'));
    expect(input).not.toHaveAttribute('endelement');
  });

  it('applies a plain width through a custom property', () => {
    render(<TextField label="Name" width="20rem" />);
    const root = getRoot();
    expect(root).toHaveClass('ps-width');
    expect(root).toHaveStyle({ '--ps-width': '20rem' });
  });

  it('applies responsive width via the style-prop class and CSS variables', () => {
    render(<TextField label="Name" width={responsiveWidth} />);
    const root = getRoot();
    expect(root).toHaveClass('ps-width');
    expect(root).toHaveStyle({
      '--ps-width': '100%',
      '--ps-width-md': '20rem',
    });
  });

  it('applies spacing and overflow props to the root', () => {
    render(<TextField label="Name" m="md" overflow="hidden" />);
    const root = getRoot();
    expect(root).toHaveClass('ps-m', 'ps-overflow');
    expect(root).toHaveStyle({
      '--ps-m': 'var(--perses-spacing-md)',
      '--ps-overflow': 'hidden',
    });
  });

  it('does not accept a display prop because the stylesheet fixes display', () => {
    // @ts-expect-error display is fixed by the TextField stylesheet
    render(<TextField label="Name" display="block" />);
    const root = getRoot();
    expect(root).not.toHaveClass('ps-display');
    expect(root.style.getPropertyValue('--ps-display')).toBe('');
  });

  it('does not leak a type-bypassed display value onto the input', () => {
    // @ts-expect-error display is fixed by the TextField stylesheet
    render(<TextField label="Name" display="block" />);
    const input = screen.getByRole('textbox');
    expect(input).not.toHaveAttribute('display');
    expect(input.style.display).toBe('');
  });

  it('places className and style on the root, not the input', () => {
    const { container } = render(<TextField label="Name" className="custom" style={COLOR_STYLE} />);
    const root = container.querySelector<HTMLElement>('.ps-TextField');
    expect(root).toHaveClass('custom');
    expect(root?.style.color).toBe('red');

    const input = screen.getByRole('textbox');
    expect(input).not.toHaveClass('custom');
    expect(input.style.color).toBe('');
  });

  it('applies a per-size override custom property to the root', () => {
    const { container } = render(<TextField label="Name" style={SIZE_OVERRIDE_STYLE} />);

    const root = container.querySelector<HTMLElement>('.ps-TextField');
    expect(root?.style.getPropertyValue('--perses-textfield-size-md')).toBe('40px');
  });

  it('merges the style prop and lets it override computed styles', () => {
    render(<TextField label="Name" width="20rem" style={STYLE_OVERRIDE} />);
    expect(getRoot()).toHaveStyle({ width: '99px' });
  });

  it('does not forward style props to the input', () => {
    render(<TextField label="Name" m="md" width="20rem" id="x" />);
    const input = screen.getByLabelText('Name');
    expect(input).toHaveAttribute('id', 'x');
    expect(input).not.toHaveAttribute('m');
    expect(input).not.toHaveAttribute('width');
  });

  it('sets readonly on the input when readOnly', () => {
    render(<TextField label="Name" readOnly />);
    expect(screen.getByLabelText('Name')).toHaveAttribute('readonly');
  });

  it('applies every size and status combination', () => {
    const sizes: Size[] = ['xs', 'sm', 'md', 'lg'];
    const statuses: Array<Status | undefined> = [undefined, 'error', 'warning', 'success', 'info'];
    for (const size of sizes) {
      for (const status of statuses) {
        const { unmount } = render(<TextField label="Name" size={size} status={status} />);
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
    render(<TextField label="Name" />);
    expect(getRoot()).toHaveAttribute('data-size', 'md');
  });

  describe('accessibility', () => {
    it('names the input from the label via htmlFor/id, with a generated id', () => {
      render(<TextField label="Name" />);
      const input = screen.getByRole('textbox', { name: 'Name' });
      expect(input.id).not.toBe('');
      expect(screen.getByText('Name')).toHaveAttribute('for', input.id);
    });

    it('uses a provided id for both the input and the label', () => {
      render(<TextField label="Name" id="custom" />);
      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute('id', 'custom');
      expect(screen.getByText('Name')).toHaveAttribute('for', 'custom');
    });

    it('generates distinct ids for multiple fields', () => {
      render(
        <>
          <TextField label="First" />
          <TextField label="Second" />
        </>,
      );
      expect(screen.getByLabelText('First').id).not.toBe(screen.getByLabelText('Second').id);
    });

    it('supports aria-label when there is no visible label', () => {
      render(<TextField aria-label="Search" />);
      expect(screen.getByRole('textbox', { name: 'Search' })).toBeInTheDocument();
    });

    it('supports aria-labelledby', () => {
      render(
        <>
          <span id="lbl">External label</span>
          <TextField aria-labelledby="lbl" />
        </>,
      );
      expect(screen.getByRole('textbox', { name: 'External label' })).toBeInTheDocument();
    });

    it('does not include start/end elements or helper text in the accessible name', () => {
      render(<TextField label="Amount" helperText="In dollars" startElement={DOLLAR} endElement={PERCENT} />);
      expect(screen.getByText('$')).toBeInTheDocument();
      expect(screen.getByText('%')).toBeInTheDocument();
      expect(screen.getByRole('textbox', { name: 'Amount' })).toBeInTheDocument();
    });

    it('links helper text through aria-describedby', () => {
      render(<TextField label="Name" helperText="Shown to your team" />);
      const input = screen.getByRole('textbox', { name: 'Name' });
      expect(input).toHaveAccessibleDescription('Shown to your team');
    });

    it('has no aria-describedby without helper text', () => {
      render(<TextField label="Name" />);
      expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-describedby');
    });

    it('keeps a consumer aria-describedby alongside the helper text', () => {
      render(
        <>
          <span id="extra">Extra hint</span>
          <TextField label="Name" helperText="Helper" aria-describedby="extra" />
        </>,
      );
      expect(screen.getByRole('textbox')).toHaveAccessibleDescription('Extra hint Helper');
    });

    it('sets aria-invalid for the error status only', () => {
      const statuses: Array<Status | undefined> = [undefined, 'warning', 'success', 'info'];
      const { rerender } = render(<TextField label="Name" status="error" helperText="Required" />);
      expect(screen.getByRole('textbox')).toBeInvalid();
      expect(screen.getByRole('textbox')).toHaveAccessibleDescription('Required');
      for (const status of statuses) {
        rerender(<TextField label="Name" status={status} />);
        expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-invalid', 'true');
      }
    });

    it('honors an explicit aria-invalid', () => {
      render(<TextField label="Name" aria-invalid="true" />);
      expect(screen.getByRole('textbox')).toBeInvalid();
    });

    it('marks required fields natively', () => {
      render(<TextField label="Name" required />);
      expect(screen.getByRole('textbox', { name: 'Name' })).toBeRequired();
    });

    it('exposes the disabled state and prevents typing', async () => {
      const handleChange = vi.fn();
      render(<TextField label="Name" disabled onChange={handleChange} />);
      const input = screen.getByRole('textbox', { name: 'Name' });
      expect(input).toBeDisabled();
      await userEvent.type(input, 'a');
      expect(handleChange).not.toHaveBeenCalled();
    });

    it('exposes the read-only state', () => {
      render(<TextField label="Name" readOnly />);
      expect(screen.getByRole('textbox')).toHaveAttribute('readonly');
    });

    it('is reachable and operable by keyboard', () => {
      render(<TextField label="Name" />);
      userEvent.tab();
      const input = screen.getByRole('textbox', { name: 'Name' });
      expect(input).toHaveFocus();
      userEvent.keyboard('abc');
      expect(input).toHaveValue('abc');
    });

    it('focuses the control when the label is clicked', async () => {
      render(<TextField label="Name" />);
      await userEvent.click(screen.getByText('Name'));
      expect(screen.getByRole('textbox')).toHaveFocus();
    });

    it('skips disabled fields in the tab order', async () => {
      render(
        <>
          <TextField label="First" disabled />
          <TextField label="Second" />
        </>,
      );
      userEvent.tab();
      expect(screen.getByLabelText('Second')).toHaveFocus();
    });

    it('gives a multiline textarea the same name, description and invalid wiring', () => {
      render(<TextField label="Comment" multiline status="error" helperText="Too short" required />);
      const textarea = screen.getByRole('textbox', { name: 'Comment' });
      expect(textarea.tagName).toBe('TEXTAREA');
      expect(textarea).toHaveAccessibleDescription('Too short');
      expect(textarea).toBeInvalid();
      expect(textarea).toBeRequired();
    });

    it('lets a multiline textarea be typed into by keyboard', async () => {
      render(<TextField label="Comment" multiline />);
      userEvent.tab();
      userEvent.keyboard('a{enter}b');
      expect(screen.getByRole('textbox')).toHaveValue('a\nb');
    });

    it('forwards a function ref', () => {
      const ref = vi.fn();
      render(<TextField label="Name" ref={ref} />);
      expect(ref).toHaveBeenCalledWith(expect.any(HTMLInputElement));
    });
  });

  describe('labelPlacement', () => {
    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });
    it('renders the label above the wrapper by default, with no notch', () => {
      const { container } = render(<TextField label="Name" />);
      const label = screen.getByText('Name');
      expect(getRoot()).toHaveAttribute('data-label-placement', 'top');
      expect(label.closest('.ps-TextField__wrapper')).toBeNull();
      expect(label.nextElementSibling).toHaveClass('ps-TextField__wrapper');
      expect(container.querySelector('.ps-FieldNotch')).toBeNull();
    });

    it('renders the label inside the wrapper over a hidden notch and keeps it as the accessible name', () => {
      render(<TextField label="Name" labelPlacement="notched" slotProps={{ label: { className: 'custom-label' } }} />);
      const wrapper = screen.getByRole('textbox', { name: 'Name' }).closest('.ps-TextField__wrapper');
      const notch = wrapper?.querySelector('fieldset');
      expect(getRoot()).toHaveAttribute('data-label-placement', 'notched');
      expect(wrapper?.querySelector('label')).toHaveClass('ps-TextField__label', 'custom-label');
      expect(notch).toHaveClass('ps-FieldNotch');
      expect(notch).toHaveAttribute('aria-hidden', 'true');
      expect(notch?.querySelector('legend')).toBeEmptyDOMElement();
      expect(screen.getAllByText('Name')).toHaveLength(1);
    });

    it('sizes the notch gap from the measured label width', () => {
      const widthSpy = vi
        .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
        .mockReturnValue({ width: 42 } as DOMRect);
      render(<TextField label="Name" labelPlacement="notched" />);
      expect(getRoot().querySelector('legend')).toHaveStyle({ width: '42px' });
      widthSpy.mockRestore();
    });

    it('resizes the notch gap when the label resizes and stops observing on unmount', () => {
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
      const { unmount } = render(<TextField label="Name" labelPlacement="notched" />);
      const legend = getRoot().querySelector('legend');
      expect(observe).toHaveBeenCalledWith(screen.getByText('Name'));
      expect(legend).toHaveStyle({ width: '42px' });

      widthSpy.mockReturnValue({ width: 80 } as DOMRect);
      act(() => {
        for (const callback of callbacks) callback([], {} as ResizeObserver);
      });
      expect(legend).toHaveStyle({ width: '80px' });

      unmount();
      expect(disconnect).toHaveBeenCalled();
    });

    it.each([
      ['an aria-label only', <TextField key="aria" aria-label="Name" labelPlacement="notched" />],
      ['a boolean label', <TextField key="bool" label={false} labelPlacement="notched" />],
      [
        'a FormControl label',
        <FormControl key="fc">
          <FormLabel>Name</FormLabel>
          <TextField labelPlacement="notched" />
        </FormControl>,
      ],
    ])('falls back to the top placement with %s, since there is no label to float', (_, field) => {
      const { container } = render(field);
      expect(container.querySelector('.ps-TextField')).toHaveAttribute('data-label-placement', 'top');
      expect(container.querySelector('.ps-FieldNotch')).toBeNull();
    });

    it('floats a 0 label, which counts as content', () => {
      render(<TextField label={0} labelPlacement="notched" />);
      expect(getRoot('0')).toHaveAttribute('data-label-placement', 'notched');
      expect(getRoot('0').querySelector('.ps-FieldNotch')).not.toBeNull();
    });

    it.each(['error', 'success'] as const)('keeps the notch with status %s and helper text', (status) => {
      render(<TextField label="Name" labelPlacement="notched" status={status} helperText="Hint" />);
      expect(getRoot()).toHaveAttribute('data-status', status);
      expect(getRoot().querySelector('.ps-FieldNotch')).not.toBeNull();
      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAccessibleDescription('Hint');
    });

    it('renders an inline label beside the wrapper, with no notch, as the accessible name', () => {
      render(
        <TextField
          label="Name"
          labelPlacement="inline"
          helperText="Hint"
          className="custom"
          width="20rem"
          slotProps={{ label: { className: 'custom-label' } }}
        />,
      );
      const input = screen.getByRole('textbox', { name: 'Name' });
      const label = screen.getByText('Name');
      expect(getRoot()).toHaveAttribute('data-label-placement', 'inline');
      expect(getRoot()).toHaveClass('custom', 'ps-width');
      expect(label).toHaveClass('ps-TextField__label', 'custom-label');
      expect(label.parentElement).toBe(getRoot());
      expect(label.nextElementSibling).toHaveClass('ps-TextField__wrapper');
      expect(getRoot().querySelector('.ps-FieldNotch')).toBeNull();
      expect(input).toHaveAccessibleDescription('Hint');
    });

    it.each([
      ['an aria-label only', <TextField key="aria" aria-label="Name" labelPlacement="inline" />],
      ['a boolean label', <TextField key="bool" label={false} labelPlacement="inline" />],
      [
        'a FormControl label',
        <FormControl key="fc">
          <FormLabel>Name</FormLabel>
          <TextField labelPlacement="inline" />
        </FormControl>,
      ],
    ])('falls back to the top placement with %s, since there is no label to place inline', (_, field) => {
      const { container } = render(field);
      expect(container.querySelector('.ps-TextField')).toHaveAttribute('data-label-placement', 'top');
    });

    it('uses the enclosing FormControl when an inline label is an empty array', () => {
      render(
        <FormControl>
          <FormLabel>Name</FormLabel>
          <TextField label={[]} labelPlacement="inline" />
        </FormControl>,
      );
      expect(getRoot()).toHaveAttribute('data-label-placement', 'top');
      expect(getRoot().querySelector('.ps-TextField__label')).toBeNull();
    });

    it('places a 0 label inline and respects disabled', () => {
      render(<TextField label={0} labelPlacement="inline" disabled />);
      expect(getRoot('0')).toHaveAttribute('data-label-placement', 'inline');
      expect(screen.getByRole('textbox', { name: '0' })).toBeDisabled();
    });
  });
});
