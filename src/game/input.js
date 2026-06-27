export function createInput(canvas) {
  const keys = new Set();
  const pointer = {
    x: 0,
    y: 0,
    active: false
  };

  const keyMap = new Map([
    ["ArrowUp", "up"],
    ["KeyW", "up"],
    ["ArrowDown", "down"],
    ["KeyS", "down"],
    ["ArrowLeft", "left"],
    ["KeyA", "left"],
    ["ArrowRight", "right"],
    ["KeyD", "right"]
  ]);

  function rememberPointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.active = true;
  }

  window.addEventListener("keydown", (event) => {
    const mapped = keyMap.get(event.code);

    if (mapped) {
      keys.add(mapped);
      event.preventDefault();
    }
  });

  window.addEventListener("keyup", (event) => {
    const mapped = keyMap.get(event.code);

    if (mapped) {
      keys.delete(mapped);
      event.preventDefault();
    }
  });

  canvas.addEventListener("pointermove", rememberPointer);
  canvas.addEventListener("pointerdown", rememberPointer);
  canvas.addEventListener("pointerleave", () => {
    pointer.active = false;
  });

  return {
    pointer,
    movement() {
      const x = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0);
      const y = (keys.has("down") ? 1 : 0) - (keys.has("up") ? 1 : 0);
      const length = Math.hypot(x, y) || 1;

      return {
        x: x / length,
        y: y / length
      };
    }
  };
}
