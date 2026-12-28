"use client";

import { useEffect, useRef } from "react";
import { renderDottedLogoWebGPU } from "@/lib/webgpu-logo";
import { dotColorCss } from "@/lib/generative-dots";

/**
 * The personal logo as a generative halftone signature.
 * Uses the exact public/logo.svg silhouette as a mask and draws it only with
 * separate tiny square microdots in the Heaven Blue spectrum (Ice/Heaven/Sky/
 * Azure/Deep). No solid fill, outline, shadow or grey logo. Static (no
 * continuous motion), theme-aware, decorative.
 */
export function DottedLogo({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let cancelled = false;
    const W = 248;
    const H = 110;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const mode = () => (document.documentElement.classList.contains("dark") ? "dark" : "light");

    const image = new Image();
    image.decoding = "async";
    image.onload = async () => {
      if (cancelled) return;
      const theme = mode();
      const webgpuOk = await renderDottedLogoWebGPU(canvas, image, theme).catch(() => false);
      if (webgpuOk) {
        canvas.dataset.drawn = "true";
        canvas.dataset.renderer = "webgpu";
        return;
      }
      const S = 320;
      const maskCanvas = document.createElement("canvas");
      maskCanvas.width = S;
      maskCanvas.height = S;
      const mctx = maskCanvas.getContext("2d");
      if (!mctx) return;
      mctx.drawImage(image, 0, 0, S, S);
      const data = mctx.getImageData(0, 0, S, S).data;

      function draw() {
        if (!ctx) return;
        const theme = mode();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        const cropX0 = 0.02;
        const cropY0 = 0.03;
        const cropW = 0.96;
        const cropH = 0.43;
        const targetW = 214;
        const targetH = targetW * ((cropH * S) / (cropW * S));
        const startX = (W - targetW) / 2;
        const startY = (H - targetH) / 2;
        const grid = 3.9;
        const baseAlpha = theme === "dark" ? 0.5 : 0.62;
        for (let py = 0; py <= targetH; py += grid) {
          for (let px = 0; px <= targetW; px += grid) {
            const sx = Math.floor((cropX0 + (px / targetW) * cropW) * S);
            const sy = Math.floor((cropY0 + (py / targetH) * cropH) * S);
            const alpha = data[(sy * S + sx) * 4 + 3];
            if (alpha < 40) continue;
            const t = px / targetW;
            const heat = theme === "dark"
              ? 0.55 + t * 0.35 + (alpha / 255) * 0.08
              : 0.2 + t * 0.4 + (alpha / 255) * 0.08;
            const size = (0.95 + (alpha / 255) * 0.8) * (theme === "dark" ? 0.95 : 1);
            ctx.fillStyle = dotColorCss(heat, theme, baseAlpha * (0.55 + 0.45 * (alpha / 255)));
            ctx.fillRect(Math.round(startX + px), Math.round(startY + py), Math.ceil(size), Math.ceil(size));
          }
        }
      }

      draw();
      const observer = new MutationObserver(draw);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      canvas.dataset.drawn = "true";
      (canvas as HTMLCanvasElement & { __cleanup?: () => void }).__cleanup = () => observer.disconnect();
    };
    image.src = "/logo-mask.png";

    return () => {
      cancelled = true;
      const c = canvas as HTMLCanvasElement & { __cleanup?: () => void };
      c.__cleanup?.();
      c.__cleanup = undefined;
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" data-dotted-logo className={`dotted-logo block ${className}`} />;
}
