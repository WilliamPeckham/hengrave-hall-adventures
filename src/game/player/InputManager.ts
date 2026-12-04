import type { InputState } from '../types';

const SCROLL_PREVENT_CODES = new Set<string>([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

// Equivalent look-pixel velocity when rotating camera with Q / E keys
const KEYBOARD_LOOK_PX_PER_SEC = 480;

/**
 * Unified keyboard, mouse-drag/wheel, and mobile touch input manager.
 */
export class InputManager {
  private readonly interactionElement: HTMLElement;
  private readonly heldKeys = new Set<string>();

  private touchMoveX = 0;
  private touchMoveZ = 0;
  private touchRunning = false;

  private jumpQueued = false;
  private lookDeltaX = 0;
  private lookDeltaY = 0;
  private zoomDelta = 0;

  private isMouseDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private lastConsumeTimeMs: number;

  private readonly toggleCameraCallbacks: Array<() => void> = [];
  private readonly toggleMinimapCallbacks: Array<() => void> = [];
  private readonly toggleMuteCallbacks: Array<() => void> = [];

  private disposed = false;

  constructor(interactionElement: HTMLElement) {
    this.interactionElement = interactionElement;
    this.lastConsumeTimeMs = performance.now();

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.interactionElement.addEventListener('mousedown', this.handleMouseDown);
    this.interactionElement.addEventListener('contextmenu', this.handleContextMenu);
    this.interactionElement.addEventListener('wheel', this.handleWheel, { passive: false });
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
  }

  public getState(): InputState {
    let kbX = 0;
    let kbZ = 0;

    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) {
      kbX -= 1;
    }
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) {
      kbX += 1;
    }
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) {
      kbZ += 1;
    }
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) {
      kbZ -= 1;
    }

    let moveX = kbX + this.touchMoveX;
    let moveZ = kbZ + this.touchMoveZ;
    const mag = Math.hypot(moveX, moveZ);
    if (mag > 1) {
      moveX /= mag;
      moveZ /= mag;
    }

    const kbRunning =
      this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight');

    // Continuous Q/E camera yaw rotation converted to frame lookDeltaX
    let kbLookX = 0;
    const rotateLeft = this.heldKeys.has('KeyQ');
    const rotateRight = this.heldKeys.has('KeyE');
    if (rotateLeft !== rotateRight) {
      const now = performance.now();
      const elapsedSec = Math.min(0.05, Math.max(0, (now - this.lastConsumeTimeMs) / 1000));
      const dt = elapsedSec > 0 ? elapsedSec : 1 / 60;
      kbLookX = (rotateRight ? 1 : -1) * KEYBOARD_LOOK_PX_PER_SEC * dt;
    }

    return {
      moveX,
      moveZ,
      running: kbRunning || this.touchRunning,
      jumpPressed: this.jumpQueued,
      lookDeltaX: this.lookDeltaX + kbLookX,
      lookDeltaY: this.lookDeltaY,
      zoomDelta: this.zoomDelta,
    };
  }

  public consumeFrameDeltas(): void {
    this.jumpQueued = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.zoomDelta = 0;
    this.lastConsumeTimeMs = performance.now();
  }

  public setTouchMove(x: number, z: number): void {
    const mag = Math.hypot(x, z);
    if (mag > 1) {
      this.touchMoveX = x / mag;
      this.touchMoveZ = z / mag;
    } else {
      this.touchMoveX = x;
      this.touchMoveZ = z;
    }
  }

  public setTouchRunning(running: boolean): void {
    this.touchRunning = running;
  }

  public triggerJump(): void {
    this.jumpQueued = true;
  }

  public addTouchLookDelta(dx: number, dy: number): void {
    this.lookDeltaX += dx;
    this.lookDeltaY += dy;
  }

  public onToggleCamera(cb: () => void): void {
    this.toggleCameraCallbacks.push(cb);
  }

  public onToggleMinimap(cb: () => void): void {
    this.toggleMinimapCallbacks.push(cb);
  }

  public onToggleMute(cb: () => void): void {
    this.toggleMuteCallbacks.push(cb);
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);

    this.interactionElement.removeEventListener('mousedown', this.handleMouseDown);
    this.interactionElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.interactionElement.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);

    this.heldKeys.clear();
    this.toggleCameraCallbacks.length = 0;
    this.toggleMinimapCallbacks.length = 0;
    this.toggleMuteCallbacks.length = 0;
  }

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) {
      return;
    }

    if (SCROLL_PREVENT_CODES.has(e.code)) {
      e.preventDefault();
    }

    this.heldKeys.add(e.code);

    if (e.repeat) {
      return;
    }

    switch (e.code) {
      case 'Space':
        this.jumpQueued = true;
        break;
      case 'KeyV':
        for (const cb of this.toggleCameraCallbacks) {
          cb();
        }
        break;
      case 'KeyM':
        for (const cb of this.toggleMinimapCallbacks) {
          cb();
        }
        break;
      case 'KeyN':
        for (const cb of this.toggleMuteCallbacks) {
          cb();
        }
        break;
      default:
        break;
    }
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private readonly handleBlur = (): void => {
    this.heldKeys.clear();
    this.isMouseDragging = false;
  };

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.heldKeys.clear();
      this.isMouseDragging = false;
    }
  };

  private readonly handleMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0 && e.button !== 2) {
      return;
    }
    this.isMouseDragging = true;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  };

  private readonly handleMouseMove = (e: MouseEvent): void => {
    if (!this.isMouseDragging) {
      return;
    }
    const dx = e.clientX - this.lastMouseX;
    const dy = e.clientY - this.lastMouseY;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;

    this.lookDeltaX += dx;
    this.lookDeltaY += dy;
  };

  private readonly handleMouseUp = (): void => {
    this.isMouseDragging = false;
  };

  private readonly handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private readonly handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    // Normalize discrete mouse wheels & smooth trackpad gestures
    const clamped = Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 120);
    this.zoomDelta += clamped / 100;
  };
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}
