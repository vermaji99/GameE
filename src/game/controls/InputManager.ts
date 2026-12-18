export interface InputCallbacks {
  onLaunch: () => void;
  onPauseToggle: () => void;
  onAbilitySlot: (slot: 1 | 2 | 3 | 4) => void;
}

export class InputManager {
  keys = new Set<string>();
  pointerNormalizedX: number | null = null;
  touchActive = false;
  virtualMoveDir = 0; // -1 left, 0 none, +1 right
  /** Last device that actually drove the paddle. Pointer only steers when it moved
   *  most recently, so releasing a key / virtual button never yanks the paddle back
   *  to a stale pointer position. */
  private lastSource: 'pointer' | 'keys' = 'keys';
  private callbacks: InputCallbacks;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;

  constructor(callbacks: InputCallbacks) {
    this.callbacks = callbacks;
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
  }

  attach(): void {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
  }

  detach(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    this.keys.add(code);

    if (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'KeyA' || code === 'KeyD') {
      this.lastSource = 'keys';
    }

    if (code === 'Space') {
      e.preventDefault();
      this.callbacks.onLaunch();
    } else if (code === 'Escape' || code === 'KeyP') {
      this.callbacks.onPauseToggle();
    } else if (code === 'Digit1' || code === 'KeyQ') {
      this.callbacks.onAbilitySlot(1);
    } else if (code === 'Digit2' || code === 'KeyE') {
      this.callbacks.onAbilitySlot(2);
    } else if (code === 'Digit3' || code === 'KeyR') {
      this.callbacks.onAbilitySlot(3);
    } else if (code === 'Digit4' || code === 'KeyF') {
      this.callbacks.onAbilitySlot(4);
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  setPointerFromClientX(clientX: number, rectLeft: number, rectWidth: number): void {
    if (rectWidth <= 0) return;
    const norm = ((clientX - rectLeft) / rectWidth) * 2 - 1;
    this.setPointerNormalizedX(norm);
  }

  setPointerNormalizedX(norm: number): void {
    this.pointerNormalizedX = Math.max(-1, Math.min(1, norm));
    this.lastSource = 'pointer';
  }

  setVirtualMoveDir(dir: -1 | 0 | 1): void {
    this.virtualMoveDir = dir;
    if (dir !== 0) this.lastSource = 'keys';
  }

  /** Paddle pointer target, or null when the keyboard/dpad last drove the paddle. */
  getPointerTarget(): number | null {
    return this.lastSource === 'pointer' ? this.pointerNormalizedX : null;
  }

  clearPointer(): void {
    this.pointerNormalizedX = null;
  }

  getKeyboardDirection(): number {
    let dir = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) dir -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) dir += 1;
    if (dir === 0 && this.virtualMoveDir !== 0) dir = this.virtualMoveDir;
    return dir;
  }
}
