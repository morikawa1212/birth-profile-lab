// SPDX-License-Identifier: AGPL-3.0-or-later
// 「ひと目で見る」の主役。星の配置から色・形・顔・動きが決まるキャラクターを、canvas に描く。
import type { ElementId, Look, PartId } from "./model";

export const COLORS: Readonly<Record<ElementId, string>> = { fire: "#ff5a4a", earth: "#25c281", air: "#ffcf2e", water: "#3b86ff" };
const INK = "#1b1f3b";
const PLAIN = "#c3c9e6";
const SIZE = 360;
const CX = 180;
const CY = 208;
const R = 92;

/** からだの輪郭。ライフパスの数だけ、ふくらみがある */
export function bump(n: number, angle: number): number {
  // angle は真上が0
  if (n <= 0) return 0;
  if (n === 1) return 0.34 * Math.pow(Math.max(0, Math.cos(angle)), 12);
  if (n === 2) return 0.3 * (Math.pow(Math.max(0, Math.cos(angle - 0.55)), 22) + Math.pow(Math.max(0, Math.cos(angle + 0.55)), 22));
  // 数が多いほど浅く、もこもこした丸いふくらみにする
  const amp = n <= 5 ? 0.17 : n <= 9 ? 0.13 : n <= 11 ? 0.11 : n <= 22 ? 0.075 : 0.06;
  return amp * (Math.sqrt(Math.abs(Math.cos((n * angle) / 2))) - 0.6);
}

interface Spark { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number; spin: number }

export class Creature {
  private ctx: CanvasRenderingContext2D | null;
  private frame = 0;
  private last = 0;
  private t = 0;
  private scale = 0;
  private scaleV = 0;
  private squash = 0;
  private squashV = 0;
  private jump = 0;
  private jumpV = 0;
  private lookX = 0;
  private lookY = 0;
  private aimX = 0;
  private aimY = 0;
  private blink = 2;
  private sparks: Spark[] = [];
  private part: PartId = "body";
  private running = false;

  constructor(private canvas: HTMLCanvasElement, private look: Look) {
    this.ctx = canvas.getContext("2d");
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    this.ctx?.scale(dpr, dpr);
  }

