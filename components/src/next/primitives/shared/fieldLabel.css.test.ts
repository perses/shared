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

import { readFileSync } from 'fs';
import { resolve } from 'path';

const source = readFileSync(resolve(__dirname, './fieldLabel.css'), 'utf-8');
const declarations = source.replace(/\/\*[\s\S]*?\*\//g, '');

describe('fieldLabel.css', () => {
  it('declares its rules inside the components layer', () => {
    expect(source).toContain("@import '@perses-dev/design-tokens/css/layers';");
    expect(source).toContain('@layer perses.components {');
  });

  it('cuts the label gap with the notch instead of painting a background behind the label', () => {
    expect(declarations).not.toMatch(/background/);
    expect(declarations).toMatch(/border-color: transparent/);
    expect(declarations).toMatch(
      /\.ps-FieldNotch\) \{[^}]*border: var\(--ps-field-border-width\) solid var\(--ps-field-border-color\)/,
    );
    expect(declarations).toMatch(/\.ps-FieldNotch__legend\) \{[^}]*visibility: hidden/);
  });

  it('uses only tokens and logical properties, so it follows the writing direction', () => {
    expect(declarations).not.toMatch(/\d+px|#[0-9a-f]{3,8}\b/i);
    expect(declarations).not.toMatch(/(^|[\s;{])(left|right|top|bottom|padding-top|margin-left|margin-right):/m);
  });

  it('hides the wrapper border behind the notch when colours are forced', () => {
    expect(source.slice(source.indexOf('@media (forced-colors: active)'))).toMatch(/border-color: Canvas/);
  });

  it('makes room for the hanging half of the label at small sizes', () => {
    expect(declarations).toMatch(
      /:is\(\[data-size='xs'\], \[data-size='sm'\]\)\) \.ps-Select__wrapper \{[^}]*padding-block-start: calc\(var\(--ps-field-label-height\) \/ 2\)/,
    );
  });
});
