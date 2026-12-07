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

import { Combobox } from '@base-ui/react/combobox';
import { Select as BaseSelect } from '@base-ui/react/select';
import type { ReactElement, ReactNode } from 'react';

import { CheckIcon, Icon, MinusIcon } from '../Icon';
import { SELECT_ALL_VALUE, selectAllState } from './selectAll';
import type { SelectAllConfig } from './selectAll';
import type { SelectValue } from './SelectItem';

const checkIcon = <CheckIcon />;
const minusIcon = <MinusIcon />;
const ARIA_CHECKED = { all: true, some: 'mixed', none: false } as const;

interface SelectAllItemProps {
  engine: 'basic' | 'search';
  config: SelectAllConfig;
  selected: readonly SelectValue[];
  /** Shown options, excluding the row itself. */
  filtered: readonly SelectValue[];
  /** Total option count; the default label says "matching" when `filtered` is smaller. */
  total: number;
  /** Set only by the virtualized list. */
  index?: number;
}

/** A real option that toggles every shown option. Never part of the selection; hidden when nothing matches. */
export function SelectAllItem({
  engine,
  config,
  selected,
  filtered,
  total,
  index,
}: SelectAllItemProps): ReactElement | null {
  if (filtered.length === 0) return null;
  const state = selectAllState(selected, filtered);
  const label: ReactNode = config.label ?? (filtered.length < total ? 'Select all matching' : 'Select all');
  const indicator = (
    <Icon className="ps-SelectItem__indicator" data-state={state}>
      {state === 'some' ? minusIcon : checkIcon}
    </Icon>
  );
  const shared = {
    value: SELECT_ALL_VALUE,
    className: 'ps-SelectItem ps-SelectItem--select-all',
    'aria-checked': ARIA_CHECKED[state],
    'data-select-all': '',
    'data-state': state,
  } as const;
  if (engine === 'search') {
    return (
      <Combobox.Item {...shared} index={index}>
        <span className="ps-SelectItem__text">{label}</span>
        {indicator}
      </Combobox.Item>
    );
  }
  return (
    <BaseSelect.Item {...shared} label={typeof label === 'string' ? label : 'Select all'}>
      <BaseSelect.ItemText className="ps-SelectItem__text">{label}</BaseSelect.ItemText>
      {indicator}
    </BaseSelect.Item>
  );
}