  start(): void {
    if (this.running || !this.ctx) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.04, (now - this.last) / 1000);
      this.last = now;
      this.step(dt);
      this.draw();
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }
  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }
  /** 動きを止めているときの1枚 */
  still(): void {
    this.stop();
    this.scale = 1;
    this.squash = this.jump = this.lookX = this.lookY = 0;
    this.sparks = [];
    this.blink = 2;
    this.draw();
  }
  aim(x: number, y: number): void {
    this.aimX = Math.max(-1, Math.min(1, x));
    this.aimY = Math.max(-1, Math.min(1, y));
  }
  select(part: PartId, react = true): void {
    this.part = part;
    if (!this.running) { this.draw(); return; }
    if (react) this.poke(part);
  }
  poke(part: PartId): void {
    this.squashV -= 4.2;
    this.jumpV += 260;
    const palette = Object.values(COLORS);
    const [x, y] = part === "heart" ? [CX, CY + 52] : part === "star" ? [CX, CY - 138] : [CX, CY];
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 110 + Math.random() * 170;
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: 0.9, color: palette[i % palette.length]!, size: 4 + Math.random() * 6, spin: Math.random() * 6 });
    }
    if (this.sparks.length > 90) this.sparks.splice(0, this.sparks.length - 90);
  }
  /** 画面上の位置(0〜1)から、どこを触ったかを返す */
  static hit(u: number, v: number): PartId {
    const x = u * SIZE, y = v * SIZE;
    if (y < CY - R - 18) return "star";
    if (Math.hypot(x - CX, y - (CY + 52)) < 30) return "heart";
    if (Math.hypot(x - CX, y - (CY - 8)) < 48) return "face";
    return "body";
  }

  private step(dt: number): void {
    this.t += dt;
    const spring = (x: number, v: number, to: number, k: number, c: number): [number, number] => {
      const nv = v + (-(x - to) * k - v * c) * dt;
      return [x + nv * dt, nv];
    };
    [this.scale, this.scaleV] = spring(this.scale, this.scaleV, 1, 130, 11);
    [this.squash, this.squashV] = spring(this.squash, this.squashV, 0, 190, 8);
    this.jumpV -= 1150 * dt;
    this.jump += this.jumpV * dt;
    if (this.jump < 0) {
      this.jump = 0;
      if (this.jumpV < -90) this.squashV -= Math.min(3.6, -this.jumpV / 110);
      this.jumpV = 0;
      // 活動宮が多い人は、ときどき自分から跳ねる
      if (this.look.motion === "hop" && Math.random() < dt * 1.1) this.jumpV = 250;
    }
    const ease = Math.min(1, dt * 7);
    this.lookX += (this.aimX - this.lookX) * ease;
    this.lookY += (this.aimY - this.lookY) * ease;
    this.blink -= dt;
    if (this.blink < -0.14) this.blink = 1.8 + Math.random() * 3.2;
    for (const s of this.sparks) {
      s.vy += 420 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; s.spin += dt * 6;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
  }

  private outline(c: CanvasRenderingContext2D): void {
    const t = this.t;
    c.beginPath();
    const count = 420;
    for (let i = 0; i <= count; i++) {
      const a = (i / count) * Math.PI * 2;
      const jelly = 0.016 * Math.sin(3 * a + t * 1.9) + 0.012 * Math.sin(5 * a - t * 1.4);
      const r = R * (1 + bump(this.look.shape, a) + jelly);
      const x = Math.sin(a) * r, y = -Math.cos(a) * r;
      if (i) c.lineTo(x, y); else c.moveTo(x, y);
    }
    c.closePath();
  }

  private draw(): void {
    const c = this.ctx;
    if (!c) return;
    const { look, t } = this;
    c.clearRect(0, 0, SIZE, SIZE);
    const breathe = look.motion === "breathe" ? 0.03 * Math.sin(t * 1.7) : 0.012 * Math.sin(t * 2.2);
    const sway = look.motion === "sway" ? 0.11 * Math.sin(t * 1.5) : 0.02 * Math.sin(t * 1.1);
    const sx = this.scale * (1 - this.squash * 0.55 + breathe);
    const sy = this.scale * (1 + this.squash * 0.55 - breathe);
    const foot = CY + R;

    // 影
    c.fillStyle = "rgba(27,31,59,.16)";
    c.beginPath();
    c.ellipse(CX, foot + 14, Math.max(0, (74 - this.jump * 0.28) * sx), 10, 0, 0, Math.PI * 2);
    c.fill();

    c.save();
    c.translate(CX, foot - this.jump);
    c.rotate(sway);
    c.scale(sx, sy);
    c.translate(0, -R);

    // あし
    const base = look.main ? COLORS[look.main] : PLAIN;
    c.fillStyle = base;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(s * 34, R + 3, 24, 14, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "rgba(27,31,59,.2)";
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(s * 34, R + 3, 24, 14, 0, 0, Math.PI * 2);
      c.fill();
    }

    // からだ: 10の星の色が、ゼリーの中をただよう
    c.save();
    this.outline(c);
    c.clip();
    c.fillStyle = base;
    c.fillRect(-160, -160, 320, 320);
    look.drops.forEach((e, i) => {
      const a = (i / look.drops.length) * Math.PI * 2 + t * 0.16;
      const d = R * (0.62 + 0.16 * Math.sin(t * 0.6 + i * 1.9));
      const x = Math.cos(a) * d, y = Math.sin(a) * d;
      const g = c.createRadialGradient(x, y, 4, x, y, 58);
      g.addColorStop(0, COLORS[e]);
      g.addColorStop(0.45, COLORS[e]);
      g.addColorStop(1, `${COLORS[e]}00`);
      c.fillStyle = g;
      c.fillRect(x - 60, y - 60, 120, 120);
    });
    // つや
    const shade = c.createRadialGradient(-26, -40, 20, 0, 0, R * 1.25);
    shade.addColorStop(0, "rgba(255,255,255,.34)");
    shade.addColorStop(0.5, "rgba(255,255,255,0)");
    shade.addColorStop(1, "rgba(27,31,59,.26)");
    c.fillStyle = shade;
    c.fillRect(-160, -160, 320, 320);
    c.restore();
    c.fillStyle = "rgba(255,255,255,.75)";
    c.beginPath();
    c.ellipse(-46, -54, 17, 9, -0.75, 0, Math.PI * 2);
    c.fill();

    this.face(c);
    if (look.heart) this.heart(c, look.heart);
    c.restore();
    if (look.star) this.star(c);

    for (const s of this.sparks) {
      c.save();
      c.globalAlpha = Math.min(1, s.life * 2);
      c.translate(s.x, s.y);
      c.rotate(s.spin);
      c.fillStyle = s.color;
      c.fillRect(-s.size / 2, -s.size / 2, s.size, s.size);
      c.restore();
    }
  }

  private face(c: CanvasRenderingContext2D): void {
    const kind = this.look.face;
    const x = this.lookX * 9, y = -12 + this.lookY * 6;
    const big = this.part === "face" ? 1.18 : 1;
    const open = this.blink < 0 ? 0.1 : 1;
    // 白い土台。からだの色にかかわらず目と口が見えるようにする
    c.fillStyle = "rgba(255,255,255,.93)";
    c.beginPath();
    c.ellipse(x * 0.6, y + 4, 56, 43, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(255,110,150,.5)";
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * 37, y + 15, 9, 6, 0, 0, Math.PI * 2); c.fill(); }

    c.lineCap = "round";
    c.strokeStyle = INK;
    c.lineWidth = 4.5;
    for (const s of [-1, 1]) {
      const ex = x + s * 22;
      if (kind === "earth") {
        // おだやか: 細めた目
        c.beginPath(); c.arc(ex, y + 4, 8 * big, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
        continue;
      }
      const rx = (kind === "air" ? 8.5 : 7) * big, ry = (kind === "air" ? 10.5 : 9.5) * big * open;
      c.fillStyle = INK;
      c.beginPath(); c.ellipse(ex, y, rx, ry, 0, 0, Math.PI * 2); c.fill();
      if (open === 1) {
        c.fillStyle = "#fff";
        c.beginPath(); c.arc(ex + 2.5, y - 4, kind === "water" ? 3.6 : 2.8, 0, Math.PI * 2); c.fill();
        if (kind === "water" || kind === "air") { c.beginPath(); c.arc(ex - 2.5, y + 3.5, 1.8, 0, Math.PI * 2); c.fill(); }
      }
      if (kind === "water") { c.lineWidth = 3; c.beginPath(); c.moveTo(ex - 8, y - 16 - s * -2); c.quadraticCurveTo(ex, y - 19, ex + 8, y - 16 + s * -2); c.stroke(); c.lineWidth = 4.5; }
    }
    if (kind === "fire") {
      c.fillStyle = INK;
      c.beginPath(); c.moveTo(x - 15, y + 15); c.quadraticCurveTo(x, y + 18, x + 15, y + 15); c.quadraticCurveTo(x + 12, y + 33, x, y + 33); c.quadraticCurveTo(x - 12, y + 33, x - 15, y + 15); c.fill();
      c.fillStyle = "#ff8aa5";
      c.beginPath(); c.ellipse(x, y + 29, 7, 4, 0, 0, Math.PI * 2); c.fill();
    } else if (kind === "air") {
      c.fillStyle = INK;
      c.beginPath(); c.moveTo(x - 9, y + 16); c.quadraticCurveTo(x, y + 18, x + 9, y + 16); c.quadraticCurveTo(x + 8, y + 28, x, y + 28); c.quadraticCurveTo(x - 8, y + 28, x - 9, y + 16); c.fill();
    } else {
      const w = kind === "water" ? 8 : 12;
      c.beginPath(); c.moveTo(x - w, y + 17); c.quadraticCurveTo(x, y + 27, x + w, y + 17); c.stroke();
    }
  }

  private heart(c: CanvasRenderingContext2D, e: ElementId): void {
    const on = this.part === "heart";
    const s = (on ? 1.35 : 1) * (1 + 0.09 * Math.pow(Math.max(0, Math.sin(this.t * 3.4)), 3));
    c.save();
    c.translate(0, 56);
    c.scale(s, s);
    c.beginPath();
    c.moveTo(0, 13);
    c.bezierCurveTo(-24, -3, -14, -20, 0, -8);
    c.bezierCurveTo(14, -20, 24, -3, 0, 13);
    c.fillStyle = COLORS[e];
    c.strokeStyle = "#fff";
    c.lineWidth = 5;
    c.lineJoin = "round";
    c.stroke();
    c.fill();
    c.restore();
  }

  private star(c: CanvasRenderingContext2D): void {
    const on = this.part === "star";
    const s = this.scale * (on ? 1.4 : 1);
    const y = CY - R - 48 - this.jump * 1.12 + 5 * Math.sin(this.t * 2);
    c.save();
    c.translate(CX + this.lookX * 5, y);
    if (on) {
      const g = c.createRadialGradient(0, 0, 4, 0, 0, 54);
      g.addColorStop(0, "rgba(255,255,255,.95)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(-54, -54, 108, 108);
    }
    c.rotate(0.16 * Math.sin(this.t * 1.6));
    c.scale(s, s);
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r = i % 2 ? 9.5 : 19;
      const px = Math.sin(a) * r, py = -Math.cos(a) * r;
      if (i) c.lineTo(px, py); else c.moveTo(px, py);
    }
    c.closePath();
    c.lineJoin = "round";
    c.strokeStyle = "#fff";
    c.lineWidth = 9;
    c.stroke();
    c.strokeStyle = c.fillStyle = "#ffb800";
    c.lineWidth = 4;
    c.stroke();
    c.fill();
    c.restore();
  }
}
