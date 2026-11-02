import { defineNamespace, type PlainKeyOf, type Translate } from '@/i18n';
import { en } from './en';
import { fr } from './fr';

/** The account feature's messages: `const t = useT(messages)`. */
export const messages = defineNamespace('account', fr, en);

/** A `t` of this namespace, for the pure helpers that word a text (`tripActions`, `favouritesLabel`). */
export type AccountT = Translate<typeof fr>;
/** A message key of this namespace whose message takes no parameter (tables of labels). */
export type AccountKey = PlainKeyOf<typeof messages>;
