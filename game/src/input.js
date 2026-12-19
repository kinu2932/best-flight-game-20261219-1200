// Keyboard + mouse input. Held keys are polled each frame; taps fire callbacks.
export function createInput(canvas, onTap) {
  const held = new Set();
  const mouse = { x: 640, y: 360, down: false, seen: false };

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
    if (!e.repeat) onTap(code);
    held.add(code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());

  function toCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) / rect.width * canvas.width;
    mouse.y = (e.clientY - rect.top) / rect.height * canvas.height;
    mouse.seen = true;
  }
  canvas.addEventListener('mousemove', toCanvas);
  canvas.addEventListener('mousedown', (e) => { toCanvas(e); mouse.down = true; onTap('MouseDown'); });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  const any = (...codes) => codes.some((c) => held.has(c));

  // Translate held keys + mouse steer into one flight input sample.
  function sampleFlightInput() {
    let bankInput = 0, pitchInput = 0, throttleDelta = 0;
    if (any('ArrowLeft', 'KeyA')) bankInput -= 1;
    if (any('ArrowRight', 'KeyD')) bankInput += 1;
    if (any('ArrowUp')) pitchInput += 1;
    if (any('ArrowDown')) pitchInput -= 1;
    if (any('KeyW', 'ShiftLeft', 'ShiftRight')) throttleDelta += 1;
    if (any('KeyS', 'ControlLeft', 'ControlRight')) throttleDelta -= 1;
    if (mouse.down && mouse.seen) {
      bankInput += Math.max(-1, Math.min(1, (mouse.x - 640) / 340));
      pitchInput += Math.max(-1, Math.min(1, (350 - mouse.y) / 260));
    }
    return {
      bankInput: Math.max(-1, Math.min(1, bankInput)),
      pitchInput: Math.max(-1, Math.min(1, pitchInput)),
      throttleDelta,
      boost: any('KeyB'),
      brake: any('KeyX'),
    };
  }

  return { held, mouse, sampleFlightInput };
}
