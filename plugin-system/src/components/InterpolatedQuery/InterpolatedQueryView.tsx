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

import { Box, IconButton, Stack, Tooltip, useTheme } from '@mui/material';
import CheckIcon from 'mdi-material-ui/Check';
import CloseIcon from 'mdi-material-ui/Close';
import ContentCopyIcon from 'mdi-material-ui/ContentCopy';
import type { ReactElement, ReactNode } from 'react';
import { useEffect, useState } from 'react';

import { INTERPOLATED_QUERY_HIDE_LABEL } from './InterpolatedQueryButton';

export const INTERPOLATED_QUERY_COPY_LABEL = 'Copy interpolated query';
const COPIED_FEEDBACK_MS = 1500;

export interface InterpolatedQueryViewProps {
  /**
   * The query with its variables replaced by their current values. Copied to the clipboard by the copy button.
   */
  query: string;
  onClose: () => void;
  /**
   * Optional custom rendering of the query (e.g. syntax highlighting). Defaults to the raw query in monospace.
   */
  children?: ReactNode;
}

/**
 * Displays the interpolated query (variables replaced by their current values) with copy and close buttons.
 */
export function InterpolatedQueryView({ query, onClose, children }: InterpolatedQueryViewProps): ReactElement {
  const theme = useTheme();
  const [isCopied, setCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) return;
    const timeout = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    return (): void => clearTimeout(timeout);
  }, [isCopied]);

  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(query);
      setCopied(true);
    } catch {
      // Clipboard unavailable (insecure context, permission denied): the query stays selectable
    }
  };

  return (
    <Box data-testid="interpolated-query" sx={{ position: 'relative', border: `1px solid ${theme.palette.divider}` }}>
      <Stack direction="row" sx={{ position: 'absolute', top: '5px', right: '5px' }}>
        <Tooltip title={isCopied ? 'Copied' : INTERPOLATED_QUERY_COPY_LABEL}>
          <IconButton aria-label={INTERPOLATED_QUERY_COPY_LABEL} onClick={handleCopy} size="small">
            {isCopied ? <CheckIcon sx={{ fontSize: '18px' }} /> : <ContentCopyIcon sx={{ fontSize: '18px' }} />}
          </IconButton>
        </Tooltip>
        <Tooltip title={INTERPOLATED_QUERY_HIDE_LABEL}>
          <IconButton aria-label={INTERPOLATED_QUERY_HIDE_LABEL} onClick={onClose} size="small">
            <CloseIcon sx={{ fontSize: '18px' }} />
          </IconButton>
        </Tooltip>
      </Stack>
      <Box
        sx={{
          padding: 1.5,
          paddingRight: '80px', // offset for the copy and close buttons
          backgroundColor: theme.palette.background.default,
        }}
      >
        <Box
          sx={{
            display: 'inline-block',
            padding: 1,
            borderRadius: 2,
            backgroundColor: theme.palette.background.code,
            fontFamily: '"DejaVu Sans Mono", monospace',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-all',
          }}
        >
          {children ?? query}
        </Box>
      </Box>
    </Box>
  );
}
