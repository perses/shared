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

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { DashboardLink } from '../LinksDisplay/dashboard-link';
import { DashboardLinksEditor } from './DashboardLinksEditor';

vi.mock('../../context', () => ({
  useDiscardChangesConfirmationDialog: (): {
    discardChangesConfirmationDialog: undefined;
    openDiscardChangesConfirmationDialog: ReturnType<typeof vi.fn>;
    closeDiscardChangesConfirmationDialog: ReturnType<typeof vi.fn>;
  } => ({
    discardChangesConfirmationDialog: undefined,
    openDiscardChangesConfirmationDialog: vi.fn(),
    closeDiscardChangesConfirmationDialog: vi.fn(),
  }),
}));

const links: DashboardLink[] = [
  { url: 'https://example.com/first', name: 'First' },
  { url: 'https://example.com/second', name: 'Second' },
];

function rowByName(name: string): HTMLElement {
  const cell = screen.getByRole('rowheader', { name });
  const row = cell.closest('tr');
  if (row === null) {
    throw new Error(`no row for ${name}`);
  }
  return row;
}

describe('DashboardLinksEditor', () => {
  test('keeps a typed tag on the same link when the row moves', async () => {
    render(<DashboardLinksEditor links={links} onChange={vi.fn()} onCancel={vi.fn()} />);

    const editButtons = screen.getAllByRole('button', { name: 'Edit link' });
    const firstEdit = editButtons[0];
    if (firstEdit === undefined) {
      throw new Error('missing edit button');
    }
    userEvent.click(firstEdit);
    userEvent.click(await screen.findByRole('combobox', { name: 'Kind' }));
    userEvent.click(await screen.findByRole('option', { name: 'Dashboards by tag' }));
    userEvent.type(await screen.findByRole('combobox', { name: 'Tags' }), 'foo');

    expect(screen.getByRole('combobox', { name: 'Tags' })).toHaveValue('foo');

    const moveDown = screen.getAllByRole('button', { name: 'Move link down' })[0];
    if (moveDown === undefined) {
      throw new Error('missing move button');
    }
    userEvent.click(moveDown);

    expect(screen.getAllByRole('rowheader').map((cell) => cell.textContent)).toEqual(['Second', 'First']);
    expect(within(rowByName('First')).getByText('foo')).toBeInTheDocument();
    expect(within(rowByName('Second')).getByText('https://example.com/second')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'foo' })).toBeInTheDocument();
  });

  test('disables apply when a tag exceeds the spec limit and says why', () => {
    render(
      <DashboardLinksEditor links={[{ name: 'Menu', tags: ['x'.repeat(51)] }]} onChange={vi.fn()} onCancel={vi.fn()} />,
    );

    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();

    userEvent.click(screen.getByRole('button', { name: 'Edit link' }));
    expect(screen.getByText(/cannot contain more than 50 characters/)).toBeInTheDocument();
  });

  test('blocks applying a URL link with an empty URL', () => {
    render(<DashboardLinksEditor links={[{ name: 'Empty', url: '' }]} onChange={vi.fn()} onCancel={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();
  });

  test('does not crash on a link with neither a URL nor tags', () => {
    render(<DashboardLinksEditor links={[{ name: 'Orphan' }]} onChange={vi.fn()} onCancel={vi.fn()} />);

    expect(screen.getByRole('rowheader', { name: 'Orphan' })).toBeInTheDocument();
  });

  test('applies a tag link without a URL', async () => {
    const onChange = vi.fn();
    render(<DashboardLinksEditor links={[]} onChange={onChange} onCancel={vi.fn()} />);

    userEvent.click(screen.getByRole('button', { name: 'Add Link' }));
    userEvent.click(await screen.findByRole('combobox', { name: 'Kind' }));
    userEvent.click(await screen.findByRole('option', { name: 'Dashboards by tag' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Display Name' }), 'Related');
    await userEvent.type(screen.getByRole('combobox', { name: 'Tags' }), 'Ops, traffic{enter}ops{enter}');
    userEvent.click(screen.getByRole('button', { name: 'Apply' }));

    expect(onChange).toHaveBeenCalledWith([
      { name: 'Related', tags: ['ops', 'traffic'], tooltip: '', targetBlank: true },
    ]);
  });

  test('removes a tag from its chip', () => {
    const onChange = vi.fn();
    render(
      <DashboardLinksEditor
        links={[{ name: 'Menu', tags: ['ops', 'traffic'] }]}
        onChange={onChange}
        onCancel={vi.fn()}
      />,
    );

    userEvent.click(screen.getByRole('button', { name: 'Edit link' }));
    userEvent.click(within(screen.getByRole('button', { name: 'ops' })).getByTestId('CancelIcon'));
    userEvent.click(screen.getByRole('button', { name: 'Apply' }));

    expect(onChange).toHaveBeenCalledWith([{ name: 'Menu', tags: ['traffic'] }]);
  });

  test('disables apply when switching to tags with no tags', async () => {
    render(
      <DashboardLinksEditor
        links={[{ name: 'Menu', url: 'https://example.com' }]}
        onChange={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    userEvent.click(screen.getByRole('button', { name: 'Edit link' }));
    userEvent.click(await screen.findByRole('combobox', { name: 'Kind' }));
    userEvent.click(await screen.findByRole('option', { name: 'Dashboards by tag' }));

    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();
  });
});
