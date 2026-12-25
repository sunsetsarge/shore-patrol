// The only module allowed to touch the DOM for input. Emits generic events
// into game.input.queue for other systems to consume each frame. No
// weapon/enemy id knowledge here — just raw input semantics (mouse pos,
// mouse down/up, key press, wheel).

export function createInputState() {
  return {
    mouseX: 640,
    mouseY: 360,
    mouseDown: false,
    queue: [], // events: {type: 'fire'|'fireStart'|'fireEnd'|'selectWeapon'|'cycleWeapon', ...}
  };
}

export function attachInput(canvas, inputState, onFirstGesture) {
  let gestureFired = false;
  const fireGestureOnce = () => {
    if (!gestureFired) {
      gestureFired = true;
      if (typeof onFirstGesture === 'function') onFirstGesture();
    }
  };

  function toCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener('mousemove', (e) => {
    const { x, y } = toCanvasCoords(e.clientX, e.clientY);
    inputState.mouseX = x;
    inputState.mouseY = y;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    fireGestureOnce();
    inputState.mouseDown = true;
    inputState.queue.push({ type: 'fireStart' });
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button !== 0) return;
    inputState.mouseDown = false;
    inputState.queue.push({ type: 'fireEnd' });
  });

  // If focus is lost while the button is held (alt-tab, OS popup), the page never
  // sees the mouseup, so the auto weapon would keep firing on return. Release it.
  const releaseFire = () => {
    if (!inputState.mouseDown) return;
    inputState.mouseDown = false;
    inputState.queue.push({ type: 'fireEnd' });
  };
  window.addEventListener('blur', releaseFire);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseFire(); });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    inputState.queue.push({ type: 'cycleWeapon', dir: e.deltaY > 0 ? 1 : -1 });
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    fireGestureOnce();
    if (['1', '2', '3', '4'].includes(e.key)) {
      inputState.queue.push({ type: 'selectWeapon', key: e.key });
    } else if (e.key === 'q' || e.key === 'Q') {
      inputState.queue.push({ type: 'cycleWeapon', dir: -1 });
    } else if (e.key === 'e' || e.key === 'E') {
      inputState.queue.push({ type: 'cycleWeapon', dir: 1 });
    } else if (e.key === 'Enter' || e.key === ' ') {
      inputState.queue.push({ type: 'confirm' });
    } else if (e.key === 'Escape') {
      // Escape both pauses live play AND is the "No" answer on end-screen
      // retry prompts (victory/gameover) — harmless no-op wherever unused.
      // Ignore OS auto-repeat so a held key toggles pause once, not per repeat.
      if (!e.repeat) inputState.queue.push({ type: 'pause' });
      inputState.queue.push({ type: 'confirmNo' });
    } else if (e.key === 'p' || e.key === 'P') {
      if (!e.repeat) inputState.queue.push({ type: 'pause' });
    } else if (e.key === 'm' || e.key === 'M') {
      inputState.queue.push({ type: 'menu' });
    } else if (e.key === 'y' || e.key === 'Y') {
      inputState.queue.push({ type: 'confirmYes' });
    } else if (e.key === 'n' || e.key === 'N') {
      inputState.queue.push({ type: 'confirmNo' });
    }
  });

  canvas.addEventListener('click', (e) => {
    const { x, y } = toCanvasCoords(e.clientX, e.clientY);
    inputState.queue.push({ type: 'click', x, y });
  });
}

export function drainQueue(inputState) {
  const events = inputState.queue;
  inputState.queue = [];
  return events;
}
