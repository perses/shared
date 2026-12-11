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

import { render, screen } from '@testing-library/react';
import { createRef, forwardRef } from 'react';
import type { FC, ReactElement, SVGProps } from 'react';

import type { ButtonProps, ChipProps } from '../primitives';
import { defaultComponents, defaultIcons } from '../primitives/defaults';
import { ComponentsProvider, useComponents, useNextComponents } from './ComponentsProvider';
import type { ComponentsContextValue, PersesComponents } from './ComponentsProvider';

const components = defaultComponents;
const icons = defaultIcons;

const CustomChip = forwardRef<HTMLDivElement, ChipProps>(function CustomChip({ children }, ref) {
  return (
    <div ref={ref} data-testid="custom-chip">
      Custom: {children}
    </div>
  );
});
const chipOverrides: PersesComponents = { ...components, Chip: CustomChip };

function ChipOverrideConsumer(): ReactElement {
  const {
    components: { Chip },
  } = useComponents();
  return <Chip>Production</Chip>;
}

describe('ComponentsProvider', () => {
  it('renders components passed in via props', () => {
    function TestConsumer(): ReactElement {
      const {
        components: { Button, Alert, Checkbox },
      } = useComponents();
      return (
        <div>
          <Button>Default Button</Button>
          <Alert>Default Alert</Alert>
          <Checkbox label="Default Checkbox" />
        </div>
      );
    }

    render(
      <ComponentsProvider components={components} icons={icons}>
        <TestConsumer />
      </ComponentsProvider>,
    );

    expect(screen.getByText('Default Button')).toBeInTheDocument();
    expect(screen.getByText('Default Alert')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Default Checkbox' })).toBeInTheDocument();
  });

  it('supports overriding an individual component by spreading the defaults', () => {
    const CustomButton = forwardRef<HTMLButtonElement, ButtonProps>(function CustomButton({ children }, ref) {
      return (
        <button ref={ref} data-testid="custom-button">
          {children}
        </button>
      );
    });

    function TestConsumer(): ReactElement {
      const { components } = useComponents();
      return (
        <div>
          <components.Button>My Button</components.Button>
          <components.Alert>My Alert</components.Alert>
        </div>
      );
    }

    render(
      <ComponentsProvider components={{ ...components, Button: CustomButton }} icons={icons}>
        <TestConsumer />
      </ComponentsProvider>,
    );

    expect(screen.getByTestId('custom-button')).toBeInTheDocument();
    expect(screen.getByText('My Alert')).toBeInTheDocument();
  });

  it('preserves ref support for primitives when consumed from the provider', () => {
    const buttonRef = createRef<HTMLButtonElement>();
    const iconButtonRef = createRef<HTMLButtonElement>();
    const alertRef = createRef<HTMLDivElement>();

    function TestConsumer(): ReactElement {
      const {
        components: { Alert, Button, IconButton },
      } = useComponents();
      return (
        <>
          <Button ref={buttonRef}>Save</Button>
          <IconButton ref={iconButtonRef} aria-label="Close">
            X
          </IconButton>
          <Alert ref={alertRef}>Saved</Alert>
        </>
      );
    }

    render(
      <ComponentsProvider components={components} icons={icons}>
        <TestConsumer />
      </ComponentsProvider>,
    );

    expect(buttonRef.current).toBeInstanceOf(HTMLButtonElement);
    expect(iconButtonRef.current).toBeInstanceOf(HTMLButtonElement);
    expect(alertRef.current).toBeInstanceOf(HTMLDivElement);
  });

  it('provides text primitives with refs for accessible control descriptions', () => {
    const textRef = createRef<HTMLElement>();
    const helperRef = createRef<HTMLParagraphElement>();

    function TextConsumer(): ReactElement {
      const {
        components: { Text, TextHelper },
      } = useComponents();
      return (
        <>
          <Text as="p" ref={textRef}>
            Publication
          </Text>
          <button aria-describedby="publication-help">Publish</button>
          <TextHelper id="publication-help" ref={helperRef}>
            Visible to your team
          </TextHelper>
        </>
      );
    }

    render(
      <ComponentsProvider components={components} icons={icons}>
        <TextConsumer />
      </ComponentsProvider>,
    );
    expect(textRef.current).toBe(screen.getByText('Publication'));
    expect(helperRef.current).toBe(screen.getByText('Visible to your team'));
    expect(screen.getByRole('button', { name: 'Publish' })).toHaveAccessibleDescription('Visible to your team');
  });

  it('supports overriding Chip', () => {
    render(
      <ComponentsProvider components={chipOverrides} icons={icons}>
        <ChipOverrideConsumer />
      </ComponentsProvider>,
    );

    expect(screen.getByTestId('custom-chip')).toHaveTextContent('Custom: Production');
  });

  it('throws when useComponents is called outside provider', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    function BadConsumer(): null {
      useComponents();
      return null;
    }

    expect(() => render(<BadConsumer />)).toThrow('No ComponentsContext found. Did you forget a ComponentsProvider?');

    consoleSpy.mockRestore();
  });

  it('returns undefined from useNextComponents outside provider', () => {
    const values: Array<ComponentsContextValue | undefined> = [];
    function Collector(): null {
      values.push(useNextComponents());
      return null;
    }

    render(<Collector />);

    expect(values).toEqual([undefined]);
  });

  it('returns the provided components and icons from useNextComponents inside provider', () => {
    const values: Array<ComponentsContextValue | undefined> = [];
    function Collector(): null {
      values.push(useNextComponents());
      return null;
    }

    render(
      <ComponentsProvider components={chipOverrides} icons={icons}>
        <Collector />
      </ComponentsProvider>,
    );

    expect(values[0]?.components).toBe(chipOverrides);
    expect(values[0]?.icons).toBe(icons);
  });

  it('supports icon overrides independently of component overrides', () => {
    const CustomErrorIcon: FC<SVGProps<SVGSVGElement>> = (props) => (
      <svg data-testid="custom-error" {...props}>
        <circle cx="12" cy="12" r="10" />
      </svg>
    );

    function TestConsumer(): ReactElement {
      const { icons, components } = useComponents();
      return (
        <div>
          <icons.Error data-testid="rendered-error" />
          <components.Button>Still Default</components.Button>
        </div>
      );
    }

    render(
      <ComponentsProvider components={components} icons={{ ...icons, Error: CustomErrorIcon }}>
        <TestConsumer />
      </ComponentsProvider>,
    );

    expect(screen.getByTestId('rendered-error')).toBeInTheDocument();
    expect(screen.getByText('Still Default')).toBeInTheDocument();
  });

  it('memoizes context value when props are stable', () => {
    const values: ComponentsContextValue[] = [];

    function Collector(): null {
      values.push(useComponents());
      return null;
    }

    const { rerender } = render(
      <ComponentsProvider components={components} icons={icons}>
        <Collector />
      </ComponentsProvider>,
    );

    rerender(
      <ComponentsProvider components={components} icons={icons}>
        <Collector />
      </ComponentsProvider>,
    );

    expect(values).toHaveLength(2);
    expect(values[0]).toBe(values[1]);
  });

  it('memoizes context value when override object reference is stable (hoisted)', () => {
    const values: ComponentsContextValue[] = [];

    function Collector(): null {
      values.push(useComponents());
      return null;
    }

    const CustomButton = forwardRef<HTMLButtonElement, ButtonProps>(function CustomButton({ children }, ref) {
      return <button ref={ref}>{children}</button>;
    });

    const overrides = { ...components, Button: CustomButton };

    const { rerender } = render(
      <ComponentsProvider components={overrides} icons={icons}>
        <Collector />
      </ComponentsProvider>,
    );

    rerender(
      <ComponentsProvider components={overrides} icons={icons}>
        <Collector />
      </ComponentsProvider>,
    );

    expect(values).toHaveLength(2);
    expect(values[0]).toBe(values[1]);
  });

  it('does not automatically merge partial components with defaults', () => {
    const partialComponents = { Button: components.Button } as PersesComponents;

    function TestConsumer(): ReactElement {
      const { components } = useComponents();
      return <div data-testid="alert-check">{String(components.Alert)}</div>;
    }

    render(
      <ComponentsProvider components={partialComponents} icons={icons}>
        <TestConsumer />
      </ComponentsProvider>,
    );

    expect(screen.getByTestId('alert-check')).toHaveTextContent('undefined');
  });

  it('renders a custom component injected via provider', () => {
    const CustomButton = forwardRef<HTMLButtonElement, ButtonProps>(function CustomButton({ children, ...rest }, ref) {
      return (
        <button ref={ref} {...rest} className="custom-injected">
          Custom: {children}
        </button>
      );
    });

    function App(): ReactElement {
      const { components } = useComponents();
      return <components.Button>Click Me</components.Button>;
    }

    render(
      <ComponentsProvider components={{ ...components, Button: CustomButton }} icons={icons}>
        <App />
      </ComponentsProvider>,
    );

    const button = screen.getByText('Custom: Click Me');
    expect(button).toBeInTheDocument();
    expect(button).toHaveClass('custom-injected');
  });

  it('renders icons passed in via props', () => {
    function TestConsumer(): ReactElement {
      const { icons } = useComponents();
      return (
        <div>
          <icons.Error data-testid="error-icon" />
          <icons.Info data-testid="info-icon" />
          <icons.Success data-testid="success-icon" />
          <icons.Warning data-testid="warning-icon" />
        </div>
      );
    }

    render(
      <ComponentsProvider components={components} icons={icons}>
        <TestConsumer />
      </ComponentsProvider>,
    );

    expect(screen.getByTestId('error-icon')).toBeInTheDocument();
    expect(screen.getByTestId('info-icon')).toBeInTheDocument();
    expect(screen.getByTestId('success-icon')).toBeInTheDocument();
    expect(screen.getByTestId('warning-icon')).toBeInTheDocument();
  });
});
