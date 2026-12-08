import { defineNamespace } from '@/i18n';
import { en } from './en';
import { fr } from './fr';

/** The agency pay page's messages: `const t = useT(messages)`. */
export const messages = defineNamespace('agencyPay', fr, en);
