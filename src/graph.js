/*
 * The note map: every note is a dot and every [[link]] is a line.
 * A small force layout on a canvas: dots push apart, links pull together, the center holds it all.
 */
(function (root) {
  'use strict';

  /** Pure part, easy to test: which notes link to which. */
  function linksBetween(notes) {
    const names = Object.keys(notes);
    const byShortName = new Map(names.map((n) => [n.toLowerCase(), n]));
    const edges = [];
    for (const from of names) {
      for (const match of notes[from].matchAll(/\[\[([^\]|#]+)/g)) {
        const to = byShortName.get(match[1].trim().toLowerCase());
        if (to && to !== from) edges.push([from, to]);
      }
    }
    return edges;
  }

  /** Draw the map into a canvas. onOpen(name) runs when a dot is tapped. */
  function drawMap(canvas, notes, onOpen) {
    const ctx = canvas.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let dragged = null;
    let moved = false;
    let hovered = null;
    let ticks = 0;

    function resize() {
      const box = canvas.getBoundingClientRect();
      const ratio = root.devicePixelRatio || 1;
      width = box.width;
      height = box.height;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    resize();

    const links = linksBetween(notes);
    const degree = {};
    for (const name of links.flat()) degree[name] = (degree[name] || 0) + 1;

    const nodes = Object.keys(notes).map((name, i) => ({
      name,
      degree: degree[name] || 0,
      x: width / 2 + Math.cos(i * 2.4) * (20 + i * 3),
      y: height / 2 + Math.sin(i * 2.4) * (20 + i * 2),
      vx: 0,
      vy: 0,
    }));
    const byName = new Map(nodes.map((n) => [n.name, n]));
    const edges = links.map(([a, b]) => [byName.get(a), byName.get(b)]);

    function step() {
      const push = nodes.length < 30 ? 55 : 14; // small brains get more room for labels
      for (const a of nodes) {
        a.vx += (width / 2 - a.x) * 0.002;
        a.vy += (height / 2 - a.y) * 0.003;
        for (const b of nodes) {
          if (a === b) continue;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distanceSquared = Math.max(dx * dx + dy * dy, 80);
          a.vx += (dx / distanceSquared) * push * 1.6;
          a.vy += (dy / distanceSquared) * push;
        }
      }
      for (const [a, b] of edges) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy) || 1;
        const pull = (distance - 110) * 0.004;
        a.vx += (dx / distance) * pull;
        a.vy += (dy / distance) * pull;
        b.vx -= (dx / distance) * pull;
        b.vy -= (dy / distance) * pull;
      }
      for (const n of nodes) {
        if (n === dragged) continue;
        n.vx *= 0.82;
        n.vy *= 0.82;
        n.x = Math.max(14, Math.min(width - 14, n.x + n.vx));
        n.y = Math.max(14, Math.min(height - 14, n.y + n.vy));
      }
    }

    function frame() {
      if (!still && (ticks++ < 500 || dragged)) step();
      ctx.clearRect(0, 0, width, height);
      for (const [a, b] of edges) {
        ctx.strokeStyle = hovered === a || hovered === b ? '#5fe0ff' : 'rgba(167,139,250,.28)';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      for (const n of nodes) {
        ctx.shadowBlur = 18;
        ctx.shadowColor = ctx.fillStyle = `hsl(${200 + ((n.degree * 24) % 120)} 95% 70%)`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 4 + Math.min(n.degree, 9), 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        if (nodes.length < 30 || n === hovered || n.degree > 5) {
          ctx.fillStyle = '#eef0fa';
          ctx.font = '13px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText(n.name, n.x, n.y - 14);
        }
      }
      requestAnimationFrame(frame);
    }

    const pointer = (event) => {
      const box = canvas.getBoundingClientRect();
      return [event.clientX - box.left, event.clientY - box.top];
    };
    const nodeAt = ([x, y]) => nodes.find((n) => Math.hypot(n.x - x, n.y - y) < 22) || null;

    canvas.onpointerdown = (event) => {
      dragged = nodeAt(pointer(event));
      moved = false;
      if (dragged) canvas.setPointerCapture(event.pointerId);
    };
    canvas.onpointermove = (event) => {
      const point = pointer(event);
      if (dragged) {
        [dragged.x, dragged.y] = point;
        moved = true;
      } else {
        hovered = nodeAt(point);
      }
    };
    canvas.onpointerup = () => {
      if (dragged && !moved) onOpen(dragged.name);
      dragged = null;
    };
    root.addEventListener('resize', resize);
    if (still) for (let i = 0; i < 300; i++) step();
    requestAnimationFrame(frame);
  }

  const api = { linksBetween, drawMap };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NoteMap = api;
})(typeof window === 'undefined' ? globalThis : window);
