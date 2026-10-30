import postcssGlobalData from '@csstools/postcss-global-data';
import postcssCustomMedia from 'postcss-custom-media';

// Breakpoints live in one file and are used as @media (--sm) { … } everywhere.
export default {
  plugins: [postcssGlobalData({ files: ['src/design-system/media.css'] }), postcssCustomMedia()],
};
