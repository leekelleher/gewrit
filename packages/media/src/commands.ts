import { togglePanel } from '@gewrit/core';
import type { GwCommandApi } from '@gewrit/core';
import { MEDIA_PANEL } from './token.ts';

export const mediaLibrary: GwCommandApi = { execute: ({ host }) => togglePanel(host, MEDIA_PANEL) };
