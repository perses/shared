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

import type * as PluginSystemModule from '@perses-dev/plugin-system';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { useEditMode, usePanelGroupTabActions } from '../../context';
import { GridTitle } from './GridTitle';

vi.mock('@perses-dev/plugin-system', async (importOriginal) => ({
  ...(await importOriginal<typeof PluginSystemModule>()),
  useReplaceVariablesInString: vi.fn((s: string) => s),
}));

vi.mock('../../context', () => ({
  usePanelGroupActions: vi.fn(() => ({
    openAddPanel: vi.fn(),
    openEditPanelGroup: vi.fn(),
    moveUp: undefined,
    moveDown: undefined,
  })),
  useDeletePanelGroupDialog: vi.fn(() => ({ openDeletePanelGroupDialog: vi.fn() })),
  useEditMode: vi.fn(() => ({ isEditMode: false })),
  usePanelGroupTabActions: vi.fn(() => ({ targetTabs: [], moveToTab: vi.fn() })),
}));

describe('GridTitle collapsed panel count', () => {
  it('shows panel count next to title when collapsed', () => {
    render(
      <GridTitle
        panelGroupId={0}
        title="Dashboard Info"
        panelCount={3}
        collapse={{ isOpen: false, onToggleOpen: vi.fn() }}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Dashboard Info' })).toBeInTheDocument();
    expect(screen.getByText('(3 panels)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'expand group Dashboard Info' })).toBeInTheDocument();
  });

  it('uses singular panel when count is 1', () => {
    render(
      <GridTitle
        panelGroupId={0}
        title="Overview"
        panelCount={1}
        collapse={{ isOpen: false, onToggleOpen: vi.fn() }}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByText('(1 panel)')).toBeInTheDocument();
  });

  it('hides count when expanded', () => {
    render(
      <GridTitle
        panelGroupId={0}
        title="Dashboard Info"
        panelCount={3}
        collapse={{ isOpen: true, onToggleOpen: vi.fn() }}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Dashboard Info' })).toBeInTheDocument();
    expect(screen.queryByText(/panels/)).not.toBeInTheDocument();
  });

  it('shows whether the current selection hides a conditional group', () => {
    const { rerender } = render(
      <GridTitle
        panelGroupId={0}
        title="Workers"
        collapse={{ isOpen: true, onToggleOpen: vi.fn() }}
        visibilityNotice={{ hidden: true, description: 'Shown when phase is not PRD' }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Group hidden for the current selection' })).toBeInTheDocument();

    rerender(
      <GridTitle
        panelGroupId={0}
        title="Workers"
        collapse={{ isOpen: true, onToggleOpen: vi.fn() }}
        visibilityNotice={{ hidden: false, description: 'Shown when phase is not PRD' }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Group shown for the current selection' })).toBeInTheDocument();
  });

  it('shows the visibility mark without an empty heading when the group has no title', () => {
    render(
      <GridTitle
        panelGroupId={0}
        title=""
        visibilityNotice={{ hidden: true, description: 'Shown when phase is not PRD' }}
      />,
    );
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Group hidden for the current selection' })).toBeInTheDocument();
  });

  it('hides count when collapse is not used', () => {
    render(<GridTitle panelGroupId={0} title="Always open" panelCount={3} />);
    expect(screen.getByRole('heading', { name: 'Always open' })).toBeInTheDocument();
    expect(screen.queryByText(/panels/)).not.toBeInTheDocument();
  });
});

describe('GridTitle move to another tab', () => {
  beforeEach(() => {
    vi.mocked(useEditMode).mockReturnValue({ isEditMode: true, setEditMode: vi.fn() });
  });

  afterEach(() => {
    vi.mocked(useEditMode).mockReturnValue({ isEditMode: false, setEditMode: vi.fn() });
  });

  it('moves the group to the tab picked in the menu', () => {
    const moveToTab = vi.fn();
    const onToggleOpen = vi.fn();
    vi.mocked(usePanelGroupTabActions).mockReturnValue({
      targetTabs: [
        { id: 1, label: 'Overview' },
        { id: 2, label: 'Logs' },
      ],
      moveToTab,
    });
    render(<GridTitle panelGroupId={7} title="Workers" collapse={{ isOpen: true, onToggleOpen }} />);
    userEvent.click(screen.getByRole('button', { name: 'move group Workers to another tab' }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Overview', 'Logs']);
    userEvent.click(screen.getByRole('menuitem', { name: 'Logs' }));
    expect(moveToTab).toHaveBeenCalledWith(2);
    expect(onToggleOpen).not.toHaveBeenCalled();
  });

  it('has no move action when there is no other tab', () => {
    vi.mocked(usePanelGroupTabActions).mockReturnValue({ targetTabs: [], moveToTab: vi.fn() });
    render(<GridTitle panelGroupId={7} title="Workers" collapse={{ isOpen: true, onToggleOpen: vi.fn() }} />);
    expect(screen.queryByRole('button', { name: 'move group Workers to another tab' })).not.toBeInTheDocument();
  });
});
