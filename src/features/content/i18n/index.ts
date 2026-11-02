import { defineNamespace } from '@/i18n';
import { en } from './en';
import { fr } from './fr';

/** The content feature's messages: `const t = useT(messages)` (long texts: ../data, `useContent()`). */
export const messages = defineNamespace('content', fr, en);
