import type { InputState } from "./types";

export class InputManager {
  state: InputState = {
    left: false,
    right: false,
    up: false,
    down: false,
    downPressed: false,
    jump: false,
    jumpPressed: false,
    dash: false,
    dashPressed: false,
    shoot: false,
    shootPressed: false,
    meleePressed: false,
    grenadePressed: false,
    mouseX: 0,
    mouseY: 0,
  };

  keys: Record<string, boolean> = {};
  private prevJump = false;
  private prevDash = false;
  private prevShoot = false;
  private prevDown = false;
  private prevMelee = false;
  private prevGrenade = false;
  private canvas: HTMLCanvasElement;
  private onKeyDown: (e: KeyboardEvent) => void;
  private onKeyUp: (e: KeyboardEvent) => void;
  private onMouseMove: (e: MouseEvent) => void;
  private onMouseDown: (e: MouseEvent) => void;
  private onMouseUp: (e: MouseEvent) => void;
  private onContext: (e: Event) => void;
  private onBlur: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.onKeyDown = (e) => {
      this.keys[e.code] = true;
      if (
        [
          "Space",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
        ].includes(e.code)
      ) {
        e.preventDefault();
      }
    };
    this.onKeyUp = (e) => {
      this.keys[e.code] = false;
    };
    this.onMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.state.mouseX = (e.clientX - rect.left) * scaleX;
      this.state.mouseY = (e.clientY - rect.top) * scaleY;
    };
    this.onMouseDown = (e) => {
      if (e.button === 0) this.state.shoot = true;
    };
    this.onMouseUp = (e) => {
      if (e.button === 0) this.state.shoot = false;
    };
    this.onContext = (e) => e.preventDefault();
    this.onBlur = () => {
      this.keys = {};
      this.state.shoot = false;
    };
  }

  attach() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.canvas.addEventListener("mousemove", this.onMouseMove);
    this.canvas.addEventListener("mousedown", this.onMouseDown);
    window.addEventListener("mouseup", this.onMouseUp);
    this.canvas.addEventListener("contextmenu", this.onContext);
    window.addEventListener("blur", this.onBlur);
  }

  detach() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.canvas.removeEventListener("mousemove", this.onMouseMove);
    this.canvas.removeEventListener("mousedown", this.onMouseDown);
    window.removeEventListener("mouseup", this.onMouseUp);
    this.canvas.removeEventListener("contextmenu", this.onContext);
    window.removeEventListener("blur", this.onBlur);
  }

  update() {
    const k = this.keys;
    const s = this.state;
    s.left = !!(k["KeyA"] || k["ArrowLeft"]);
    s.right = !!(k["KeyD"] || k["ArrowRight"]);
    s.up = !!(k["KeyW"] || k["ArrowUp"]);
    s.down = !!(k["KeyS"] || k["ArrowDown"]);
    s.downPressed = s.down && !this.prevDown;
    this.prevDown = s.down;

    const jumpHeld = !!(k["Space"] || k["KeyW"] || k["ArrowUp"]);
    s.jump = jumpHeld;
    s.jumpPressed = jumpHeld && !this.prevJump;
    this.prevJump = jumpHeld;

    const dashHeld = !!(k["ShiftLeft"] || k["ShiftRight"] || k["KeyJ"]);
    s.dash = dashHeld;
    s.dashPressed = dashHeld && !this.prevDash;
    this.prevDash = dashHeld;

    s.shootPressed = s.shoot && !this.prevShoot;
    this.prevShoot = s.shoot;

    const meleeHeld = !!(k["KeyE"] || k["KeyF"]);
    s.meleePressed = meleeHeld && !this.prevMelee;
    this.prevMelee = meleeHeld;

    const grenadeHeld = !!k["KeyQ"];
    s.grenadePressed = grenadeHeld && !this.prevGrenade;
    this.prevGrenade = grenadeHeld;
  }

  // clear per-frame edges (called after consuming)
  endFrame() {
    this.state.jumpPressed = false;
    this.state.dashPressed = false;
    this.state.shootPressed = false;
    this.state.downPressed = false;
    this.state.meleePressed = false;
    this.state.grenadePressed = false;
  }
}
