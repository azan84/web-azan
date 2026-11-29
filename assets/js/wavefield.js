/* Wavefield — original, dependency-free free-surface study.
 * Three superposed travelling-wave sheets; shared geometry for WebGL and 2D.
 * No scroll dependency: time advances gently at 30 painted frames / second.
 */
(function () {
  'use strict';
  if (document.querySelector('.wavefield-canvas')) return;
  const root = document.documentElement;
  const body = document.body;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  let canvas = document.createElement('canvas');
  const scrim = document.createElement('div');
  scrim.className = 'wavefield-scrim';
  scrim.setAttribute('aria-hidden', 'true');
  function decorate() {
    canvas.className = 'wavefield-canvas';
    canvas.setAttribute('aria-hidden', 'true');
  }
  decorate();
  body.prepend(canvas, scrim);

  let gl, ctx, program, buffer, position, colour;
  let width = 1, height = 1, ratio = 1, dark = false;
  let frame = 0, last = 0, time = 0, scroll = 0, targetScroll = window.scrollY;
  let rows = 68, samples = 96, used = 0;
  // Six floats per vertex: clip-space x/y and straight-alpha RGBA.
  // Maximum: 3 × (68 × 96 + 11 × 40 + 5) segments × 12 = 250848 floats.
  const vertices = new Float32Array(270000);
  const point = { x: 0, y: 0, crest: 0 };

  function fallback() {
    // A canvas with a WebGL context cannot acquire a 2D context.
    const replacement = document.createElement('canvas');
    canvas.replaceWith(replacement);
    canvas = replacement;
    decorate();
    gl = null;
    try { ctx = canvas.getContext('2d'); } catch (_) { ctx = null; }
  }
  try {
    gl = canvas.getContext('webgl', { alpha: true, antialias: true, depth: false,
      stencil: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
    if (!gl) throw new Error('No WebGL');
    function shader(type, source) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        gl.deleteShader(s);
        throw new Error('Shader unavailable');
      }
      return s;
    }
    const vs = shader(gl.VERTEX_SHADER,
      'attribute vec2 a_position; attribute vec4 a_colour; varying lowp vec4 v_colour; void main(){gl_Position=vec4(a_position,0.,1.);v_colour=a_colour;}');
    const fs = shader(gl.FRAGMENT_SHADER,
      'precision lowp float; varying lowp vec4 v_colour; void main(){gl_FragColor=v_colour;}');
    program = gl.createProgram();
    gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Program unavailable');
    gl.useProgram(program);
    position = gl.getAttribLocation(program, 'a_position');
    colour = gl.getAttribLocation(program, 'a_colour');
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(position); gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(colour); gl.vertexAttribPointer(colour, 4, gl.FLOAT, false, 24, 8);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    canvas.addEventListener('webglcontextlost', function (event) {
      event.preventDefault();
      stop(); fallback(); resize(); resume();
    }, { once: true });
  } catch (_) { fallback(); }
  if (!gl && !ctx) { canvas.remove(); scrim.remove(); return; }
  body.classList.add('wavefield-active');

  // A pinhole projection gives tightly spaced distant contours and broad
  // foreground swells. Frequencies are illustrative, not a fluid solver.
  function project(x, z, layer) {
    const phase = time + layer * 9 + scroll * 0.0007 * (layer + 1);
    // One or two broad folds across the viewport, rather than short ripples.
    // The oblique secondary swell bends the parallel rows into tight ridges.
    const swell = Math.sin(x * 0.18 + z * 0.25 - phase * 0.11);
    const cross = Math.sin(x * -0.09 + z * 0.19 - phase * 0.14 + layer);
    const elevation = swell * 0.96 + cross * 0.28;
    const depth = 3.8 / (z + 3.8);
    const across = x * depth * 0.095;
    point.x = width * (0.5 + across + (layer - 1) * 0.05);
    point.y = height * (0.24 + layer * 0.18 + depth * 0.66
      - across * (layer === 1 ? -0.32 : 0.40))
      - elevation * depth * Math.min(height, 900) * (0.34 - layer * 0.025);
    point.crest = elevation;
  }
  function vertex(x, y, warm, alpha) {
    vertices[used++] = x / width * 2 - 1;
    vertices[used++] = 1 - y / height * 2;
    vertices[used++] = warm ? 0.95 : dark ? 0.38 : 0.12;
    vertices[used++] = warm ? 0.61 : dark ? 0.70 : 0.30;
    vertices[used++] = warm ? 0.22 : dark ? 0.82 : 0.43;
    vertices[used++] = alpha;
  }
  function segment(x, y, xx, yy, warm, alpha) {
    if (gl) { vertex(x, y, warm, alpha); vertex(xx, yy, warm, alpha); }
    else {
      ctx.strokeStyle = warm ? 'rgba(224,151,48,' + alpha + ')'
        : (dark ? 'rgba(97,179,209,' : 'rgba(31,77,110,') + alpha + ')';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(xx, yy); ctx.stroke();
    }
  }
  function draw() {
    used = 0;
    if (gl) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    else { ctx.clearRect(0, 0, width, height); ctx.lineWidth = 0.85; }
    for (let layer = 2; layer >= 0; layer--) {
      for (let row = 0; row < rows; row++) {
        const z = 0.5 + row / (rows - 1) * 19;
        const alpha = (dark ? 0.48 : 0.36) * (1 - row / rows * 0.58) * (1 - layer * 0.12);
        project(-26, z, layer);
        let x = point.x, y = point.y;
        for (let col = 1; col <= samples; col++) {
          project(-26 + col / samples * 52, z, layer);
          segment(x, y, point.x, point.y, row % 23 === 5 && point.crest > 0.98,
            alpha * (0.68 + 0.32 * Math.max(0, point.crest) / 1.24));
          x = point.x; y = point.y;
        }
      }
      // Sparse orthogonal survey lines, intentionally much quieter.
      for (let col = -15; col <= 15; col += 3) {
        project(col, 0.5, layer);
        let x = point.x, y = point.y;
        for (let row = 1; row <= 40; row++) {
          project(col, 0.5 + row / 40 * 19, layer);
          segment(x, y, point.x, point.y, false, dark ? 0.035 : 0.025);
          x = point.x; y = point.y;
        }
      }
      // Tracers follow closed, slow orbits; no random flicker or wrap jumps.
      for (let i = 0; i < 5; i++) {
        project(Math.sin(i * 8 + time * 0.015) * 12,
          3 + i * 2.7 + Math.cos(time * 0.025 + i) * 0.4, layer);
        segment(point.x - 1, point.y, point.x + 1, point.y, i === 1, dark ? 0.5 : 0.35);
      }
    }
    if (gl) {
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices.subarray(0, used));
      gl.drawArrays(gl.LINES, 0, used / 6);
    }
  }
  function resize() {
    width = window.innerWidth; height = window.innerHeight;
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    rows = gl ? (width < 700 ? 38 : 68) : (width < 700 ? 24 : 42);
    samples = gl ? (width < 700 ? 64 : 96) : 48;
    if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
    else ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!document.hidden) draw();
  }
  function theme() {
    dark = root.dataset.theme === 'dark' || (!root.hasAttribute('data-theme') && scheme.matches);
    if (!document.hidden) draw();
  }
  function stop() { cancelAnimationFrame(frame); frame = 0; last = 0; }
  function tick(now) {
    frame = 0;
    if (document.hidden || reduced.matches) return;
    if (!last) last = now;
    const elapsed = now - last;
    if (elapsed >= 1000 / 30) {
      time += Math.min(elapsed, 100) / 1000;
      scroll += (targetScroll - scroll) * 0.045;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function resume() {
    if (!frame && !document.hidden && !reduced.matches) frame = requestAnimationFrame(tick);
  }
  new MutationObserver(theme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  scheme.addEventListener('change', theme);
  reduced.addEventListener('change', function () { stop(); if (!document.hidden) draw(); resume(); });
  document.addEventListener('visibilitychange', function () { stop(); resume(); });
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', resume);
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('scroll', function () { targetScroll = window.scrollY; }, { passive: true });
  theme(); resize(); resume();
})();
