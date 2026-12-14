import * as THREE from "three";

/** Deterministic pseudo-random numbers (same scene for everyone, no flicker between renders). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat: [number, number] = [1, 1]) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(...repeat);
  tex.anisotropy = 4;
  return tex;
}

/** Grass with soft colour variation. */
export function grassTexture() {
  const r = rng(7);
  return canvasTexture(256, 256, (g) => {
    g.fillStyle = "#5f9a46";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const v = Math.floor(r() * 40);
      g.fillStyle = `rgba(${60 + v},${120 + v},${40 + v / 2},0.35)`;
      g.fillRect(r() * 256, r() * 256, 2, 3);
    }
  }, [10, 10]);
}

/** Light stone paving. */
export function pavingTexture() {
  return canvasTexture(128, 128, (g) => {
    g.fillStyle = "#d8d2c4";
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "rgba(120,110,95,0.35)";
    g.lineWidth = 2;
    for (let i = 0; i <= 128; i += 32) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke();
    }
  }, [1, 1]);
}

/** Wooden floor boards. */
export function woodTexture(tone: "light" | "dark" = "light") {
  const r = rng(tone === "light" ? 11 : 12);
  const base = tone === "light" ? [196, 154, 108] : [120, 84, 56];
  return canvasTexture(256, 256, (g) => {
    for (let y = 0; y < 256; y += 32) {
      const v = Math.floor(r() * 24) - 12;
      g.fillStyle = `rgb(${base[0] + v},${base[1] + v},${base[2] + v})`;
      g.fillRect(0, y, 256, 32);
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = `rgba(80,50,25,${0.08 + r() * 0.1})`;
        g.beginPath();
        const yy = y + r() * 32;
        g.moveTo(0, yy);
        g.bezierCurveTo(80, yy + r() * 4 - 2, 170, yy + r() * 4 - 2, 256, yy);
        g.stroke();
      }
      g.fillStyle = "rgba(40,25,10,0.35)";
      g.fillRect(0, y, 256, 1.5);
      const off = Math.floor(r() * 200);
      g.fillRect(off, y, 1.5, 32);
    }
  }, [3, 3]);
}

/** Simplified periodic-table poster: coloured cells in the familiar layout (no text). */
export function periodicTexture() {
  const groups = ["#ff8a80", "#ffd180", "#ffff8d", "#ccff90", "#a7ffeb", "#80d8ff", "#b388ff", "#f8bbd0"];
  const layout = [
    "1................2",
    "34..........567890",
    "34..........567890",
    "345555555555567890",
    "345555555555567890",
    "34#555555555567890",
    "34#555555555567890",
  ];
  return canvasTexture(360, 230, (g) => {
    g.fillStyle = "#fbfbf7";
    g.fillRect(0, 0, 360, 230);
    g.fillStyle = "#24305e";
    g.fillRect(0, 0, 360, 22);
    layout.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (ch === ".") return;
        g.fillStyle = groups[(ch === "#" ? 7 : Number(ch)) % groups.length];
        g.fillRect(10 + x * 19, 30 + y * 25, 17, 23);
      }),
    );
  }, [1, 1]);
}

/** Glowing floor grid for the AI centre. */
export function gridTexture() {
  return canvasTexture(128, 128, (g) => {
    g.fillStyle = "#0b1030";
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "rgba(80,200,255,0.55)";
    g.lineWidth = 2;
    g.strokeRect(0, 0, 128, 128);
  }, [12, 9]);
}

/** Whiteboard with a few marker strokes (decorative). */
export function boardTexture() {
  return canvasTexture(512, 256, (g) => {
    g.fillStyle = "#f7f8fa";
    g.fillRect(0, 0, 512, 256);
    g.strokeStyle = "#2b4acb";
    g.lineWidth = 4;
    g.beginPath(); g.arc(120, 128, 22, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.ellipse(120, 128, 80, 34, 0.3, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.ellipse(120, 128, 80, 34, -0.6, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = "#c0392b";
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(240, 70 + i * 30); g.lineTo(240 + 120 + (i % 3) * 50, 70 + i * 30); g.stroke(); }
  }, [1, 1]);
}
