import useMetaPixel from './analytics/useMetaPixel';

export default function MetaPixelBoot() {
  useMetaPixel();   // loads Pixel once + tracks SPA route changes
  return null;      // renders nothing
}
