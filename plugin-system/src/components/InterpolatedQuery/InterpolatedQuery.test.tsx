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

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { useState } from 'react';

import { InterpolatedQueryButton } from './InterpolatedQueryButton';
import { InterpolatedQueryView } from './InterpolatedQueryView';

function Harness({ query }: { query: string }): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <>
      <InterpolatedQueryButton open={open} onClick={() => setOpen(!open)} />
      {open && <InterpolatedQueryView query={query} onClose={() => setOpen(false)} />}
    </>
  );
}

describe('InterpolatedQuery', () => {
  it('toggles the interpolated query with the button', async () => {
    render(<Harness query='up{job="api"}' />);
    expect(screen.queryByTestId('interpolated-query')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Show interpolated query' }));
    expect(screen.getByTestId('interpolated-query')).toHaveTextContent('up{job="api"}');
    expect(screen.getAllByRole('button', { name: 'Hide interpolated query' })[0]).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await userEvent.click(screen.getAllByRole('button', { name: 'Hide interpolated query' })[0]!);
    expect(screen.queryByTestId('interpolated-query')).not.toBeInTheDocument();
  });

  it('closes with the close button of the view', async () => {
    const onClose = vi.fn();
    render(<InterpolatedQueryView query="up" onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Hide interpolated query' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders custom content instead of the raw query', () => {
    render(
      <InterpolatedQueryView query="up" onClose={vi.fn()}>
        <span>highlighted</span>
      </InterpolatedQueryView>,
    );
    expect(screen.getByTestId('interpolated-query')).toHaveTextContent('highlighted');
    expect(screen.getByTestId('interpolated-query')).not.toHaveTextContent(/^up$/);
  });

  it('copies the interpolated query to the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<InterpolatedQueryView query='rate(http_requests_total{job="api"}[1m])' onClose={vi.fn()} />);

    userEvent.click(screen.getByRole('button', { name: 'Copy interpolated query' }));

    expect(writeText).toHaveBeenCalledWith('rate(http_requests_total{job="api"}[1m])');
    await waitFor(() => expect(screen.getByTestId('CheckIcon')).toBeInTheDocument());
  });
});
