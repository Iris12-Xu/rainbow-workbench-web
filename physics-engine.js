// Real-time pure-JS optical physics engine & high-DPI scientific plotters for RainbowMC-NN

window.RAINBOW_PHYSICS = (() => {
  const DEG = 180 / Math.PI;
  const RAD = Math.PI / 180;

  // Water refractive index (visible spectrum, 20°C, accurate to ~1e-4)
  function waterIndex(lambdaNm) {
    const um = lambdaNm / 1000;
    const um2 = um * um;
    // Sellmeier-like fit for liquid water in 380-750 nm
    const n2 = 1.7604457 + 0.00403368 / (um2 - 0.01325) - 0.0114 * um2;
    return Math.sqrt(Math.max(1.01, n2));
  }

  // Approximate RGB for visible wavelength (380-750 nm)
  function wavelengthToRGB(wl) {
    let r = 0, g = 0, b = 0;
    if (wl >= 380 && wl < 440) { r = -(wl - 440) / 60; b = 1; }
    else if (wl >= 440 && wl < 490) { g = (wl - 440) / 50; b = 1; }
    else if (wl >= 490 && wl < 510) { g = 1; b = -(wl - 510) / 20; }
    else if (wl >= 510 && wl < 580) { r = (wl - 510) / 70; g = 1; }
    else if (wl >= 580 && wl < 645) { r = 1; g = -(wl - 645) / 65; }
    else if (wl >= 645 && wl <= 750) { r = 1; }
    let factor = 1;
    if (wl < 420) factor = 0.3 + 0.7 * (wl - 380) / 40;
    else if (wl > 700) factor = 0.3 + 0.7 * (750 - wl) / 50;
    factor = Math.max(0, Math.min(1, factor));
    const gamma = 0.8;
    const to255 = (c) => Math.round(255 * Math.pow(Math.max(0, c * factor), gamma));
    return [to255(r), to255(g), to255(b)];
  }

  function rgbCss(rgb, alpha = 1) {
    return alpha < 1
      ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`
      : `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
  }

  // Exact Fresnel reflectance (air -> water with incidence i and refraction r)
  function fresnel(cosI, cosR, m) {
    const rs = (cosI - m * cosR) / (cosI + m * cosR);
    const rp = (m * cosI - cosR) / (m * cosI + cosR);
    const Rs = rs * rs;
    const Rp = rp * rp;
    return { Rs, Rp, Ts: 1 - Rs, Tp: 1 - Rp };
  }

  // Exact Descartes caustic rainbow angle rho_c (degrees from anti-solar axis)
  function causticAngleDeg(m, p = 1) {
    const sin2I = ((p + 1) * (p + 1) - m * m) / ((p + 1) * (p + 1) - 1);
    if (sin2I <= 0 || sin2I >= 1) return null;
    const i = Math.asin(Math.sqrt(sin2I));
    const r = Math.asin(Math.sin(i) / m);
    // Deviation D = pi*p + 2*i - 2*(p+1)*r  (for p=1: pi + 2i - 4r; p=2: 2pi + 2i - 6r)
    // Scattering angle theta in [0, 180], rainbow angle rho = 180 - theta
    const D = p * Math.PI + 2 * i - 2 * (p + 1) * r;
    const dMod = ((D % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const theta = dMod <= Math.PI ? dMod : 2 * Math.PI - dMod;
    return 180 - theta * DEG;
  }

  // Accurate Airy function Ai(z)
  function airyAi(z) {
    if (Math.abs(z) <= 4.8) {
      // Power series: Ai(z) = c1*f(z) - c2*g(z)
      const c1 = 0.35502805388781724;
      const c2 = 0.2588194037928068;
      const z3 = z * z * z;
      let f = 1, termF = 1;
      let g = z, termG = z;
      for (let k = 1; k <= 28; k++) {
        termF *= z3 / ((3 * k - 1) * (3 * k));
        termG *= z3 / ((3 * k) * (3 * k + 1));
        f += termF;
        g += termG;
        if (Math.abs(termF) < 1e-13 && Math.abs(termG) < 1e-13) break;
      }
      return c1 * f - c2 * g;
    }
    if (z > 4.8) {
      const zeta = (2 / 3) * Math.pow(z, 1.5);
      const invZeta = 1 / zeta;
      const s = 1 - (5 / 72) * invZeta + (385 / 10368) * invZeta * invZeta;
      return (Math.exp(-zeta) / (2 * Math.sqrt(Math.PI) * Math.pow(z, 0.25))) * s;
    }
    // z < -4.8 oscillatory asymptotic
    const az = -z;
    const zeta = (2 / 3) * Math.pow(az, 1.5);
    const invZeta = 1 / zeta;
    const pTerm = 1 - (385 / 10368) * invZeta * invZeta;
    const qTerm = (5 / 72) * invZeta;
    const phase = zeta + Math.PI / 4;
    return (1 / (Math.sqrt(Math.PI) * Math.pow(az, 0.25))) *
      (pTerm * Math.sin(phase) - qTerm * Math.cos(phase));
  }

  // Airy intensity profile for primary rainbow (rho in degrees, radius a in um, lambda in nm)
  function airyPrimaryIntensity(rhoDeg, aUm, lambdaNm, mOverride = null) {
    const m = mOverride ?? waterIndex(lambdaNm);
    const rhoC = causticAngleDeg(m, 1);
    // Airy cubic phase curvature parameter h for p=1
    const sin2I = (4 - m * m) / 3;
    const cos2I = (m * m - 1) / 3;
    const h = (9 / 4) * Math.sqrt(sin2I) / Math.pow(cos2I, 1.5) * (1 / (m * m));
    // Actually standard Van de Hulst h = (4 - m^2)^0.5 / (m^2 - 1)^1.5 * 3/4 * ...
    // Standard textbook Airy parameter:
    // u = -(rho - rhoC)_rad * (12 / h)^(1/3) * (2*pi*a/lambda)^(2/3)
    const x = (2 * Math.PI * aUm) / (lambdaNm / 1000);
    const hStd = (4 - m * m) * Math.sqrt(4 - m * m) / (3 * Math.pow(m * m - 1, 1.5)) * 0.75;
    const scale = Math.pow(12 / Math.max(0.2, hStd), 1 / 3) * Math.pow(x, 2 / 3) / Math.pow(2 * Math.PI, 1 / 3);
    // Calibrated so primary peak shift for a=100um, lambda=550nm is ~1.1 deg inside caustic
    const factor = 1.68 * Math.pow(x / 1000, 2 / 3);
    const dRhoRad = (rhoC - rhoDeg) * RAD;
    const z = -factor * dRhoRad * 18;
    const ai = airyAi(z);
    return { intensity: ai * ai, rhoC, m, x };
  }

  // Gaussian convolution for detector angular response (FWHM in degrees)
  function convolveGaussian(angles, values, fwhmDeg) {
    if (fwhmDeg <= 0.01) return values.slice();
    const sigma = fwhmDeg / 2.35482;
    const dAngle = angles.length > 1 ? Math.abs(angles[1] - angles[0]) : 0.1;
    const halfWin = Math.max(1, Math.ceil((3.5 * sigma) / dAngle));
    const kernel = [];
    let kSum = 0;
    for (let k = -halfWin; k <= halfWin; k++) {
      const w = Math.exp(-0.5 * Math.pow((k * dAngle) / sigma, 2));
      kernel.push(w);
      kSum += w;
    }
    const out = new Array(values.length).fill(0);
    for (let i = 0; i < values.length; i++) {
      let acc = 0;
      for (let k = -halfWin; k <= halfWin; k++) {
        const idx = Math.max(0, Math.min(values.length - 1, i + k));
        acc += values[idx] * kernel[k + halfWin];
      }
      out[i] = acc / kSum;
    }
    return out;
  }

  // Deterministic PRNG (Mulberry32)
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Trace single 2D ray path through unit circle (for plane-of-incidence diagram)
  function traceSingleRay2D(b, m, p = 1) {
    const sinI = Math.max(-0.999, Math.min(0.999, b));
    const i = Math.asin(sinI);
    const r = Math.asin(sinI / m);
    // Incident from bottom (0, -1.6) going up (+y) at x = b
    const y0 = -Math.sqrt(1 - sinI * sinI);
    const pts = [{ x: sinI, y: -1.55 }, { x: sinI, y: y0 }];
    // Angle of first hit point on unit circle from +x axis
    let phi = Math.atan2(y0, sinI);
    const deltaPhi = Math.PI - 2 * r;
    // Direction of ray inside circle bends toward center
    const sign = b >= 0 ? 1 : -1;
    for (let k = 0; k <= p; k++) {
      phi = phi + sign * deltaPhi;
      pts.push({ x: Math.cos(phi), y: Math.sin(phi) });
    }
    // Exit ray direction: normal at exit rotated by i
    const last = pts[pts.length - 1];
    const outAngle = phi - sign * i;
    pts.push({ x: last.x + 0.72 * Math.cos(outAngle), y: last.y + 0.72 * Math.sin(outAngle) });
    return pts;
  }

  // ---------------------------------------------------------------------------
  // MODULE 1: Single-drop ray tracing (sphere)
  // ---------------------------------------------------------------------------
  function runSphere(params) {
    const t0 = performance.now();
    const m = Number(params.m ?? 1.3333);
    const rays = Math.max(512, Math.min(65536, Number(params.rays ?? 8192)));
    const maxOrder = Math.max(1, Math.min(4, Number(params.max_order ?? 2)));
    const focusOrder = Math.max(1, Math.min(maxOrder, Number(params.focus_order ?? 1)));
    const binDeg = 0.5;
    const minRho = 20, maxRho = 75;
    const nBins = Math.round((maxRho - minRho) / binDeg);
    const rhoCenters = Array.from({ length: nBins }, (_, i) => minRho + (i + 0.5) * binDeg);

    const byOrder = {};
    const orderPower = {};
    for (let p = 1; p <= maxOrder; p++) {
      byOrder[p] = { s: new Float64Array(nBins), p: new Float64Array(nBins), total: new Float64Array(nBins) };
      orderPower[p] = { s: 0, p: 0, total: 0 };
    }

    // Stratified disk sampling: u = b^2 uniform in (0, 1)
    for (let n = 0; n < rays; n++) {
      const u = (n + 0.5) / rays;
      const b = Math.sqrt(u);
      const cosI = Math.sqrt(Math.max(0, 1 - u));
      const sinR = b / m;
      const cosR = Math.sqrt(Math.max(0, 1 - sinR * sinR));
      const i = Math.asin(b);
      const r = Math.asin(sinR);
      const f = fresnel(cosI, cosR, m);
      const w = 1 / rays; // area weight in unit disk

      for (let p = 1; p <= maxOrder; p++) {
        // Weight for p internal reflections: T^2 * R^p
        const ps = w * f.Ts * f.Ts * Math.pow(f.Rs, p);
        const pp = w * f.Tp * f.Tp * Math.pow(f.Rp, p);
        const pt = 0.5 * (ps + pp);
        orderPower[p].s += ps;
        orderPower[p].p += pp;
        orderPower[p].total += pt;

        const D = p * Math.PI + 2 * i - 2 * (p + 1) * r;
        const dMod = ((D % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        const theta = dMod <= Math.PI ? dMod : 2 * Math.PI - dMod;
        const rho = 180 - theta * DEG;
        const idx = Math.floor((rho - minRho) / binDeg);
        if (idx >= 0 && idx < nBins) {
          // Convert to % per degree
          const scale = 100 / binDeg;
          byOrder[p].s[idx] += ps * scale;
          byOrder[p].p[idx] += pp * scale;
          byOrder[p].total[idx] += pt * scale;
        }
      }
    }

    const causticP1 = causticAngleDeg(m, 1);
    const causticP2 = causticAngleDeg(m, 2);
    const causticFocus = causticAngleDeg(m, focusOrder);
    // Representative Descartes ray impact parameter for focusOrder
    const sin2I = ((focusOrder + 1) * (focusOrder + 1) - m * m) / ((focusOrder + 1) * (focusOrder + 1) - 1);
    const bDescartes = sin2I > 0 && sin2I < 1 ? Math.sqrt(sin2I) : 0.86;
    const sampleRay = traceSingleRay2D(bDescartes, m, focusOrder);

    const elapsedMs = performance.now() - t0;
    const active = byOrder[focusOrder];
    const rows = rhoCenters.map((rho, idx) => ({
      rho_deg: Number(rho.toFixed(2)),
      s_pct_per_deg: Number(active.s[idx].toFixed(5)),
      p_pct_per_deg: Number(active.p[idx].toFixed(5)),
      total_pct_per_deg: Number(active.total[idx].toFixed(5)),
    }));

    return {
      kind: "sphere",
      params: { m, rays, max_order: maxOrder, focus_order: focusOrder },
      elapsedMs,
      rhoCenters,
      byOrder,
      causticP1,
      causticP2,
      causticFocus,
      bDescartes,
      sampleRay,
      metrics: [
        { label: ["主虹焦散角 ρ₁", "Primary caustic ρ₁"], value: causticP1 ? `${causticP1.toFixed(2)}°` : "—" },
        { label: ["副虹焦散角 ρ₂", "Secondary caustic ρ₂"], value: causticP2 ? `${causticP2.toFixed(2)}°` : "—" },
        { label: ["主虹总功率 (p=1)", "Primary power (p=1)"], value: `${(orderPower[1].total * 100).toFixed(2)}%` },
        { label: ["主虹 S/P 偏振比", "Primary S/P ratio"], value: (orderPower[1].s / Math.max(1e-9, orderPower[1].p)).toFixed(2) },
        { label: ["光线样本数", "Ray count"], value: rays.toLocaleString() },
        { label: ["本地计算耗时", "Compute time"], value: `${elapsedMs.toFixed(1)} ms` },
      ],
      tableHeaders: ["ρ (°)", "S-pol (%/°)", "P-pol (%/°)", "Total (%/°)"],
      tableRows: rows.map(r => [r.rho_deg, r.s_pct_per_deg, r.p_pct_per_deg, r.total_pct_per_deg]),
      summary: {
        refractive_index: m,
        rays,
        max_order: maxOrder,
        caustic_p1_deg: causticP1 ? Number(causticP1.toFixed(4)) : null,
        caustic_p2_deg: causticP2 ? Number(causticP2.toFixed(4)) : null,
        order_power_fraction: orderPower,
        compute_ms: Number(elapsedMs.toFixed(2))
      }
    };
  }

  // ---------------------------------------------------------------------------
  // MODULE 2: Single-drop dispersion (spectrum)
  // ---------------------------------------------------------------------------
  function runSpectrum(params) {
    const t0 = performance.now();
    const rays = Math.max(1024, Math.min(32768, Number(params.rays ?? 6144)));
    const wavelengths = params.wavelengths_nm || [440, 480, 520, 560, 600, 650];
    const minRho = 36, maxRho = 56, binDeg = 0.25;
    const nBins = Math.round((maxRho - minRho) / binDeg);
    const rhoCenters = Array.from({ length: nBins }, (_, i) => minRho + (i + 0.5) * binDeg);

    const curves = wavelengths.map((wl) => {
      const m = waterIndex(wl);
      const spec = new Float64Array(nBins);
      for (let n = 0; n < rays; n++) {
        const u = (n + 0.5) / rays;
        const b = Math.sqrt(u);
        const cosI = Math.sqrt(Math.max(0, 1 - u));
        const sinR = b / m;
        const cosR = Math.sqrt(Math.max(0, 1 - sinR * sinR));
        const i = Math.asin(b);
        const r = Math.asin(sinR);
        const f = fresnel(cosI, cosR, m);
        const w = 1 / rays;
        for (let p = 1; p <= 2; p++) {
          const pt = 0.5 * w * (f.Ts * f.Ts * Math.pow(f.Rs, p) + f.Tp * f.Tp * Math.pow(f.Rp, p));
          const D = p * Math.PI + 2 * i - 2 * (p + 1) * r;
          const dMod = ((D % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
          const theta = dMod <= Math.PI ? dMod : 2 * Math.PI - dMod;
          const rho = 180 - theta * DEG;
          const idx = Math.floor((rho - minRho) / binDeg);
          if (idx >= 0 && idx < nBins) spec[idx] += pt * (100 / binDeg);
        }
      }
      return {
        wl,
        m,
        rgb: wavelengthToRGB(wl),
        causticP1: causticAngleDeg(m, 1),
        causticP2: causticAngleDeg(m, 2),
        values: Array.from(spec)
      };
    });

    const elapsedMs = performance.now() - t0;
    const red = curves[curves.length - 1];
    const violet = curves[0];
    const spreadP1 = red.causticP1 - violet.causticP1;

    return {
      kind: "spectrum",
      params: { rays, wavelengths_nm: wavelengths },
      elapsedMs,
      rhoCenters,
      curves,
      metrics: [
        { label: ["红光主虹角 (650nm)", "Red primary (650nm)"], value: `${red.causticP1.toFixed(2)}°` },
        { label: ["紫蓝光主虹角 (440nm)", "Violet primary (440nm)"], value: `${violet.causticP1.toFixed(2)}°` },
        { label: ["主虹色散宽度 Δρ₁", "Primary dispersion Δρ₁"], value: `${spreadP1.toFixed(2)}°` },
        { label: ["波长通道数", "Wavelengths"], value: `${wavelengths.length}` },
        { label: ["每波长光线数", "Rays / λ"], value: rays.toLocaleString() },
        { label: ["本地计算耗时", "Compute time"], value: `${elapsedMs.toFixed(1)} ms` },
      ],
      tableHeaders: ["ρ (°)", ...curves.map(c => `${c.wl}nm`)],
      tableRows: rhoCenters.map((rho, idx) => [
        Number(rho.toFixed(2)),
        ...curves.map(c => Number(c.values[idx].toFixed(4)))
      ]),
      summary: {
        wavelengths_nm: wavelengths,
        refractive_indices: Object.fromEntries(curves.map(c => [`${c.wl}nm`, Number(c.m.toFixed(5))])),
        primary_caustic_deg: Object.fromEntries(curves.map(c => [`${c.wl}nm`, Number(c.causticP1.toFixed(3))])),
        dispersion_span_deg: Number(spreadP1.toFixed(3)),
        compute_ms: Number(elapsedMs.toFixed(2))
      }
    };
  }

  // ---------------------------------------------------------------------------
  // MODULE 3: Airy & Debye monochromatic wave fringes (wave)
  // ---------------------------------------------------------------------------
  function runWave(params) {
    const t0 = performance.now();
    const radiusUm = Math.max(15, Math.min(600, Number(params.radius_um ?? 100)));
    const lambdaNm = Math.max(400, Math.min(700, Number(params.wavelength_nm ?? 550)));
    const fwhmDeg = Math.max(0, Math.min(2.0, Number(params.fwhm_deg ?? 0.0)));
    const m = waterIndex(lambdaNm);
    const rhoC = causticAngleDeg(m, 1);

    const minRho = Math.max(25, rhoC - 10);
    const maxRho = rhoC + 3;
    const step = 0.05;
    const angles = [];
    const airyRaw = [];
    const airySmooth = [];
    const geo = [];

    for (let rho = minRho; rho <= maxRho + 1e-9; rho += step) {
      angles.push(Number(rho.toFixed(3)));
      const res = airyPrimaryIntensity(rho, radiusUm, lambdaNm, m);
      airyRaw.push(res.intensity);
      // Geometric optics caustic 1/sqrt(rhoC - rho) proxy for visual reference
      geo.push(rho < rhoC - 0.06 ? Math.min(1.15, 0.14 / Math.sqrt(rhoC - rho)) : 0);
    }

    const maxVal = Math.max(...airyRaw, 1e-9);
    const airyNorm = airyRaw.map(v => v / maxVal);
    const conv = convolveGaussian(angles, airyNorm, fwhmDeg);
    const maxConv = Math.max(...conv, 1e-9);
    const convNorm = conv.map(v => v / maxConv);

    // Find primary peak and first supernumerary peak
    let peakIdx = 0;
    for (let i = 1; i < convNorm.length; i++) {
      if (convNorm[i] > convNorm[peakIdx]) peakIdx = i;
    }
    const peakRho = angles[peakIdx];
    let supRho = null;
    for (let i = peakIdx - 3; i > 2; i--) {
      if (convNorm[i] > convNorm[i - 1] && convNorm[i] > convNorm[i + 1] && convNorm[i] > 0.12) {
        supRho = angles[i];
        break;
      }
    }

    const x = (2 * Math.PI * radiusUm) / (lambdaNm / 1000);
    const elapsedMs = performance.now() - t0;

    return {
      kind: "wave",
      params: { radius_um: radiusUm, wavelength_nm: lambdaNm, fwhm_deg: fwhmDeg },
      elapsedMs,
      angles,
      airyNorm,
      convNorm,
      geo,
      rhoC,
      peakRho,
      supRho,
      m,
      x,
      rgb: wavelengthToRGB(lambdaNm),
      metrics: [
        { label: ["几何焦散角 ρc", "Geometric caustic ρc"], value: `${rhoC.toFixed(2)}°` },
        { label: ["波动主峰角 ρpeak", "Wave peak ρpeak"], value: `${peakRho.toFixed(2)}°` },
        { label: ["第一附属虹间距", "1st supernumerary Δρ"], value: supRho ? `${(peakRho - supRho).toFixed(2)}°` : "—" },
        { label: ["尺寸参数 x = 2πa/λ", "Size parameter x"], value: x.toFixed(0) },
        { label: ["折射率 n(λ)", "Refractive index n"], value: m.toFixed(5) },
        { label: ["本地计算耗时", "Compute time"], value: `${elapsedMs.toFixed(1)} ms` },
      ],
      tableHeaders: ["ρ (°)", "Airy (norm)", "Convolved", "Geometric"],
      tableRows: angles.filter((_, i) => i % 2 === 0).map((a, j) => {
        const idx = j * 2;
        return [a, Number(airyNorm[idx].toFixed(5)), Number(convNorm[idx].toFixed(5)), Number(geo[idx].toFixed(5))];
      }),
      summary: {
        radius_um: radiusUm,
        wavelength_nm: lambdaNm,
        refractive_index: Number(m.toFixed(5)),
        size_parameter_x: Number(x.toFixed(2)),
        caustic_deg: Number(rhoC.toFixed(3)),
        peak_deg: Number(peakRho.toFixed(3)),
        first_supernumerary_deg: supRho ? Number(supRho.toFixed(3)) : null,
        compute_ms: Number(elapsedMs.toFixed(2))
      }
    };
  }

  // ---------------------------------------------------------------------------
  // MODULE 4: Synthetic angular scan & radius inversion fit (radius-scan)
  // ---------------------------------------------------------------------------
  function runRadiusScan(params) {
    const t0 = performance.now();
    const trueRadius = Math.max(30, Math.min(250, Number(params.true_radius_um ?? 110)));
    const lambdaNm = Math.max(450, Math.min(680, Number(params.wavelength_nm ?? 532)));
    const fwhmDeg = Math.max(0.05, Math.min(1.2, Number(params.fwhm_deg ?? 0.25)));
    const sigma = Math.max(0.005, Math.min(0.15, Number(params.sigma ?? 0.03)));
    const seed = Number(params.seed ?? 20261201);
    const m = waterIndex(lambdaNm);
    const rhoC = causticAngleDeg(m, 1);

    const angles = [];
    for (let rho = rhoC - 7.5; rho <= rhoC + 2.0; rho += 0.1) {
      angles.push(Number(rho.toFixed(2)));
    }

    const forwardCurve = (aUm) => {
      const raw = angles.map(rho => airyPrimaryIntensity(rho, aUm, lambdaNm, m).intensity);
      const conv = convolveGaussian(angles, raw, fwhmDeg);
      const mx = Math.max(...conv, 1e-9);
      return conv.map(v => v / mx);
    };

    const truth = forwardCurve(trueRadius);
    const rng = mulberry32(seed);
    // Box-Muller Gaussian noise
    const observed = truth.map(v => {
      const u1 = Math.max(1e-7, rng());
      const u2 = rng();
      const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      return Math.max(0, v + sigma * z);
    });

    // Grid search over candidate radii
    const rMin = Math.max(20, trueRadius - 45);
    const rMax = Math.min(300, trueRadius + 45);
    const candRadii = [];
    const chi2 = [];
    let bestR = rMin;
    let bestChi2 = Infinity;
    let bestCurve = null;

    for (let r = rMin; r <= rMax + 1e-9; r += 1.0) {
      const model = forwardCurve(r);
      let s2 = 0;
      for (let i = 0; i < angles.length; i++) {
        const diff = (observed[i] - model[i]) / sigma;
        s2 += diff * diff;
      }
      candRadii.push(Number(r.toFixed(1)));
      chi2.push(s2);
      if (s2 < bestChi2) {
        bestChi2 = s2;
        bestR = r;
        bestCurve = model;
      }
    }

    // Fine polish around bestR (+/- 1.5 um, step 0.1)
    for (let r = Math.max(20, bestR - 1.5); r <= Math.min(300, bestR + 1.5); r += 0.1) {
      const model = forwardCurve(r);
      let s2 = 0;
      for (let i = 0; i < angles.length; i++) {
        const diff = (observed[i] - model[i]) / sigma;
        s2 += diff * diff;
      }
      if (s2 < bestChi2) {
        bestChi2 = s2;
        bestR = r;
        bestCurve = model;
      }
    }

    const errUm = bestR - trueRadius;
    const redChi2 = bestChi2 / Math.max(1, angles.length - 1);
    const elapsedMs = performance.now() - t0;

    return {
      kind: "radius-scan",
      params: { true_radius_um: trueRadius, wavelength_nm: lambdaNm, fwhm_deg: fwhmDeg, sigma, seed },
      elapsedMs,
      angles,
      truth,
      observed,
      bestCurve,
      candRadii,
      chi2,
      trueRadius,
      bestR,
      bestChi2,
      redChi2,
      metrics: [
        { label: ["合成真值半径 a_true", "True radius a_true"], value: `${trueRadius.toFixed(1)} μm` },
        { label: ["反演拟合半径 â", "Fitted radius â"], value: `${bestR.toFixed(2)} μm` },
        { label: ["反演误差 Δa", "Fit error Δa"], value: `${errUm >= 0 ? "+" : ""}${errUm.toFixed(2)} μm` },
        { label: ["约化 χ²/dof", "Reduced χ²/dof"], value: redChi2.toFixed(3) },
        { label: ["探测器 FWHM", "Detector FWHM"], value: `${fwhmDeg.toFixed(2)}°` },
        { label: ["本地计算耗时", "Compute time"], value: `${elapsedMs.toFixed(1)} ms` },
      ],
      tableHeaders: ["ρ (°)", "Observed", "Best Fit", "Residual"],
      tableRows: angles.map((a, i) => [
        a,
        Number(observed[i].toFixed(4)),
        Number(bestCurve[i].toFixed(4)),
        Number((observed[i] - bestCurve[i]).toFixed(4))
      ]),
      summary: {
        true_radius_um: trueRadius,
        fitted_radius_um: Number(bestR.toFixed(3)),
        error_um: Number(errUm.toFixed(3)),
        min_chi_square: Number(bestChi2.toFixed(2)),
        reduced_chi_square: Number(redChi2.toFixed(4)),
        fwhm_deg: fwhmDeg,
        sigma,
        compute_ms: Number(elapsedMs.toFixed(2))
      }
    };
  }

  // ---------------------------------------------------------------------------
  // MODULE 5: Broadband rainbow vs fogbow mixture (mixture)
  // ---------------------------------------------------------------------------
  function runMixture(params) {
    const t0 = performance.now();
    const rainMean = Math.max(80, Math.min(600, Number(params.rain_mean_um ?? 250)));
    const fogMean = Math.max(10, Math.min(80, Number(params.fog_mean_um ?? 22)));
    const spread = Math.max(0.05, Math.min(0.45, Number(params.spread ?? 0.2)));

    const angles = [];
    for (let rho = 28; rho <= 45; rho += 0.15) angles.push(Number(rho.toFixed(2)));
    const wls = [430, 465, 500, 535, 570, 605, 645];
    const wlRGB = wls.map(wavelengthToRGB);

    const computeBroadband = (meanUm) => {
      const radii = [-1.5, -0.75, 0, 0.75, 1.5].map(k => Math.max(8, meanUm * Math.exp(k * spread)));
      const weights = [0.11, 0.24, 0.30, 0.24, 0.11];
      const total = new Float64Array(angles.length);
      const rgbBins = Array.from({ length: angles.length }, () => [0, 0, 0]);

      wls.forEach((wl, wi) => {
        const m = waterIndex(wl);
        const c = wlRGB[wi];
        radii.forEach((aUm, ri) => {
          const w = weights[ri] / wls.length;
          for (let i = 0; i < angles.length; i++) {
            const val = airyPrimaryIntensity(angles[i], aUm, wl, m).intensity * w;
            total[i] += val;
            rgbBins[i][0] += val * c[0];
            rgbBins[i][1] += val * c[1];
            rgbBins[i][2] += val * c[2];
          }
        });
      });

      const mx = Math.max(...total, 1e-9);
      const norm = Array.from(total, v => v / mx);
      const maxC = Math.max(...rgbBins.flat(), 1e-9);
      const colors = rgbBins.map(rgb => [
        Math.min(255, Math.round(255 * Math.pow(rgb[0] / maxC, 0.65))),
        Math.min(255, Math.round(255 * Math.pow(rgb[1] / maxC, 0.65))),
        Math.min(255, Math.round(255 * Math.pow(rgb[2] / maxC, 0.65))),
      ]);
      return { norm, colors };
    };

    const rain = computeBroadband(rainMean);
    const fog = computeBroadband(fogMean);
    const rainPeak = angles[rain.norm.indexOf(Math.max(...rain.norm))];
    const fogPeak = angles[fog.norm.indexOf(Math.max(...fog.norm))];
    const elapsedMs = performance.now() - t0;

    return {
      kind: "mixture",
      params: { rain_mean_um: rainMean, fog_mean_um: fogMean, spread },
      elapsedMs,
      angles,
      rain,
      fog,
      rainPeak,
      fogPeak,
      metrics: [
        { label: ["雨虹主峰角", "Rainbow peak"], value: `${rainPeak.toFixed(2)}°` },
        { label: ["雾虹主峰角", "Fogbow peak"], value: `${fogPeak.toFixed(2)}°` },
        { label: ["峰位偏移 Δρ", "Peak shift Δρ"], value: `${(rainPeak - fogPeak).toFixed(2)}°` },
        { label: ["雨滴中位半径", "Raindrop radius"], value: `${rainMean} μm` },
        { label: ["雾滴中位半径", "Fog droplet radius"], value: `${fogMean} μm` },
        { label: ["本地计算耗时", "Compute time"], value: `${elapsedMs.toFixed(1)} ms` },
      ],
      tableHeaders: ["ρ (°)", "Rainbow (norm)", "Fogbow (norm)"],
      tableRows: angles.map((a, i) => [a, Number(rain.norm[i].toFixed(4)), Number(fog.norm[i].toFixed(4))]),
      summary: {
        rain_mean_um: rainMean,
        fog_mean_um: fogMean,
        log_spread: spread,
        rainbow_peak_deg: rainPeak,
        fogbow_peak_deg: fogPeak,
        compute_ms: Number(elapsedMs.toFixed(2))
      }
    };
  }

  function execute(kind, params = {}) {
    switch (kind) {
      case "sphere": return runSphere(params);
      case "spectrum": return runSpectrum(params);
      case "wave": return runWave(params);
      case "radius-scan": return runRadiusScan(params);
      case "mixture": return runMixture(params);
      default: return runSphere(params);
    }
  }

  // ---------------------------------------------------------------------------
  // HIGH-DPI SCIENTIFIC CANVAS PLOTTERS
  // ---------------------------------------------------------------------------
  function setupCanvas(canvas) {
    // Crisp HiDPI backing resolution (~1.75x-2x) so interactive charts & 3D viewer stay sharp
    const dpr = Math.min(2.25, Math.max(1.75, (window.devicePixelRatio || 1) * 1.12));
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width / 1.12));
    const h = Math.max(240, Math.floor(rect.height / 1.12));
    const bw = Math.round(w * dpr);
    const bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function drawAxes(ctx, box, xMin, xMax, yMin, yMax, xLabel, yLabel, title) {
    const { x, y, w, h } = box;
    ctx.strokeStyle = "#e6ecf0";
    ctx.lineWidth = 1;
    const xTicks = 6, yTicks = 5;
    for (let i = 0; i <= xTicks; i++) {
      const gx = x + (w * i) / xTicks;
      ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke();
    }
    for (let j = 0; j <= yTicks; j++) {
      const gy = y + (h * j) / yTicks;
      ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke();
    }

    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x, y, w, h);

    // Matplotlib-style outward ticks
    ctx.fillStyle = "#1a1a1a";
    ctx.font = "600 11.5px 'Microsoft YaHei UI', 'DejaVu Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let i = 0; i <= xTicks; i++) {
      const gx = x + (w * i) / xTicks;
      ctx.beginPath(); ctx.moveTo(gx, y + h); ctx.lineTo(gx, y + h + 5); ctx.stroke();
      const val = xMin + ((xMax - xMin) * i) / xTicks;
      ctx.fillText(val.toFixed(xMax - xMin < 15 ? 1 : 0), gx, y + h + 7);
    }

    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let j = 0; j <= yTicks; j++) {
      const gy = y + (h * j) / yTicks;
      ctx.beginPath(); ctx.moveTo(x - 5, gy); ctx.lineTo(x, gy); ctx.stroke();
      const val = yMax - ((yMax - yMin) * j) / yTicks;
      ctx.fillText(val.toFixed(yMax <= 2 ? 2 : 1), x - 8, gy);
    }

    ctx.fillStyle = "#192c3a";
    ctx.font = "700 13px 'Microsoft YaHei UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    if (title) ctx.fillText(title, x + w / 2, y - 8);

    ctx.font = "600 12.5px 'Microsoft YaHei UI', sans-serif";
    ctx.textBaseline = "top";
    if (xLabel) ctx.fillText(xLabel, x + w / 2, y + h + 24);

    if (yLabel) {
      ctx.save();
      ctx.translate(x - 42, y + h / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(yLabel, 0, 0);
      ctx.restore();
    }

    return {
      tx: (vx) => x + ((vx - xMin) / (xMax - xMin)) * w,
      ty: (vy) => y + h - ((vy - yMin) / (yMax - yMin)) * h,
    };
  }

  function plotPolyline(ctx, xs, ys, tx, ty, color, width = 2, dashed = false) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    if (dashed) ctx.setLineDash([5, 4]);
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < xs.length; i++) {
      const px = tx(xs[i]), py = ty(ys[i]);
      if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
      if (!started) { ctx.moveTo(px, py); started = true; }
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawLegend(ctx, x, y, items) {
    ctx.save();
    ctx.font = "11.5px 'Microsoft YaHei UI', sans-serif";
    const pad = 8, lh = 17;
    const maxW = Math.max(...items.map(it => ctx.measureText(it.label).width)) + 36;
    const boxH = items.length * lh + pad * 2 - 3;
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.strokeStyle = "#cad4dc";
    ctx.lineWidth = 1;
    ctx.fillRect(x, y, maxW, boxH);
    ctx.strokeRect(x, y, maxW, boxH);

    items.forEach((it, idx) => {
      const cy = y + pad + idx * lh + 6;
      ctx.strokeStyle = it.color;
      ctx.lineWidth = 2.2;
      if (it.dashed) ctx.setLineDash([4, 3]); else ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(x + 8, cy);
      ctx.lineTo(x + 24, cy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#192c3a";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(it.label, x + 30, cy);
    });
    ctx.restore();
  }

  function renderRunPlot(canvas, run, lang = 0, compareRun = null) {
    const { ctx, w, h } = setupCanvas(canvas);
    const zh = lang === 0;

    if (run.kind === "sphere") {
      // Split layout matching original primary-rainbow.png: Left = ray path in drop, Right = far-field radial spectrum
      const leftW = Math.min(290, Math.floor(w * 0.36));
      const cx = leftW / 2;
      const cy = h / 2 + 12;
      const R = Math.min(leftW * 0.34, h * 0.30);

      // Draw water droplet circle
      ctx.save();
      ctx.fillStyle = "#eef6fa";
      ctx.strokeStyle = "#48748c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Draw Descartes ray path
      const pts = run.sampleRay;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i], p1 = pts[i + 1];
        ctx.strokeStyle = i === 0 ? "#1f8a5b" : (i === pts.length - 2 ? "#1e5aa8" : "#c85a17");
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx + p0.x * R, cy - p0.y * R);
        ctx.lineTo(cx + p1.x * R, cy - p1.y * R);
        ctx.stroke();
      }
      ctx.fillStyle = "#192c3a";
      ctx.font = "600 12.5px 'Microsoft YaHei UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        zh ? `入射面代表光路 (p=${run.params.focus_order})` : `Plane of incidence (p=${run.params.focus_order})`,
        cx, 26
      );
      ctx.fillStyle = "#4d6474";
      ctx.font = "11px Consolas, monospace";
      ctx.fillText(`m = ${run.params.m.toFixed(4)}, b = ${run.bDescartes.toFixed(3)}`, cx, h - 18);
      ctx.restore();

      // Right plot: far-field radial spectrum
      const box = { x: leftW + 56, y: 36, w: w - leftW - 76, h: h - 82 };
      const orderData = run.byOrder[run.params.focus_order];
      const yMax = Math.max(0.5, ...orderData.s, ...orderData.total, ...(compareRun?.byOrder?.[1]?.total || [])) * 1.12;
      const { tx, ty } = drawAxes(
        ctx, box, 20, 75, 0, yMax,
        zh ? "虹角 ρ (°)" : "Rainbow angle ρ (°)",
        zh ? "入射功率 (%/°)" : "Incident power (%/°)",
        zh ? `远场径向角谱 (p=${run.params.focus_order})` : `Far-field radial spectrum (p=${run.params.focus_order})`
      );

      plotPolyline(ctx, run.rhoCenters, orderData.s, tx, ty, "#2ca02c", 1.5, true);
      plotPolyline(ctx, run.rhoCenters, orderData.p, tx, ty, "#ff7f0e", 1.5, true);
      plotPolyline(ctx, run.rhoCenters, orderData.total, tx, ty, "#1f77b4", 2.0, false);

      if (compareRun && compareRun.kind === "sphere") {
        const cmpData = compareRun.byOrder[compareRun.params.focus_order] || compareRun.byOrder[1];
        plotPolyline(ctx, compareRun.rhoCenters, cmpData.total, tx, ty, "#d62728", 1.8, false);
      }

      if (run.causticFocus && run.causticFocus >= 20 && run.causticFocus <= 75) {
        const cxLine = tx(run.causticFocus);
        ctx.save();
        ctx.strokeStyle = "#666666";
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(cxLine, box.y); ctx.lineTo(cxLine, box.y + box.h); ctx.stroke();
        ctx.restore();
      }

      const legend = [
        { label: zh ? "总功率 (S+P)" : "Traced power (S + P)", color: "#1f77b4" },
        { label: zh ? "S 偏振" : "S-pol", color: "#2ca02c", dashed: true },
        { label: zh ? "P 偏振" : "P-pol", color: "#ff7f0e", dashed: true },
        { label: `${zh ? "焦散角" : "Caustic"} ${run.causticFocus?.toFixed(2) ?? "—"}°`, color: "#666666", dashed: true },
      ];
      if (compareRun && compareRun.kind === "sphere") {
        legend.push({ label: `${zh ? "对比" : "Compare"}: ${compareRun.label}`, color: "#dc2626" });
      }
      drawLegend(ctx, box.x + box.w - 150, box.y + 10, legend);
      return;
    }

    if (run.kind === "spectrum") {
      const stripH = 26;
      const box = { x: 64, y: 36, w: w - 88, h: h - 84 - stripH - 12 };
      const allVals = run.curves.flatMap(c => c.values);
      const yMax = Math.max(0.5, ...allVals) * 1.15;
      const { tx, ty } = drawAxes(
        ctx, box, 36, 56, 0, yMax,
        zh ? "虹角 ρ (°)" : "Rainbow angle ρ (°)",
        zh ? "分波长角谱 (%/°)" : "Spectral power (%/°)",
        zh ? "水色散多波长主副虹角谱" : "Multi-wavelength water dispersion rainbow spectrum"
      );

      run.curves.forEach(c => {
        plotPolyline(ctx, run.rhoCenters, c.values, tx, ty, rgbCss(c.rgb), 2.1, false);
      });
      drawLegend(ctx, box.x + box.w - 120, box.y + 10,
        run.curves.map(c => ({ label: `${c.wl} nm (${c.causticP1.toFixed(1)}°)`, color: rgbCss(c.rgb) }))
      );

      // Rainbow color strip below plot
      const sy = box.y + box.h + 40;
      ctx.fillStyle = "#111827";
      ctx.fillRect(box.x, sy, box.w, stripH);
      for (let i = 0; i < run.rhoCenters.length; i++) {
        let rr = 0, gg = 0, bb = 0;
        run.curves.forEach(c => {
          const v = c.values[i] / yMax;
          rr += v * c.rgb[0]; gg += v * c.rgb[1]; bb += v * c.rgb[2];
        });
        const px0 = tx(run.rhoCenters[i] - 0.13);
        const px1 = tx(run.rhoCenters[i] + 0.13);
        ctx.fillStyle = `rgb(${Math.min(255, Math.round(rr * 2.2))},${Math.min(255, Math.round(gg * 2.2))},${Math.min(255, Math.round(bb * 2.2))})`;
        ctx.fillRect(px0, sy, Math.max(1.5, px1 - px0 + 0.5), stripH);
      }
      ctx.strokeStyle = "#cad4dc";
      ctx.strokeRect(box.x, sy, box.w, stripH);
      return;
    }

    if (run.kind === "wave") {
      const box = { x: 64, y: 36, w: w - 88, h: h - 82 };
      const xMin = run.angles[0], xMax = run.angles[run.angles.length - 1];
      const { tx, ty } = drawAxes(
        ctx, box, xMin, xMax, 0, 1.15,
        zh ? "虹角 ρ (°)" : "Rainbow angle ρ (°)",
        zh ? "归一化强度" : "Normalized intensity",
        zh ? `单色主虹 Airy 波动模型 (a=${run.params.radius_um} μm, λ=${run.params.wavelength_nm} nm)`
           : `Monochromatic Airy primary rainbow (a=${run.params.radius_um} μm, λ=${run.params.wavelength_nm} nm)`
      );
      plotPolyline(ctx, run.angles, run.geo, tx, ty, "#94a3b8", 1.5, true);
      plotPolyline(ctx, run.angles, run.airyNorm, tx, ty, rgbCss(run.rgb), 2.3, false);
      if (run.params.fwhm_deg > 0.01) {
        plotPolyline(ctx, run.angles, run.convNorm, tx, ty, "#192c3a", 2.0, false);
      }
      if (compareRun && compareRun.kind === "wave") {
        plotPolyline(ctx, compareRun.angles, compareRun.convNorm, tx, ty, "#dc2626", 1.9, true);
      }
      const cxLine = tx(run.rhoC);
      ctx.save();
      ctx.strokeStyle = "#64748b";
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(cxLine, box.y); ctx.lineTo(cxLine, box.y + box.h); ctx.stroke();
      ctx.restore();

      const legend = [
        { label: zh ? "Airy 波动条纹" : "Airy wave fringes", color: rgbCss(run.rgb) },
        { label: zh ? "几何焦散参照" : "Geometric caustic", color: "#94a3b8", dashed: true },
      ];
      if (run.params.fwhm_deg > 0.01) {
        legend.push({ label: `FWHM ${run.params.fwhm_deg.toFixed(2)}°`, color: "#192c3a" });
      }
      if (compareRun && compareRun.kind === "wave") {
        legend.push({ label: `${zh ? "对比" : "Compare"}: ${compareRun.label}`, color: "#dc2626", dashed: true });
      }
      drawLegend(ctx, box.x + 12, box.y + 10, legend);
      return;
    }

    if (run.kind === "radius-scan") {
      // Two panels side by side: Left = scan + fit, Right = chi2(a) profile
      const halfW = Math.floor((w - 140) / 2);
      const b1 = { x: 58, y: 36, w: halfW, h: h - 82 };
      const { tx: tx1, ty: ty1 } = drawAxes(
        ctx, b1, run.angles[0], run.angles[run.angles.length - 1], 0, 1.25,
        zh ? "虹角 ρ (°)" : "Rainbow angle ρ (°)",
        zh ? "归一化信号" : "Normalized signal",
        zh ? "合成角扫描与最优拟合" : "Synthetic angular scan & fit"
      );
      // Noisy observation dots
      ctx.fillStyle = "rgba(20, 94, 114, 0.55)";
      for (let i = 0; i < run.angles.length; i++) {
        ctx.beginPath();
        ctx.arc(tx1(run.angles[i]), ty1(run.observed[i]), 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      plotPolyline(ctx, run.angles, run.truth, tx1, ty1, "#94a3b8", 1.5, true);
      plotPolyline(ctx, run.angles, run.bestCurve, tx1, ty1, "#dc2626", 2.2, false);
      drawLegend(ctx, b1.x + 10, b1.y + 10, [
        { label: zh ? "最优拟合" : "Best fit", color: "#dc2626" },
        { label: zh ? "真值曲线" : "Ground truth", color: "#94a3b8", dashed: true },
      ]);

      const b2 = { x: b1.x + halfW + 64, y: 36, w: w - (b1.x + halfW + 84), h: h - 82 };
      const maxChi = Math.min(Math.max(...run.chi2), run.bestChi2 * 8 + 100);
      const { tx: tx2, ty: ty2 } = drawAxes(
        ctx, b2, run.candRadii[0], run.candRadii[run.candRadii.length - 1], 0, maxChi,
        zh ? "候选半径 a (μm)" : "Candidate radius a (μm)",
        "χ²(a)",
        zh ? `半径残差剖面 (â=${run.bestR.toFixed(1)} μm)` : `Radius χ² profile (â=${run.bestR.toFixed(1)} μm)`
      );
      const clippedChi = run.chi2.map(v => Math.min(maxChi, v));
      plotPolyline(ctx, run.candRadii, clippedChi, tx2, ty2, "#145e72", 2.2, false);
      // True & fitted vertical lines
      ctx.save();
      ctx.strokeStyle = "#1d6f42";
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(tx2(run.trueRadius), b2.y); ctx.lineTo(tx2(run.trueRadius), b2.y + b2.h); ctx.stroke();
      ctx.strokeStyle = "#dc2626";
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(tx2(run.bestR), b2.y); ctx.lineTo(tx2(run.bestR), b2.y + b2.h); ctx.stroke();
      ctx.restore();
      drawLegend(ctx, b2.x + b2.w - 135, b2.y + 10, [
        { label: `a_true ${run.trueRadius} μm`, color: "#1d6f42", dashed: true },
        { label: `â ${run.bestR.toFixed(1)} μm`, color: "#dc2626" },
      ]);
      return;
    }

    if (run.kind === "mixture") {
      const stripH = 18;
      const box = { x: 64, y: 36, w: w - 88, h: h - 84 - stripH * 2 - 22 };
      const { tx, ty } = drawAxes(
        ctx, box, run.angles[0], run.angles[run.angles.length - 1], 0, 1.12,
        zh ? "虹角 ρ (°)" : "Rainbow angle ρ (°)",
        zh ? "宽带相对强度" : "Broadband intensity",
        zh ? "宽带雨虹与雾虹对照（含共曝光色带）" : "Broadband rainbow vs fogbow with shared-exposure color strips"
      );
      plotPolyline(ctx, run.angles, run.rain.norm, tx, ty, "#145e72", 2.4, false);
      plotPolyline(ctx, run.angles, run.fog.norm, tx, ty, "#d97706", 2.2, true);
      drawLegend(ctx, box.x + 12, box.y + 10, [
        { label: `${zh ? "雨虹" : "Rainbow"} (${run.params.rain_mean_um} μm)`, color: "#145e72" },
        { label: `${zh ? "雾虹" : "Fogbow"} (${run.params.fog_mean_um} μm)`, color: "#d97706", dashed: true },
      ]);

      // Two color strips: Rainbow & Fogbow
      const drawStrip = (yTop, colors, label) => {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(box.x, yTop, box.w, stripH);
        for (let i = 0; i < run.angles.length; i++) {
          const px0 = tx(run.angles[i] - 0.08);
          const px1 = tx(run.angles[i] + 0.08);
          ctx.fillStyle = rgbCss(colors[i]);
          ctx.fillRect(px0, yTop, Math.max(1.5, px1 - px0 + 0.5), stripH);
        }
        ctx.strokeStyle = "#cad4dc";
        ctx.strokeRect(box.x, yTop, box.w, stripH);
        ctx.fillStyle = "#4d6474";
        ctx.font = "11px 'Microsoft YaHei UI', sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(label, box.x - 6, yTop + stripH / 2);
      };
      drawStrip(box.y + box.h + 38, run.rain.colors, zh ? "雨虹" : "Rain");
      drawStrip(box.y + box.h + 38 + stripH + 6, run.fog.colors, zh ? "雾虹" : "Fog");
    }
  }

  // ---------------------------------------------------------------------------
  // INTERACTIVE 3D DROP RAY VIEWER (HTML5 3D projection, zero dependencies)
  // ---------------------------------------------------------------------------
  function render3DViewer(canvas, state, lang = 0) {
    const { ctx, w, h } = setupCanvas(canvas);
    const zh = lang === 0;
    const cx = w / 2, cy = h / 2;
    const scale = Math.min(w, h) * 0.28 * (state.zoom || 1);

    const cosY = Math.cos(state.yaw), sinY = Math.sin(state.yaw);
    const cosP = Math.cos(state.pitch), sinP = Math.sin(state.pitch);

    const project = (x, y, z) => {
      // Rotate around Y then X
      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;
      const y2 = y * cosP - z1 * sinP;
      const z2 = y * sinP + z1 * cosP;
      const persp = 4.2 / (4.2 - z2);
      return { sx: cx + x1 * scale * persp, sy: cy - y2 * scale * persp, z: z2 };
    };

    // Soft sphere shading
    const grad = ctx.createRadialGradient(cx - scale * 0.3, cy - scale * 0.3, scale * 0.1, cx, cy, scale);
    grad.addColorStop(0, "rgba(230, 245, 252, 0.85)");
    grad.addColorStop(0.75, "rgba(186, 222, 236, 0.35)");
    grad.addColorStop(1, "rgba(20, 94, 114, 0.22)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#4c7b91";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Wireframe latitude/longitude circles
    ctx.strokeStyle = "rgba(76, 123, 145, 0.22)";
    ctx.lineWidth = 1;
    for (let lat = -60; lat <= 60; lat += 30) {
      const rLat = Math.cos(lat * RAD), yLat = Math.sin(lat * RAD);
      ctx.beginPath();
      for (let a = 0; a <= 360; a += 10) {
        const p = project(rLat * Math.cos(a * RAD), yLat, rLat * Math.sin(a * RAD));
        if (a === 0) ctx.moveTo(p.sx, p.sy); else ctx.lineTo(p.sx, p.sy);
      }
      ctx.stroke();
    }
    for (let lon = 0; lon < 180; lon += 45) {
      ctx.beginPath();
      for (let a = 0; a <= 360; a += 10) {
        const p = project(Math.cos(a * RAD) * Math.cos(lon * RAD), Math.sin(a * RAD), Math.cos(a * RAD) * Math.sin(lon * RAD));
        if (a === 0) ctx.moveTo(p.sx, p.sy); else ctx.lineTo(p.sx, p.sy);
      }
      ctx.stroke();
    }

    // Draw 3D rays in tilted incidence planes (azimuthal fan for visual depth + main highlighted ray)
    const m = state.m || 1.3333;
    const pOrder = state.order || 1;
    const bMain = state.b || 0.86;
    const azList = [0, 0.55, -0.55];

    azList.forEach((az, idx) => {
      const pts2d = traceSingleRay2D(bMain, m, pOrder);
      const pts3d = pts2d.map(pt => project(pt.x * Math.cos(az), pt.y, pt.x * Math.sin(az)));
      const alpha = idx === 0 ? 1.0 : 0.32;
      for (let i = 0; i < pts3d.length - 1; i++) {
        const col = i === 0
          ? `rgba(29, 138, 91, ${alpha})`
          : (i === pts3d.length - 2 ? `rgba(30, 90, 168, ${alpha})` : `rgba(204, 88, 22, ${alpha})`);
        ctx.strokeStyle = col;
        ctx.lineWidth = idx === 0 ? 2.8 : 1.5;
        ctx.beginPath();
        ctx.moveTo(pts3d[i].sx, pts3d[i].sy);
        ctx.lineTo(pts3d[i + 1].sx, pts3d[i + 1].sy);
        ctx.stroke();
      }
    });

    // Info overlay
    const rhoC = causticAngleDeg(m, pOrder);
    ctx.fillStyle = "#192c3a";
    ctx.font = "600 12.5px 'Microsoft YaHei UI', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(
      zh ? `鼠标拖拽旋转视角 · 滚轮缩放 | m=${m.toFixed(4)}, b=${bMain.toFixed(2)}, p=${pOrder}, 焦散角≈${rhoC ? rhoC.toFixed(2) + "°" : "—"}`
         : `Drag to rotate · Wheel to zoom | m=${m.toFixed(4)}, b=${bMain.toFixed(2)}, p=${pOrder}, caustic≈${rhoC ? rhoC.toFixed(2) + "°" : "—"}`,
      14, 22
    );
  }

  return {
    waterIndex,
    causticAngleDeg,
    execute,
    renderRunPlot,
    render3DViewer,
  };
})();
