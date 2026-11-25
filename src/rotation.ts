import { Quaternion, Vector3, type Object3D } from "three";

/**
 * Free (trackball-style) rotation: dragging rotates the object around the screen
 * axis perpendicular to the drag, so any orientation is reachable. The camera never
 * moves, which keeps the light fixed relative to the view. Pan and zoom don't exist.
 */
export function attachDragRotation(
  element: HTMLElement,
  target: Object3D,
  onDragStart: () => void,
): void {
  const axis = new Vector3();
  const delta = new Quaternion();
  let last: { x: number; y: number } | null = null;

  element.addEventListener("pointerdown", (event) => {
    element.setPointerCapture(event.pointerId);
    last = { x: event.clientX, y: event.clientY };
    onDragStart();
  });

  element.addEventListener("pointermove", (event) => {
    if (!last) return;
    const dx = event.clientX - last.x;
    const dy = event.clientY - last.y;
    last = { x: event.clientX, y: event.clientY };

    const distance = Math.hypot(dx, dy);
    if (distance === 0) return;

    // Dragging across the full element height turns the object 360°.
    const angle = (distance / element.clientHeight) * Math.PI * 2;
    // Screen y points down; rotating around +X moves the front face down.
    axis.set(dy, dx, 0).normalize();
    delta.setFromAxisAngle(axis, angle);
    target.quaternion.premultiply(delta);
  });

  const end = () => (last = null);
  element.addEventListener("pointerup", end);
  element.addEventListener("pointercancel", end);
}
