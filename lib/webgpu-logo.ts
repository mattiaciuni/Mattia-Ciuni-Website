export async function renderDottedLogoWebGPU(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  theme: "light" | "dark",
): Promise<boolean> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const gpu = (navigator as any).gpu;
  if (!gpu) return false;
  try {
    const adapter = await gpu.requestAdapter();
    if (!adapter) return false;
    const device = await adapter.requestDevice();
    const context = canvas.getContext("webgpu") as any; // eslint-disable-line @typescript-eslint/no-explicit-any
    if (!context) return false;
    const format = gpu.getPreferredCanvasFormat();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 248;
    const H = 110;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    context.configure({ device, format, alphaMode: "premultiplied" });

    // Mask
    const S = 320;
    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = S;
    maskCanvas.height = S;
    const mctx = maskCanvas.getContext("2d");
    if (!mctx) return false;
    mctx.drawImage(image, 0, 0, S, S);
    const data = mctx.getImageData(0, 0, S, S).data;

    const cropX0 = 0.02, cropY0 = 0.03, cropW = 0.96, cropH = 0.43;
    const targetW = 214;
    const targetH = targetW * ((cropH * S) / (cropW * S));
    const startX = (W - targetW) / 2;
    const startY = (H - targetH) / 2;
    const grid = 3.9;
    const baseAlpha = theme === "dark" ? 0.5 : 0.62;

    type Dot = { x: number; y: number; size: number; r: number; g: number; b: number; a: number };
    const dots: Dot[] = [];
    for (let py = 0; py <= targetH; py += grid) {
      for (let px = 0; px <= targetW; px += grid) {
        const sx = Math.floor((cropX0 + (px / targetW) * cropW) * S);
        const sy = Math.floor((cropY0 + (py / targetH) * cropH) * S);
        const alpha = data[(sy * S + sx) * 4 + 3];
        if (alpha < 40) continue;
        const t = px / targetW;
        const heat = 0.02 + t * 0.2 + (alpha / 255) * 0.05;
        const size = (0.95 + (alpha / 255) * 0.8) * (theme === "dark" ? 0.95 : 1);
        // color from heat (simplified: use azure-ish)
        const r = Math.round(8 + (143 - 8) * heat);
        const g = Math.round(119 + (205 - 119) * heat);
        const b = Math.round(216 + (244 - 216) * heat);
        const a = baseAlpha * (0.55 + 0.45 * (alpha / 255));
        dots.push({ x: startX + px, y: startY + py, size, r, g, b, a });
      }
    }

    // Build vertex data: each dot = 6 vertices (2 triangles) for a quad.
    const expanded = new Float32Array(dots.length * 6 * 6); // x,y,r,g,b,a
    let o = 0;
    for (const d of dots) {
      const h = d.size / 2;
      const corners = [
        [d.x - h, d.y - h],
        [d.x + h, d.y - h],
        [d.x + h, d.y + h],
        [d.x - h, d.y - h],
        [d.x + h, d.y + h],
        [d.x - h, d.y + h],
      ];
      for (const [cx, cy] of corners) {
        expanded[o++] = cx;
        expanded[o++] = cy;
        expanded[o++] = d.r / 255;
        expanded[o++] = d.g / 255;
        expanded[o++] = d.b / 255;
        expanded[o++] = d.a;
      }
    }

    const vertexBuffer = device.createBuffer({
      size: expanded.byteLength,
      usage: 0x0020 | 0x0008, // VERTEX | COPY_DST
    });
    device.queue.writeBuffer(vertexBuffer, 0, expanded);

    const shader = device.createShaderModule({
      code: `
        struct VSOut { @builtin(position) pos: vec4f, @location(0) color: vec4f };
        @vertex fn vs(@location(0) pos: vec2f, @location(1) color: vec4f) -> VSOut {
          var out: VSOut;
          out.pos = vec4f(pos.x / ${W / 2} - 1.0, 1.0 - pos.y / ${H / 2}, 0.0, 1.0);
          out.color = color;
          return out;
        }
        @fragment fn fs(in: VSOut) -> @location(0) vec4f { return in.color; }
      `,
    });

    const pipeline = device.createRenderPipeline({
      layout: "auto",
      vertex: {
        module: shader,
        entryPoint: "vs",
        buffers: [{
          arrayStride: 6 * 4,
          attributes: [
            { shaderLocation: 0, offset: 0, format: "float32x2" },
            { shaderLocation: 1, offset: 2 * 4, format: "float32x4" },
          ],
        }],
      },
      fragment: { module: shader, entryPoint: "fs", targets: [{ format }] },
      primitive: { topology: "triangle-list" },
    });

    const view = context.getCurrentTexture().createView();
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [{
        view,
        clearValue: { r: 0, g: 0, b: 0, a: 0 },
        loadOp: "clear",
        storeOp: "store",
      }],
    });
    pass.setPipeline(pipeline);
    pass.setVertexBuffer(0, vertexBuffer);
    pass.draw(expanded.length / 6, 1, 0, 0);
    pass.end();
    device.queue.submit([encoder.finish()]);
    device.destroy?.();
    return true;
  } catch {
    return false;
  }
}