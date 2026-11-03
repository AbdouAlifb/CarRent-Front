import type { ContentModule } from '../types';
import { ABOUT } from './about';
import { FAQ } from './faq';
import { PRIVACY, TERMS } from './legal';

/** Every content text in French (the reference: complete). */
export const CONTENT_FR: ContentModule = { terms: TERMS, privacy: PRIVACY, about: ABOUT, faq: FAQ };
