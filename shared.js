// ============================================================
// SHARED PENDULUM SIMULATION ENGINE
// Ported from Java applets by Dmitri Tcherniak (DTU, 1998)
// ============================================================

// --- Small inline pendulum (replaces Dima applet) ---
function createInlinePendulum(canvas, params) {
  const p = {
    type:   params.type   || 'Only',
    Omega:  parseFloat(params.Omega  || 30),
    ax:     parseFloat(params.ax     || 0),
    ay:     parseFloat(params.ay     || 0),
    qx:     parseFloat(params.qx     || 0),
    qy:     parseFloat(params.qy     || 0),
    Nju:    parseFloat(params.Nju    || 0.1),
    cm:     parseFloat(params.Damp   || 0.01),
    gl:     1.0,
    angle:  parseFloat(params.Teta0  || 0),
    anglet: parseFloat(params.VTeta0 || 0.1),
    t: 0,
    pick: false,
    running: true,
  };

  let x0, y0, x1, y1, pend, mass;
  let animTimer = null;

  function layout() {
    x0   = canvas.width  * 0.5;
    y0   = canvas.height * 0.5;
    pend = canvas.height * 0.4;
    mass = canvas.height * 0.1;
  }

  function step() {
    const { type, Omega, ax, ay, qx, qy, Nju, cm } = p;
    let n, dt;
    if (type === 'Slow' || type === 'Only') {
      n = 3; dt = 0.41886666666666666 / n / 1.5;
    } else {
      n = 10; dt = 6.283 / Omega / n / 1.5;
    }
    if (!p.pick) {
      for (let i = 0; i < n; i++) {
        const s = Math.sin(p.angle), c = Math.cos(p.angle);
        const acc = -2*cm*p.anglet - p.gl*s
          + Omega*Omega*Math.cos(Omega*p.t)*(ay*s + ax*c)
          + Math.cos(Nju*p.t)*(qy*s + qx*c);
        p.t      += dt;
        p.anglet += acc * dt;
        p.angle  += p.anglet * dt;
      }
    }
    x1 = x0 + pend * Math.sin(p.angle);
    y1 = y0 + pend * Math.cos(p.angle);
  }

  function draw() {
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.fillStyle = '#000';
    ctx.fillRect(0,0,W,H);
    // pivot
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x0,y0,mass/4,0,Math.PI*2); ctx.fill();
    // rod
    ctx.strokeStyle = '#00ff44'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x1,y1); ctx.stroke();
    // bob
    ctx.fillStyle = '#00ff44';
    ctx.beginPath(); ctx.arc(x1,y1,mass/2,0,Math.PI*2); ctx.fill();
    // fast forcing line
    const n2 = pend * 0.3;
    ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0 + n2*p.ax*p.Omega, y0 - n2*p.ay*p.Omega);
    ctx.lineTo(x0 - n2*p.ax*p.Omega, y0 + n2*p.ay*p.Omega);
    ctx.stroke();
    // slow forcing
    const n3 = pend * 1.2;
    ctx.strokeStyle = '#ffb6c1'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 - n3*p.qx*Math.cos(p.Nju*p.t), y0 + n3*p.qy*Math.cos(p.Nju*p.t));
    ctx.stroke();
  }

  function loop() {
    layout(); step(); draw();
    if (p.running) animTimer = setTimeout(loop, 40);
  }

  function getPos(e) {
    const r = canvas.getBoundingClientRect();
    const sx = canvas.width / r.width, sy = canvas.height / r.height;
    return { x: (e.clientX - r.left)*sx, y: (e.clientY - r.top)*sy };
  }

  canvas.addEventListener('mousedown', e => {
    const {x,y} = getPos(e);
    const dx = x1-x, dy = y1-y;
    if (dx*dx+dy*dy < mass*mass) { p.pick=true; p.anglet=0; }
  });
  canvas.addEventListener('mousemove', e => {
    if (p.pick) { const {x,y}=getPos(e); p.angle=Math.atan2(x-x0,y-y0); }
  });
  canvas.addEventListener('mouseup', () => { p.pick=false; });

  layout();
  x1 = x0 + pend*Math.sin(p.angle);
  y1 = y0 + pend*Math.cos(p.angle);
  loop();
  return p;
}

// Initialize all inline pendulums declared in the page
function initAllInlinePendulums() {
  document.querySelectorAll('canvas[data-pendulum]').forEach(canvas => {
    const params = JSON.parse(canvas.dataset.pendulum);
    createInlinePendulum(canvas, params);
  });
}

document.addEventListener('DOMContentLoaded', initAllInlinePendulums);
