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

import { linkSchema } from '@perses-dev/spec';
import type { Link } from '@perses-dev/spec';
import type { z } from 'zod';

// Editor draft. A saved link is the spec union, which needs either a URL or tags.
// Same rule as components isTagLink: a non-empty tags array is a tag link.
export type DashboardLink = z.input<typeof linkSchema>;

export type DashboardLinkKind = 'url' | 'tags';

export function isTagLink(link: DashboardLink): boolean {
  return (link.tags?.length ?? 0) > 0;
}

export function isDashboardLinkValid(link: DashboardLink): boolean {
  return linkSchema.safeParse(link).success;
}

// linkSchema keeps an empty URL as a placeholder, and reads a tag draft with no tags as that placeholder.
// The editor kind decides which of those drafts can be saved.
export function isDashboardLinkReady(link: DashboardLink, kind: DashboardLinkKind): boolean {
  if (!isDashboardLinkValid(link)) {
    return false;
  }
  if (kind === 'tags') {
    const tags = (link.tags ?? []).filter((tag) => tag.trim() !== '');
    return (link.name?.trim() ?? '') !== '' && tags.length > 0;
  }
  return (link.url?.trim() ?? '') !== '';
}

export function normalizeDashboardLink(link: DashboardLink): Link {
  return linkSchema.parse(link);
}
