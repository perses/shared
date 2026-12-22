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

import type { Meta, StoryFn } from '@storybook/react';

import { Divider } from './Divider';

const meta: Meta = {
  title: 'Next/Primitives/Divider',
};

export default meta;

export const Horizontal: StoryFn = () => (
  <div style={{ width: '20rem' }}>
    <span>Content above the divider</span>
    <Divider />
    <span>Content below the divider</span>
  </div>
);

export const Vertical: StoryFn = () => (
  <div style={{ display: 'flex', height: '5rem', alignItems: 'center' }}>
    <span>Content on the left</span>
    <Divider orientation="vertical" />
    <span>Content on the right</span>
  </div>
);
