import { defineNamespace } from '@/i18n';
import { en } from './en';
import { fr } from './fr';

/** The landing pages' messages: `const t = useT(messages)`. */
export const messages = defineNamespace('landing', fr, en);
