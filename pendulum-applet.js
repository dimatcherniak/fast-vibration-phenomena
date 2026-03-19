// ============================================================
// FULL PENDULUM APPLET
// Ported from Java: Pendulum.java, PendPanel.java,
// PotenPanel.java, ResponsePanel.java
// Original by Dmitri Tcherniak, DTU 1998
// ============================================================

function initFullPendulum(containerId, initType) {
  const container = document.getElementById(containerId);
  if (!container) return;

  // --- Shared state ---
  const state = {
    type: initType || 'Only',
    // pendulum physics
    angle: 0.3, anglet: 0.1, t: 0,
    cm: 0.01, gl: 1.0,
    Omega: 30, ax: 0, ay: 0,
    Nju: 0.1, qx: 0, qy: 0,
    a_step: 0.005,
    pick: false, running: true,
    // amplitude tracking
    AmpMax: -1e7, AmpMin: 1e7, AmpCounter: 0, Magnitude: 0,
    // response panel
    ResTypeInt: 0,
  };

  // ---- Build DOM ----
  container.innerHTML = '';
  container.style.fontFamily = 'JetBrains Mono, monospace';
  container.style.display = 'inline-flex';
  container.style.flexDirection = 'column';
  container.style.gap = '4px';
  container.style.background = '#050810';
  container.style.padding = '6px';
  container.style.border = '2px solid #1e3050';
  container.style.borderRadius = '4px';
  container.style.boxShadow = '0 4px 20px rgba(0,0,0,0.4)';

  // Top row: pend canvas + controls
  const topRow = div('display:flex;gap:4px;align-items:flex-start');
  container.appendChild(topRow);

  // Pend canvas
  const pendCanvas = mkCanvas(280, 220, '#000');
  topRow.appendChild(wrap(pendCanvas, 'flex-shrink:0'));

  // Controls column
  const ctrlCol = div('display:flex;flex-direction:column;gap:4px');
  topRow.appendChild(ctrlCol);

  // Damping row
  const dampRow = ctrlGroup('Damping', state.cm.toFixed(4), 0.01,
    v => { state.cm = v; replotResponse(); },
    () => state.cm
  );
  ctrlCol.appendChild(label('Damping:'));
  ctrlCol.appendChild(dampRow.el);

  // Stop/Start button
  const stopBtn = mkBtn('Stop', '#c04020', () => {
    state.running = !state.running;
    stopBtn.textContent = state.running ? 'Stop' : 'Start';
    if (state.running) animLoop();
  });
  ctrlCol.appendChild(stopBtn);

  // Fast excitation controls
  let fastCtrl = null, slowCtrl = null, resSelect = null;

  if (state.type !== 'Only') {
    if (state.type.includes('Fast')) {
      fastCtrl = div('display:flex;flex-direction:column;gap:2px');
      fastCtrl.appendChild(ctrlTitle('Fast Excitation'));
      const frRow = ctrlGroup('Fr', state.Omega.toFixed(1), 1,
        v => { state.Omega = Math.max(10, v); replotPoten(); replotResponse(); },
        () => state.Omega);
      fastCtrl.appendChild(frRow.el);
      const axRow = ctrlGroup('Ax', state.ax.toFixed(5), state.a_step,
        v => { state.ax = v; replotPoten(); replotResponse(); },
        () => state.ax);
      fastCtrl.appendChild(axRow.el);
      const ayRow = ctrlGroup('Ay', state.ay.toFixed(5), state.a_step,
        v => { state.ay = v; replotPoten(); replotResponse(); },
        () => state.ay);
      fastCtrl.appendChild(ayRow.el);
      ctrlCol.appendChild(fastCtrl);
      state._frRow = frRow; state._axRow = axRow; state._ayRow = ayRow;
    }

    if (state.type.startsWith('Slow') || state.type === 'Slow') {
      slowCtrl = div('display:flex;flex-direction:column;gap:2px');
      slowCtrl.appendChild(ctrlTitle('Slow Excitation'));
      const njuRow = ctrlGroup('ν', state.Nju.toFixed(4), 0.01,
        v => { state.Nju = Math.max(0.1, v); if (state.ResTypeInt) plotResponsePoint(); },
        () => state.Nju);
      slowCtrl.appendChild(njuRow.el);
      const qxRow = ctrlGroup('Qx', state.qx.toFixed(5), 0.01,
        v => { state.qx = v; replotResponse(); },
        () => state.qx);
      slowCtrl.appendChild(qxRow.el);
      const qyRow = ctrlGroup('Qy', state.qy.toFixed(5), 0.01,
        v => { state.qy = v; replotResponse(); },
        () => state.qy);
      slowCtrl.appendChild(qyRow.el);
      // Resonance type select
      resSelect = document.createElement('select');
      resSelect.style.cssText = 'font-size:0.65rem;background:#0b1525;color:#aac;border:1px solid #1e3050;padding:2px;cursor:pointer;margin-top:2px;';
      ['No Excitation','External Resonance','Parametric Resonance'].forEach((t,i) => {
        const o = document.createElement('option'); o.value=i; o.textContent=t; resSelect.appendChild(o);
      });
      resSelect.addEventListener('change', () => {
        const v = parseInt(resSelect.value);
        state.ResTypeInt = v;
        if (v === 1) {
          state.qx=0.08; state.qy=0; state.Nju=0.5; state.cm=0.03; state.a_step=0.001;
        } else if (v === 2) {
          state.qx=0; state.qy=0.25; state.Nju=1.85; state.cm=0.05; state.a_step=0.001;
        } else {
          state.qx=0; state.qy=0; state.cm=0.01; state.ax=0; state.ay=0; state.a_step=0.005;
        }
        syncControls();
        replotResponse();
      });
      slowCtrl.appendChild(resSelect);
      // Mark button
      const markBtn = mkBtn('Mark', '#204080', () => plotResponsePoint(true));
      slowCtrl.appendChild(markBtn);
      ctrlCol.appendChild(slowCtrl);
      state._njuRow = njuRow; state._qxRow = qxRow; state._qyRow = qyRow;
    }

    if (state.type === 'Slow+Fast') {
      // add fast controls too if not already
      if (!fastCtrl) {
        fastCtrl = div('display:flex;flex-direction:column;gap:2px');
        fastCtrl.appendChild(ctrlTitle('Fast Excitation'));
        const frRow2 = ctrlGroup('Fr', state.Omega.toFixed(1), 1,
          v => { state.Omega=Math.max(10,v); replotResponse(); }, () => state.Omega);
        fastCtrl.appendChild(frRow2.el);
        const axRow2 = ctrlGroup('Ax', state.ax.toFixed(5), state.a_step,
          v => { state.ax=v; replotResponse(); }, () => state.ax);
        fastCtrl.appendChild(axRow2.el);
        const ayRow2 = ctrlGroup('Ay', state.ay.toFixed(5), state.a_step,
          v => { state.ay=v; replotResponse(); }, () => state.ay);
        fastCtrl.appendChild(ayRow2.el);
        ctrlCol.appendChild(fastCtrl);
        state._frRow=frRow2; state._axRow=axRow2; state._ayRow=ayRow2;
      }
    }
  }

  // Bottom panels
  let potenCanvas = null, respCanvas = null;

  if (state.type === 'Fast') {
    potenCanvas = mkCanvas(container.offsetWidth || 290, 110, '#000');
    container.appendChild(potenCanvas);
  }
  if (state.type !== 'Only') {
    respCanvas = mkCanvas(container.offsetWidth || 290, 120, '#000');
    container.appendChild(respCanvas);
  }

  // ---- Physics ----
  let px0, py0, px1, py1, pPend, pMass;

  function computeLayout() {
    px0 = pendCanvas.width * 0.5;
    py0 = pendCanvas.height * 0.5;
    pPend = pendCanvas.height * 0.4;
    pMass = pendCanvas.height * 0.08;
  }

  let n4_base = 0;

  function physicsStep() {
    const { type, Omega, ax, ay, qx, qy, Nju, cm } = state;
    let n, dt;
    if (type === 'Slow' || type === 'Only') {
      n = 3; dt = 0.41886666666666666 / n / 1.5;
    } else {
      n = 10; dt = 6.283 / Omega / n / 1.5;
    }
    const n4 = Math.floor(9.4245 / dt);

    if (!state.pick && state.running) {
      for (let i = 0; i < n; i++) {
        const s = Math.sin(state.angle), c = Math.cos(state.angle);
        const acc = -2*cm*state.anglet - state.gl*s
          + Omega*Omega*Math.cos(Omega*state.t)*(ay*s+ax*c)
          + Math.cos(Nju*state.t)*(qy*s+qx*c);
        state.t      += dt;
        state.anglet += acc*dt;
        state.angle  += state.anglet*dt;
        // amplitude tracking
        if (state.AmpCounter < n4) {
          if (state.angle > state.AmpMax) state.AmpMax = state.angle;
          if (state.angle < state.AmpMin) state.AmpMin = state.angle;
          state.AmpCounter++;
        } else {
          state.Magnitude = 0.5*(state.AmpMax - state.AmpMin);
          state.AmpCounter = 0; state.AmpMax = -1e7; state.AmpMin = 1e7;
          if (respCanvas && state.ResTypeInt) plotResponsePoint(false);
        }
      }
    }
    px1 = px0 + pPend*Math.sin(state.angle);
    py1 = py0 + pPend*Math.cos(state.angle);
  }

  function drawPend() {
    const ctx = pendCanvas.getContext('2d');
    const W = pendCanvas.width, H = pendCanvas.height;
    const N2 = 400, N3 = 80;
    ctx.fillStyle = '#000'; ctx.fillRect(0,0,W,H);
    // pivot
    ctx.fillStyle='#fff';
    ctx.beginPath(); ctx.arc(px0,py0,pMass/4,0,Math.PI*2); ctx.fill();
    // rod + bob
    ctx.strokeStyle='#00ff44'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(px0,py0); ctx.lineTo(px1,py1); ctx.stroke();
    ctx.fillStyle='#00ff44';
    ctx.beginPath(); ctx.arc(px1,py1,pMass/2,0,Math.PI*2); ctx.fill();
    // angle text
    ctx.fillStyle='#fff'; ctx.font='10px JetBrains Mono,monospace';
    const deg = ((state.angle%(2*Math.PI))*57.3)|0;
    ctx.fillText(deg+'°', W-40, 18);
    ctx.fillText(((state.Magnitude*57.3)|0)+'°', W-40, 30);
    // fast force line (yellow)
    ctx.strokeStyle='#ffff00'; ctx.lineWidth=1;
    ctx.beginPath();
    ctx.moveTo(px0+N2*state.ax, py0-N2*state.ay);
    ctx.lineTo(px0-N2*state.ax, py0+N2*state.ay);
    ctx.stroke();
    // slow force line (pink)
    ctx.strokeStyle='#ffb6c1'; ctx.lineWidth=1;
    ctx.beginPath();
    ctx.moveTo(px0,py0);
    ctx.lineTo(px0-N3*state.qx*Math.cos(state.Nju*state.t),
               py0+N3*state.qy*Math.cos(state.Nju*state.t));
    ctx.stroke();
  }

  // ---- Potential panel ----
  function drawPoten() {
    if (!potenCanvas) return;
    const ctx = potenCanvas.getContext('2d');
    const W = potenCanvas.width, H = potenCanvas.height;
    const koeff = H/3, yAxis = H/2+15;
    const tet_start = -3.6649214659685865;
    const dtet = 7.329842931937173 / W;
    const step = 2;
    const { Omega, ax, ay } = state;

    function Dv(t) {
      return 0.25*Omega*Omega*(sq(ax*Math.cos(t))+ax*ay*Math.sin(2*t)+sq(ay*Math.sin(t)));
    }

    ctx.fillStyle='#000'; ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='#fff'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(0,yAxis); ctx.lineTo(W,yAxis); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W/2,0); ctx.lineTo(W/2,H); ctx.stroke();
    ctx.strokeRect(0,0,W-1,H-1);

    let prevDv=0, prevSt=0;
    for (let nx=0; nx<W; nx+=step) {
      const t0 = tet_start + nx*dtet;
      const t1 = tet_start + (nx+step)*dtet;
      // Total potential (cyan)
      const tot0 = Dv(t0)-Math.cos(t0), tot1 = Dv(t1)-Math.cos(t1);
      ctx.strokeStyle='#00ccff'; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.moveTo(nx, yAxis-koeff*tot0); ctx.lineTo(nx+step, yAxis-koeff*tot1); ctx.stroke();
      const dtot = tot1-tot0;
      if (dtot*prevDv < 0) {
        ctx.fillStyle='#00ccff';
        if (dtot>0) { ctx.beginPath(); ctx.arc(nx,yAxis-koeff*tot0,4,0,Math.PI*2); ctx.fill(); }
        else { ctx.strokeStyle='#00ccff'; ctx.beginPath(); ctx.arc(nx,yAxis-koeff*tot0,4,0,Math.PI*2); ctx.stroke(); }
      }
      prevDv = dtot;
      // Static potential (green): -cos(t)
      const st0 = -Math.cos(t0), st1 = -Math.cos(t1);
      ctx.strokeStyle='#00ff44'; ctx.lineWidth=1;
      ctx.beginPath(); ctx.moveTo(nx,yAxis-koeff*st0); ctx.lineTo(nx+step,yAxis-koeff*st1); ctx.stroke();
      const dst = st1-st0;
      if (dst*prevSt < 0) {
        ctx.fillStyle='#00ff44';
        if (dst>0) { ctx.beginPath(); ctx.arc(nx,yAxis-koeff*st0,4,0,Math.PI*2); ctx.fill(); }
        else { ctx.beginPath(); ctx.arc(nx,yAxis-koeff*st0,4,0,Math.PI*2); ctx.stroke(); }
      }
      prevSt = dst;
      // Vibrational potential (red)
      const v0=Dv(t0), v1=Dv(t1);
      ctx.strokeStyle='#ff4444'; ctx.lineWidth=1;
      ctx.beginPath(); ctx.moveTo(nx,yAxis-koeff*v0); ctx.lineTo(nx+step,yAxis-koeff*v1); ctx.stroke();
    }
    // Labels
    ctx.fillStyle='#aaa'; ctx.font='9px monospace';
    ctx.fillText('θ',W/2+2,12);
    ctx.fillText('V',W-14,yAxis-16);
    ctx.fillStyle='#00ccff'; ctx.fillText('Total',4,12);
    ctx.fillStyle='#00ff44'; ctx.fillText('Static',4,24);
    ctx.fillStyle='#ff4444'; ctx.fillText('Vibr.',4,36);
  }

  // ---- Response panel ----
  function sq(x) { return x*x; }

  function effectiveOmega0() {
    const { Omega, ax, ay } = state;
    let o = 1.0 - 0.5*sq(Omega)*(sq(ax)-sq(ay));
    return o > 0 ? Math.sqrt(o) : 0;
  }
  function effectiveAlpha() {
    const { Omega, ax, ay } = state;
    return -1/6 - (1/3)*sq(Omega)*(-sq(ax)+sq(ay));
  }

  function PeakWidth(cm, alpha) {
    if (alpha===0) return 0;
    const v = 3*cm/alpha - sq(cm/alpha);
    return v < 0 ? 1 : Math.sqrt(v);
  }
  function PeakWidthPar(qy, omega0, cm) {
    if (qy===0) return 0;
    const v = sq(qy/2/omega0) - sq(2*cm);
    return v < 0 ? 0 : Math.sqrt(v);
  }
  function NjuToOme1(omega0, alpha, q, cm, a) {
    const v = sq(q/2/sq(omega0)/a)-sq(cm/omega0);
    const r = v<0?0:Math.sqrt(v);
    return omega0*(1+0.375*alpha/sq(omega0)*sq(a)+r);
  }
  function NjuToOme2(omega0, alpha, q, cm, a) {
    const v = sq(q/2/sq(omega0)/a)-sq(cm/omega0);
    const r = v<0?0:Math.sqrt(v);
    return omega0*(1+0.375*alpha/sq(omega0)*sq(a)-r);
  }
  function NjuToOme0(omega0, alpha, q, cm, a) {
    return omega0*(1+0.375*alpha/sq(omega0)*sq(a));
  }
  function a_par1(omega0, alpha, q, cm, nju) {
    const v = sq(q/2/omega0)-sq(2*cm);
    const r = v<0?0:Math.sqrt(v);
    const x = 4/3*omega0/alpha*(nju-2*omega0+r);
    return x>0?Math.sqrt(x):0;
  }
  function a_par2(omega0, alpha, q, cm, nju) {
    const v = sq(q/2/omega0)-sq(2*cm);
    const r = v<0?0:Math.sqrt(v);
    const x = 4/3*omega0/alpha*(nju-2*omega0-r);
    return x>0?Math.sqrt(x):0;
  }
  function a_par0(omega0, alpha, q, cm, nju) {
    const x = 4/3*omega0/alpha*(nju-2*omega0);
    return x>0?Math.sqrt(x):0;
  }

  let rsp = { nju_srt:0, nju_step:1, coeff:1 };

  function replotResponse() {
    if (!respCanvas) return;
    const ctx = respCanvas.getContext('2d');
    const W = respCanvas.width, H = respCanvas.height;
    ctx.fillStyle='#000'; ctx.fillRect(0,0,W,H);
    if (!state.ResTypeInt) return;

    const omega0 = 1.0, alpha = -1/6;
    const omega0f = effectiveOmega0(), alphaf = effectiveAlpha();
    const cm = state.cm;

    if (state.ResTypeInt === 1) {
      // External resonance
      const q = state.qx;
      const pw0 = PeakWidth(cm, alpha);
      const pwf = PeakWidth(cm, alphaf);
      const bigger = omega0f > omega0;
      let njuMin = (bigger?omega0:omega0f) - 2*Math.max(pw0,pwf);
      let njuMax = (bigger?omega0f:omega0) + 2*Math.max(pw0,pwf);
      if (njuMin < 0) njuMin = 0;
      if (njuMax < state.Nju) njuMax = 1.1*state.Nju;
      if (njuMin > state.Nju) njuMin = 0.9*state.Nju;
      rsp.nju_srt = njuMin;
      rsp.nju_step = (njuMax-njuMin)/(W-5);
      const maxA = 1.4;
      rsp.coeff = Math.floor((H-5)/maxA);

      let x1g=null,x2g=null,x1w=null,x2w=null,x1c=null,x2c=null;
      for (let ny=2; ny<H-5; ny++) {
        const a = (ny+1)/(H-5);
        // green (no fast excitation)
        const n1 = 5+((NjuToOme1(omega0,alpha,q,cm,a)-njuMin)/rsp.nju_step)|0;
        const n2 = 5+((NjuToOme2(omega0,alpha,q,cm,a)-njuMin)/rsp.nju_step)|0;
        const n0 = 5+((NjuToOme0(omega0,alpha,q,cm,a)-njuMin)/rsp.nju_step)|0;
        if (x1g!==null) { ctx.strokeStyle='#00cc44'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(x1g,H-5-ny+1); ctx.lineTo(n1,H-5-ny); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x2g,H-5-ny+1); ctx.lineTo(n2,H-5-ny); ctx.stroke(); ctx.strokeStyle='#aaa'; ctx.beginPath(); ctx.moveTo(x1w,H-5-ny+1); ctx.lineTo(n0,H-5-ny); ctx.stroke(); }
        x1g=n1; x2g=n2; x1w=n0;
        // cyan (with fast excitation)
        if (omega0f>0 && (omega0f!==omega0||alphaf!==alpha)) {
          const m1 = 5+((NjuToOme1(omega0f,alphaf,q,cm,a)-njuMin)/rsp.nju_step)|0;
          const m2 = 5+((NjuToOme2(omega0f,alphaf,q,cm,a)-njuMin)/rsp.nju_step)|0;
          const m0 = 5+((NjuToOme0(omega0f,alphaf,q,cm,a)-njuMin)/rsp.nju_step)|0;
          if (x1c!==null) { ctx.strokeStyle='#00ccff'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(x1c,H-5-ny+1); ctx.lineTo(m1,H-5-ny); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x2c,H-5-ny+1); ctx.lineTo(m2,H-5-ny); ctx.stroke(); ctx.strokeStyle='#fff'; ctx.beginPath(); ctx.moveTo(x2w,H-5-ny+1); ctx.lineTo(m0,H-5-ny); ctx.stroke(); }
          x1c=m1; x2c=m2; x2w=m0;
        }
      }
    } else if (state.ResTypeInt === 2) {
      // Parametric resonance
      const q = state.qy;
      rsp.coeff = Math.floor((H-5)/1.4);
      const pw0 = PeakWidthPar(q,omega0,cm);
      const pwf = PeakWidthPar(q,omega0f,cm);
      const bigger = omega0f > omega0;
      let njuMin = 2*(bigger?omega0:omega0f)-2*Math.max(pw0,pwf);
      let njuMax = 2*(bigger?omega0f:omega0)+2*Math.max(pw0,pwf);
      if (njuMin<0) njuMin=0;
      if (njuMax<state.Nju) njuMax=1.1*state.Nju;
      if (njuMin>state.Nju) njuMin=0.9*state.Nju;
      rsp.nju_srt = njuMin;
      rsp.nju_step = (njuMax-njuMin)/(W-5);
      const step=2;
      for (let nx=0; nx<W-5; nx+=step) {
        const n0 = njuMin+nx*rsp.nju_step, n1 = njuMin+(nx+step)*rsp.nju_step;
        ctx.strokeStyle='#aaa'; ctx.lineWidth=1;
        ctx.beginPath(); ctx.moveTo(5+nx,H-5-rsp.coeff*a_par0(omega0,alpha,q,cm,n0)); ctx.lineTo(5+nx+step,H-5-rsp.coeff*a_par0(omega0,alpha,q,cm,n1)); ctx.stroke();
        ctx.strokeStyle='#00cc44';
        ctx.beginPath(); ctx.moveTo(5+nx,H-5-rsp.coeff*a_par1(omega0,alpha,q,cm,n0)); ctx.lineTo(5+nx+step,H-5-rsp.coeff*a_par1(omega0,alpha,q,cm,n1)); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(5+nx,H-5-rsp.coeff*a_par2(omega0,alpha,q,cm,n0)); ctx.lineTo(5+nx+step,H-5-rsp.coeff*a_par2(omega0,alpha,q,cm,n1)); ctx.stroke();
        if (omega0f>0 && (omega0f!==omega0||alphaf!==alpha)) {
          ctx.strokeStyle='#fff';
          ctx.beginPath(); ctx.moveTo(5+nx,H-5-rsp.coeff*a_par0(omega0f,alphaf,q,cm,n0)); ctx.lineTo(5+nx+step,H-5-rsp.coeff*a_par0(omega0f,alphaf,q,cm,n1)); ctx.stroke();
          ctx.strokeStyle='#00ccff';
          ctx.beginPath(); ctx.moveTo(5+nx,H-5-rsp.coeff*a_par1(omega0f,alphaf,q,cm,n0)); ctx.lineTo(5+nx+step,H-5-rsp.coeff*a_par1(omega0f,alphaf,q,cm,n1)); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(5+nx,H-5-rsp.coeff*a_par2(omega0f,alphaf,q,cm,n0)); ctx.lineTo(5+nx+step,H-5-rsp.coeff*a_par2(omega0f,alphaf,q,cm,n1)); ctx.stroke();
        }
      }
    }
    // Axes
    ctx.strokeStyle='#fff'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(5,H-5); ctx.lineTo(W-5,H-5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(5,5); ctx.lineTo(5,H-5); ctx.stroke();
    ctx.fillStyle='#aaa'; ctx.font='9px monospace';
    for (let i=1;i<=3;i++) {
      const y = H-5-Math.floor(i*20/57.3*rsp.coeff);
      ctx.fillText(i*20+'°',6,y);
    }
    for (let i=0;i<=14;i++) {
      const x = 5+((i/4-rsp.nju_srt)/rsp.nju_step)|0;
      if (x>5&&x<W-10) ctx.fillText((i/4).toFixed(2),x,H-2);
    }
    ctx.fillStyle='#aaa'; ctx.fillText('ν →',W-18,H-2);
  }

  let prevPtX=-1, prevPtY=-1;
  function plotResponsePoint(mark) {
    if (!respCanvas || !state.ResTypeInt) return;
    const ctx = respCanvas.getContext('2d');
    const H = respCanvas.height;
    const px = 5+((state.Nju-rsp.nju_srt)/rsp.nju_step)|0;
    const py = H-6-5-(rsp.coeff*state.Magnitude)|0;
    // erase old
    if (!mark && prevPtX>=0) {
      ctx.save(); ctx.globalCompositeOperation='xor';
      ctx.fillStyle='#ff0000';
      ctx.beginPath(); ctx.arc(prevPtX+6,prevPtY+6,6,0,Math.PI*2); ctx.fill();
      ctx.restore();
    }
    ctx.save(); ctx.globalCompositeOperation='xor';
    ctx.fillStyle='#ff0000';
    if (mark) {
      ctx.strokeStyle='#ff0000'; ctx.lineWidth=1;
      ctx.beginPath(); ctx.moveTo(px-5,py); ctx.lineTo(px+5,py); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px,py-5); ctx.lineTo(px,py+5); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(px+6,py+6,6,0,Math.PI*2); ctx.fill();
      prevPtX=px; prevPtY=py;
    }
    ctx.restore();
  }

  function replotPoten() { if (potenCanvas) drawPoten(); }

  // ---- Mouse on pend canvas ----
  function getPos(e) {
    const r = pendCanvas.getBoundingClientRect();
    const sx=pendCanvas.width/r.width, sy=pendCanvas.height/r.height;
    return { x:(e.clientX-r.left)*sx, y:(e.clientY-r.top)*sy };
  }
  pendCanvas.style.cursor='crosshair';
  pendCanvas.addEventListener('mousedown',e=>{ const{x,y}=getPos(e); const dx=px1-x,dy=py1-y; if(dx*dx+dy*dy<pMass*pMass){state.pick=true;state.anglet=0;} });
  pendCanvas.addEventListener('mousemove',e=>{ if(state.pick){const{x,y}=getPos(e);state.angle=Math.atan2(x-px0,y-py0);} });
  pendCanvas.addEventListener('mouseup',()=>{ state.pick=false; });

  // ---- Control sync helper ----
  function syncControls() {
    if (state._frRow) state._frRow.set(state.Omega.toFixed(1));
    if (state._axRow) state._axRow.set(state.ax.toFixed(5));
    if (state._ayRow) state._ayRow.set(state.ay.toFixed(5));
    if (state._njuRow) state._njuRow.set(state.Nju.toFixed(4));
    if (state._qxRow) state._qxRow.set(state.qx.toFixed(5));
    if (state._qyRow) state._qyRow.set(state.qy.toFixed(5));
    dampRow.set(state.cm.toFixed(4));
  }

  // ---- Animation loop ----
  let animHandle = null;
  function animLoop() {
    computeLayout();
    physicsStep();
    drawPend();
    if (potenCanvas) drawPoten();
    if (state.running) animHandle = setTimeout(animLoop, 40);
  }

  computeLayout();
  px1 = px0+pPend*Math.sin(state.angle);
  py1 = py0+pPend*Math.cos(state.angle);
  drawPend();
  if (potenCanvas) drawPoten();
  if (respCanvas) replotResponse();
  animLoop();

  // ---- Helpers ----
  function div(style) { const d=document.createElement('div'); d.style.cssText=style; return d; }
  function wrap(el,style) { const d=div(style); d.appendChild(el); return d; }
  function label(t) { const l=document.createElement('div'); l.textContent=t; l.style.cssText='color:#6888a8;font-size:0.65rem;font-family:monospace;'; return l; }
  function ctrlTitle(t) { const d=document.createElement('div'); d.textContent=t; d.style.cssText='color:#4af0a0;font-size:0.62rem;font-family:monospace;letter-spacing:0.1em;border-bottom:1px solid #1e3050;padding-bottom:2px;margin-bottom:2px;'; return d; }
  function mkBtn(text, borderColor, onClick) {
    const b=document.createElement('button');
    b.textContent=text;
    b.style.cssText=`background:#0f1a2e;border:1px solid ${borderColor};color:#aac;font-family:monospace;font-size:0.65rem;padding:3px 6px;cursor:pointer;margin-top:2px;`;
    b.addEventListener('click',onClick); return b;
  }
  function mkCanvas(w,h,bg) {
    const c=document.createElement('canvas');
    c.width=w; c.height=h;
    c.style.background=bg||'#000'; return c;
  }
  function ctrlGroup(lbl, initVal, step, onChange, getVal) {
    const row = document.createElement('div');
    row.style.cssText='display:flex;align-items:center;gap:2px;';
    const lbEl=document.createElement('span'); lbEl.textContent=lbl; lbEl.style.cssText='color:#6888a8;font-size:0.62rem;font-family:monospace;width:22px;flex-shrink:0;';
    const valEl=document.createElement('span'); valEl.textContent=initVal; valEl.style.cssText='color:#cce;font-size:0.62rem;font-family:monospace;width:54px;text-align:right;';
    const m=document.createElement('button'); m.textContent='<'; m.style.cssText='background:#1a2a40;border:1px solid #2a4060;color:#80b0d0;font-size:0.6rem;padding:0 3px;cursor:pointer;line-height:1.4;';
    const p2=document.createElement('button'); p2.textContent='>'; p2.style.cssText=m.style.cssText;
    m.addEventListener('click',()=>{ let v=getVal()-step; v=Math.round(v*100000)/100000; if(Math.abs(v)<1e-4)v=0; onChange(v); valEl.textContent=v.toFixed(lbl==='Fr'?1:5); });
    p2.addEventListener('click',()=>{ let v=getVal()+step; v=Math.round(v*100000)/100000; if(Math.abs(v)<1e-4)v=0; onChange(v); valEl.textContent=v.toFixed(lbl==='Fr'?1:5); });
    row.append(lbEl,m,valEl,p2);
    return { el: row, set: (v)=>{ valEl.textContent=v; } };
  }
}
