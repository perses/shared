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

import '@perses-dev/design-tokens/css';
import type { Decorator, Preview } from '@storybook/react';
import { useEffect } from 'react';
import type { ReactElement, ReactNode } from 'react';

import { ComponentsProvider } from '../src/next/contexts/ComponentsProvider';
import { ThemeModeProvider } from '../src/next/contexts/ThemeModeProvider';
import type { ThemeMode } from '../src/next/contexts/ThemeModeProvider';
import { defaultComponents, defaultIcons } from '../src/next/primitives/defaults';

import '../src/next/css/index.css';
import './stories.css';

function PersesPreviewWrapper({ mode, children }: { mode: ThemeMode; children: ReactNode }): ReactElement {
  useEffect(() => {
    document.documentElement.setAttribute('data-perses-mode', mode);
  }, [mode]);

  return (
    <ThemeModeProvider mode={mode}>
      <ComponentsProvider components={defaultComponents} icons={defaultIcons}>
        {children}
      </ComponentsProvider>
    </ThemeModeProvider>
  );
}

const withPersesProviders: Decorator = (Story, context) => {
  const mode: ThemeMode = context.globals.theme === 'dark' ? 'dark' : 'light';
  return (
    <PersesPreviewWrapper mode={mode}>
      <Story />
    </PersesPreviewWrapper>
  );
};

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Perses theme mode',
      toolbar: {
        title: 'Theme',
        icon: 'circlehollow',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: 'light',
  },
  decorators: [withPersesProviders],
  parameters: {
    viewport: {
      options: {
        xs: { name: 'xs (414px)', styles: { width: '414px', height: '100%' } },
        sm: { name: 'sm (640px)', styles: { width: '640px', height: '100%' } },
        md: { name: 'md (1024px)', styles: { width: '1024px', height: '100%' } },
        lg: { name: 'lg (1280px)', styles: { width: '1280px', height: '100%' } },
        xl: { name: 'xl (1536px)', styles: { width: '1536px', height: '100%' } },
      },
    },
  },
};

export default preview;
