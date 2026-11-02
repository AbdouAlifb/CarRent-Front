import type { ContentModule } from '../types';
import { ABOUT } from './about';
import { FAQ } from './faq';
import { PRIVACY } from './legal';

/** The English texts the legacy site had. `terms` is missing: the legacy terms page was French only. */
export const CONTENT_EN: Partial<ContentModule> = { privacy: PRIVACY, about: ABOUT, faq: FAQ };
