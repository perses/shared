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

/**
 * jsdom cannot compute pseudo-class styles (e.g. :hover), so this returns the
 * text of the CSS rules Emotion injected for the element whose selector is the
 * element's class followed by `selectorSuffix` (e.g. ':hover #original-cell').
 */
export function getEmotionRuleText(element: HTMLElement, selectorSuffix = ''): string {
  const className = Array.from(element.classList).find((name) => name.startsWith('css-'));
  if (!className) return '';
  const selector = `.${className}${selectorSuffix}`;
  return Array.from(document.styleSheets)
    .flatMap((sheet) => Array.from(sheet.cssRules))
    .filter((rule) => rule.cssText.includes(selector))
    .map((rule) => rule.cssText)
    .join('\n');
}
