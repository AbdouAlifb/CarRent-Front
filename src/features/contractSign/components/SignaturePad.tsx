import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import styles from './SignaturePad.module.css';

export interface SignaturePadHandle {
  /** Ink points drawn so far (the server refuses a pad with fewer than 10). */
  points(): number;
  clear(): void;
  /** The drawing as a PNG on a white background, or null when the browser cannot export it. */
  toBlob(): Promise<Blob | null>;
}

interface Props {
  label: string;
  onChange: (points: number) => void;
}

/**
 * A finger / mouse / pen signature box (pointer events, `touch-action: none` so the page does not scroll while
 * signing). The canvas is drawn at the device pixel ratio so the stroke stays sharp, then exported as PNG.
 */
export const SignaturePad = forwardRef<SignaturePadHandle, Props>(function SignaturePad({ label, onChange }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const count = useRef(0);

  const ctx = () => canvas.current?.getContext('2d') ?? null;

  const resize = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const ratio = Math.max(1, window.devicePixelRatio || 1);
    const { width, height } = c.getBoundingClientRect();
    c.width = Math.round(width * ratio);
    c.height = Math.round(height * ratio);
    const g = c.getContext('2d');
    if (!g) return;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, width, height);
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = '#111827';
    count.current = 0;
    onChange(0);
  }, [onChange]);

  useEffect(() => {
    resize();
    // Rotating the phone resizes the box: the drawing is restarted rather than stretched.
    window.addEventListener('orientationchange', resize);
    return () => window.removeEventListener('orientationchange', resize);
  }, [resize]);

  useImperativeHandle(ref, () => ({
    points: () => count.current,
    clear: resize,
    toBlob: () => new Promise((resolve) => (canvas.current ? canvas.current.toBlob((b) => resolve(b), 'image/png') : resolve(null))),
  }));

  const at = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  return (
    <canvas
      ref={canvas}
      className={styles.pad}
      role="img"
      aria-label={label}
      data-testid="signature-pad"
      onPointerDown={(e) => {
        const g = ctx();
        if (!g) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drawing.current = true;
        const p = at(e);
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x + 0.1, p.y + 0.1);
        g.stroke();
        count.current += 1;
      }}
      onPointerMove={(e) => {
        if (!drawing.current) return;
        const g = ctx();
        if (!g) return;
        const p = at(e);
        g.lineTo(p.x, p.y);
        g.stroke();
        count.current += 1;
      }}
      onPointerUp={() => {
        drawing.current = false;
        onChange(count.current);
      }}
      onPointerCancel={() => {
        drawing.current = false;
        onChange(count.current);
      }}
    />
  );
});
