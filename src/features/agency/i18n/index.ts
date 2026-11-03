import { defineNamespace } from '@/i18n';
import { en } from './en';
import { fr } from './fr';

/** The agency feature's messages: `const t = useT(messages)`. */
export const messages = defineNamespace('agency', fr, en);
