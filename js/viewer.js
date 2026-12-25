// The turnable 3D model on a product page. Draws only when something moves.
import { builders } from './models.js';
import { makeStage } from './stage.js';

const START = { 'tassie-devil': -0.42, 'whirlpool-disc': -0.28, 'contour-panel': -0.4 }, PITCH = { 'flexi-wyrm': 0.75, 'hex-organiser': 0.5, 'pleat-planter': 0.42 };
const FLAT = ['whirlpool-disc', 'contour-panel'];

export function view(canvas, id, color) {
  const stage = makeStage(canvas), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let yaw = START[id] || 0.3, spin = still ? 0 : 1, held = null, frame = 0, alive = true, last = 0;
  const draw = now => {
    frame = 0; if (!alive || !canvas.clientWidth) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (spin && held === null) yaw += dt * 0.35 * spin;
    // Wall pieces have a plain back, so they sway instead of turning right round.
    stage.holder.rotation.y = FLAT.includes(id) && spin ? Math.sin(yaw) * 0.6 : yaw;
    stage.draw(canvas.clientWidth, canvas.clientHeight, { ratio: Math.min(devicePixelRatio, 2), fit: 1.16, pitch: PITCH[id] });
    if (spin && held === null) ask();
  };
  const ask = () => { frame ||= requestAnimationFrame(draw); };
  const take = () => { if (FLAT.includes(id) && spin) yaw = Math.sin(yaw) * 0.6; spin = 0; };
  canvas.onpointerdown = e => { take(); held = e.clientX; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { if (held === null) return; yaw += (e.clientX - held) * 0.01; held = e.clientX; ask(); };
  canvas.onpointerup = canvas.onpointercancel = () => { held = null; };
  canvas.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); take(); yaw += d * 0.2; ask(); } };
  const size = new ResizeObserver(ask); size.observe(canvas);
  stage.show(builders[id](color)); draw(performance.now()); ask();
  return {
    color(hex) { stage.show(builders[id](hex)); ask(); },
    stop() { alive = false; size.disconnect(); cancelAnimationFrame(frame); stage.gl.dispose(); stage.gl.forceContextLoss(); }
  };
}
