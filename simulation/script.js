(() => {
  const model = { data: {}, values: {}, misses: {} };
  const stages = [...document.querySelectorAll('.stage')];
  const dataDefaults = { w:20, Lbc:4, Lab:5, Lcd:5, Ic:2, Ib:1 };
  const byField = (name) => document.querySelector(`[data-field="${name}"]`);
  const fmt = (n, places = 2) => {
    const value = Math.abs(n) < .5 * 10 ** -places ? 0 : Number(n);
    return value.toFixed(places).replace(/\.00$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
  };
  const fields = (names) => names.map(name => [name, byField(name).value.trim()]);

  function fitSimulation() {
    const scale = Math.min(1, (window.innerWidth - 32) / 800, (window.innerHeight - 32) / 600);
    const safeScale = Math.max(.35, scale);
    document.getElementById('simulation').style.setProperty('--scale', safeScale);
    document.querySelector('.simulation').style.transform = `scale(${safeScale})`;
    document.getElementById('simulationWrap').style.width = `${800 * safeScale}px`;
    document.getElementById('simulationWrap').style.height = `${600 * safeScale}px`;
  }
  window.addEventListener('resize', fitSimulation);
  fitSimulation();

  function goTo(index) {
    stages.forEach((stage, i) => stage.classList.toggle('active', i === index));
    const labels = ['Welcome','Frame','Data','FEM','Stiffness','Joint balance','Carry-over','Final moments','Reactions','SFD and BMD'];
    document.getElementById('progressLabel').textContent = labels[index];
    document.getElementById('progressCount').textContent = index ? `${index} / 9` : 'Start';
    document.getElementById('progressFill').style.width = `${index * (100 / 9)}%`;
    if (index === 9 && model.values.reactions) renderDiagramData();
    const content = stages[index]?.querySelector('.stage-content');
    if (content) content.scrollTop = 0;
  }
  document.querySelector('[data-start]').addEventListener('click', () => goTo(1));
  document.querySelectorAll('[data-next]').forEach(button => button.addEventListener('click', () => goTo(Number(button.dataset.next))));
  document.querySelector('[data-restart]').addEventListener('click', () => location.reload());

  document.getElementById('bringFrame').addEventListener('click', () => {
    document.getElementById('frameFigure').classList.remove('is-hidden');
    document.getElementById('bringFrame').classList.add('is-hidden');
    document.getElementById('nonSwayNote').classList.remove('is-hidden');
    document.querySelector('#stage1 .next-button').classList.remove('is-hidden');
  });

  function feedback(name, message, ok = false) {
    const out = document.querySelector(`[data-feedback="${name}"]`);
    out.innerHTML = message;
    out.classList.toggle('warning', !ok);
    out.classList.toggle('correct', ok);
  }
  function promptMissing(name, entries) {
    const empty = entries.filter(([, value]) => value === '').map(([field]) => field);
    if (!empty.length) return false;
    feedback(name, `Fill every field before calculating. Missing: <b>${empty.join(', ')}</b>.`);
    return true;
  }
  function readEntries(name, entries) {
    if (promptMissing(name, entries)) return null;
    const invalid = entries.filter(([field, value]) => !/^[+-]?\d+(?:\.\d{1,2})?$/.test(value));
    if (invalid.length) {
      feedback(name, `Enter no more than two decimal places in: <b>${invalid.map(([field]) => field).join(', ')}</b>.`);
      return null;
    }
    return entries.map(([, value]) => Number(value));
  }
  function check(name, names, expected, firstHint, exactWork, success, next, onSuccess) {
    const actual = readEntries(name, fields(names));
    if (!actual) return;
    const correct = actual.every((value, i) => Math.abs(value - expected[i]) <= .011);
    if (!correct) {
      model.misses[name] = (model.misses[name] || 0) + 1;
      const message = model.misses[name] === 1
        ? `<b>Suggestion:</b> ${firstHint}`
        : `<b>Worked answer:</b> ${exactWork()}`;
      feedback(name, message);
      return;
    }
    model.misses[name] = 0;
    if (onSuccess) onSuccess();
    feedback(name, success, true);
    const active = stages.find(stage => stage.classList.contains('active'));
    active.querySelector('.calculate-button').classList.add('is-hidden');
    active.querySelector('.next-button')?.classList.remove('is-hidden');
  }

  document.querySelector('[data-calculate="data"]').addEventListener('click', () => {
    const names = Object.keys(dataDefaults);
    const actual = readEntries('data', fields(names));
    if (!actual) return;
    const invalid = names.filter((name, i) => actual[i] <= 0);
    if (invalid.length) {
      feedback('data', `All loads, lengths, and inertia ratios must be greater than zero: <b>${invalid.join(', ')}</b>.`);
      return;
    }
    const correct = names.every((name, i) => Math.abs(actual[i] - dataDefaults[name]) <= .001);
    if (!correct) {
      model.misses.data = (model.misses.data || 0) + 1;
      const exact = names.map(name => `${name} = ${dataDefaults[name]}`).join('; ');
      feedback('data', model.misses.data === 1
        ? '<b>Suggestion:</b> Read the 20 kN/m label, both 5 m column labels, the 4 m beam label, and the 2I/I annotations on the diagram.'
        : `<b>Worked answer:</b> Read the diagram directly: ${exact}.`);
      return;
    }
    model.data = Object.fromEntries(names.map((name, i) => [name, actual[i]]));
    model.values = calculateFrame();
    feedback('data', 'Frame data confirmed. Continue to calculate the member fixed-end moments.', true);
    markCorrect('data');
  });

  function markCorrect(stageName) {
    const active = stages.find(stage => stage.classList.contains('active'));
    active.querySelector('.calculate-button').classList.add('is-hidden');
    active.querySelector('.next-button').classList.remove('is-hidden');
  }

  function calculateFrame() {
    const d = model.data;
    const fem = { AB:0, BA:0, BC:d.w * d.Lbc ** 2 / 12, CB:-d.w * d.Lbc ** 2 / 12, CD:0, DC:0 };
    const k = { BA:4*d.Ic / d.Lab, BC:2*d.Ib / d.Lbc };
    const sumB = k.BA + k.BC;
    const df = { BA:k.BA / sumB, BC:k.BC / sumB };
    return { fem, k, sumB, df };
  }

  document.querySelector('[data-calculate="fem"]').addEventListener('click', () => {
    const names = ['femAB','femBA','femBC','femCB','femCD','femDC'];
    const v = model.values, d = model.data;
    const exp = [v.fem.AB,v.fem.BA,v.fem.BC,v.fem.CB,v.fem.CD,v.fem.DC];
    check('fem', names, exp,
      'The columns AB and CD are unloaded. On BC, use equal and opposite end moments ±wL²/12.',
      () => `M<sup>F</sup><sub>BC</sub> = +${fmt(d.w)}×${fmt(d.Lbc)}²/12 = +${fmt(v.fem.BC)} kN·m; M<sup>F</sup><sub>CB</sub> = −${fmt(d.w)}×${fmt(d.Lbc)}²/12 = ${fmt(v.fem.CB)} kN·m. All four column FEMs are 0.`,
      'Correct. The loaded beam has equal and opposite fixed-end moments; both unloaded columns have zero FEM.', '4');
  });

  document.querySelector('[data-next="4"]').addEventListener('click', () => {
    const v = model.values;
    for (const key of ['kBA','kBC','sumB']) {
      const value = key.startsWith('k') ? v.k[key.slice(1)] : v[key];
      document.querySelector(`[data-calc="${key}"]`).textContent = `${fmt(value,4)} EI`;
    }
    goTo(4);
  });

  document.querySelector('[data-calculate="df"]').addEventListener('click', () => {
    const v = model.values;
    const names = ['dfBA','dfBC'];
    check('df', names, [v.df.BA,v.df.BC],
      'Use ordinary 4EI/L for fixed-far-end column BA and symmetry-modified 2EI/L only for beam BC. Divide each by their joint total.',
      () => `K<sub>BA</sub> = 4E(2I)/5 = 1.60EI (ordinary column stiffness; COF = 0.5). K′<sub>BC</sub> = 2EI/4 = 0.50EI (beam modified by θ<sub>C</sub> = −θ<sub>B</sub>; symmetry-line COF = 0). Σk<sub>B</sub> = 1.60 + 0.50 = ${fmt(v.sumB,4)}EI. DF<sub>BA</sub> = 1.60/${fmt(v.sumB,4)} = ${fmt(v.df.BA)}; DF′<sub>BC</sub> = 0.50/${fmt(v.sumB,4)} = ${fmt(v.df.BC)}.`,
      `Correct. The column is unmodified, only BC uses modified stiffness, and the two factors at B sum to 1. C is obtained by symmetry.`, '5');
  });

  function runDistribution() {
    const v = model.values;
    const unB=v.fem.BA+v.fem.BC;
    const dBA=-unB*v.df.BA, dBC=-unB*v.df.BC;
    const rows=[{joint:'B',un:unB,column:dBA,beam:dBC,balance:unB+dBA+dBC}];
    return { rows };
  }
  function drawDistributionLedger() {
    const row = model.values.distributionResult.rows[0];
    document.getElementById('distributionRows').innerHTML = `<tr><th>${row.joint}</th><td>${fmt(row.un,4)}</td><td>${fmt(row.column,4)}</td><td>${fmt(row.beam,4)}</td><td>${fmt(row.balance,4)}</td></tr>`;
  }

  document.querySelector('[data-calculate="distribution"]').addEventListener('click', () => {
    const v = model.values;
    const result = runDistribution();
    v.distributionResult = result;
    const half = result.rows[0];
    check('distribution', ['firstBA','firstBC'], [half.column,half.beam],
      'First add the FEMs at B. The balancing moment is the negative of that sum; allocate it using DFBA and DF′BC.',
      () => `At B, ΣM = 0 + ${fmt(v.fem.BC)} = ${fmt(half.un)} kN·m. D<sub>BA</sub> = −${fmt(half.un)}×${fmt(v.df.BA)} = ${fmt(half.column)} kN·m; D<sub>BC</sub> = −${fmt(half.un)}×${fmt(v.df.BC)} = ${fmt(half.beam)} kN·m. Check: ${fmt(half.un)} + ${fmt(half.column)} + ${fmt(half.beam)} = ${fmt(half.balance)} kN·m.`,
      'Correct. The algebraic sum at B is zero. Carry-over and reflection are the next operation.', '6', () => { v.distributionResult = result; drawDistributionLedger(); });
  });

  document.querySelector('[data-calculate="carry"]').addEventListener('click', () => {
    const row = model.values.distributionResult.rows[0];
    const carry = .5 * row.column;
    check('carry', ['cofColumn','cofBeam','carryAB'], [.5,0,carry],
      'Use 0.5 for an ordinary column with a fixed far end. BC ends at the symmetry line in the modified half-frame, so its effective carry-over is zero.',
      () => `M<sub>AB</sub> = 0.50 × ${fmt(row.column)} = ${fmt(carry)} kN·m. BC effective COF = 0.00. Reflection: D<sub>CD</sub> = ${fmt(-row.column)}, D<sub>CB</sub> = ${fmt(-row.beam)}, M<sub>DC</sub> = ${fmt(-carry)} kN·m.`,
      `Correct. The column carries ${fmt(carry)} kN·m to A; modified BC has zero effective carry-over.`, '7', () => {
        const v=model.values, dist=row;
        v.iterations={rows:dist, final:{AB:carry,BA:dist.column,BC:v.fem.BC+dist.beam,CB:-v.fem.BC-dist.beam,CD:-dist.column,DC:-carry},dist:{AB:0,BA:dist.column,BC:dist.beam,CB:-dist.beam,CD:-dist.column,DC:0},co:{AB:carry,BA:0,BC:0,CB:0,CD:0,DC:-carry}};
        const el=document.getElementById('carryWork');
        el.innerHTML=`<table><tbody><tr><th>BA carry-over to A</th><td>0.50 × ${fmt(dist.column)} = <b>${fmt(carry)} kN·m</b></td></tr><tr><th>BC effective carry-over</th><td>0.00 × ${fmt(dist.beam)} = <b>0.00 kN·m</b></td></tr><tr><th>Reflected C-side distribution</th><td>D<sub>CB</sub> = ${fmt(-dist.beam)}, D<sub>CD</sub> = ${fmt(-dist.column)} kN·m</td></tr><tr><th>CD carry-over to D</th><td>0.50 × ${fmt(-dist.column)} = <b>${fmt(-carry)} kN·m</b></td></tr></tbody></table>`;
        el.hidden=false;
      });
  });

  function showFinalWorking() {
    const v = model.values, it = v.iterations;
    const names = ['AB','BA','BC','CB','CD','DC'];
    const label = { AB:'MAB',BA:'MBA',BC:'MBC',CB:'MCB',CD:'MCD',DC:'MDC' };
    const table = `<table><thead><tr><th>Member end</th>${names.map(n => `<th>${label[n]}</th>`).join('')}</tr></thead><tbody><tr><th>Fixed-end moment</th>${names.map(n => `<td>${fmt(v.fem[n])}</td>`).join('')}</tr><tr><th>Σ distributed moments</th>${names.map(n => `<td>${fmt(it.dist[n])}</td>`).join('')}</tr><tr><th>Σ carry-over moments</th>${names.map(n => `<td>${fmt(it.co[n])}</td>`).join('')}</tr><tr><th>Final end moment (kN·m)</th>${names.map(n => `<td><b>${fmt(it.final[n])}</b></td>`).join('')}</tr></tbody></table>`;
    const el = document.getElementById('finalWork');
    el.innerHTML = table;
    el.hidden = false;
  }
  document.querySelector('[data-calculate="final"]').addEventListener('click', () => {
    const it = model.values.iterations;
    const names = ['finalAB','finalBA','finalBC','finalCB','finalCD','finalDC'];
    const expected = ['AB','BA','BC','CB','CD','DC'].map(end => it.final[end]);
    check('final', names, expected,
      'For each end, add its fixed-end moment, every distribution applied at that end, and every carry-over arriving there.',
      () => `M<sub>end,final</sub> = FEM + Σdistribution + Σcarry-over. For example M<sub>AB</sub> = 0 + 0 + ${fmt(it.co.AB)} = ${fmt(it.final.AB)}; M<sub>BC</sub> = ${fmt(model.values.fem.BC)} + ${fmt(it.dist.BC)} + ${fmt(it.co.BC)} = ${fmt(it.final.BC)}. Apply the same sum to BA, CB, CD, and DC; joint sums BA+BC and CB+CD are zero.`,
      'Correct. The algebraic end-moment sums are balanced at B and C.', '7', showFinalWorking);
  });

  document.querySelector('[data-calculate="reactions"]').addEventListener('click', () => {
    const d = model.data, it = model.values.iterations;
    const vertical = d.w * d.Lbc / 2;
    const horizontalLeft = (Math.abs(it.final.AB) + Math.abs(it.final.BA)) / d.Lab;
    const horizontalRight = (Math.abs(it.final.CD) + Math.abs(it.final.DC)) / d.Lcd;
    const horizontal = (horizontalLeft + horizontalRight) / 2;
    model.values.reactions = { vertical, horizontal, horizontalLeft, horizontalRight };
    check('reactions', ['reactionA','reactionD','reactionH'], [vertical,vertical,horizontal],
      'The UDL is symmetric, so each column supports half of wL. Find horizontal shear from the sum of the end-moment magnitudes divided by column height.',
      () => `V<sub>A</sub> = V<sub>D</sub> = ${fmt(d.w)}×${fmt(d.Lbc)}/2 = ${fmt(vertical)} kN upward. For this symmetric case H = |M<sub>AB</sub> + M<sub>BA</sub>|/h = |${fmt(it.final.AB)} + ${fmt(it.final.BA)}|/${fmt(d.Lab)} = ${fmt(horizontal)} kN. The opposite column gives the same magnitude; H<sub>A</sub> acts right and H<sub>D</sub> left.`,
      'Correct. Vertical reactions share the load equally (each column carries that value as axial compression); horizontal reactions are equal and opposite.', '9');
  });

  function renderDiagramData() {
    const d = model.data, it = model.values.iterations, r = model.values.reactions;
    const m = Math.abs(it.final.BC), L = d.Lbc, w = d.w;
    const disc = (w * L / 2) ** 2 - 2 * w * m;
    const z1 = ((w * L / 2) - Math.sqrt(disc)) / w, z2 = ((w * L / 2) + Math.sqrt(disc)) / w;
    const max = w * L * L / 8 - m;
    const table = (caption, rows) => `<table class="ordinate-table"><caption>${caption}</caption><tbody>${rows.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;
    document.getElementById('sfdTable').innerHTML = table('SFD values', [
      ['Beam shear at B', `+${fmt(r.vertical)} kN`],
      ['Beam shear at C', `${fmt(-r.vertical)} kN`],
      ['Zero shear (from B)', `${fmt(L / 2)} m (midspan)`],
      ['Column AB shear (local)', `−${r.horizontal.toFixed(2)} kN`],
      ['Column CD shear (local)', `+${r.horizontal.toFixed(2)} kN`],
      ['Beam shear equation', `V(x) = ${fmt(w * L / 2)} − ${fmt(w)}x kN`]]);
    document.getElementById('bmdTable').innerHTML = table('BMD values', [
      ['Beam end moment at B and C (hogging)', `−${fmt(m)} kN·m`],
      ['Maximum sagging moment (at midspan)', `+${fmt(max)} kN·m at x = ${fmt(L / 2)} m`],
      ['Beam contraflexure points (from B)', `${z1.toFixed(2)} m and ${z2.toFixed(2)} m`],
      ['Column moment at joint / at base', `${fmt(Math.abs(it.final.BA))} / ${fmt(Math.abs(it.final.AB))} kN·m`],
      ['Column zero moment', `${fmt(d.Lab / 3)} m above each base`]]);
    document.getElementById('completionSummary').innerHTML = `<span>ΣV = ${fmt(2 * r.vertical)} − ${fmt(w * L)} = 0 kN</span><span>ΣH = ${fmt(r.horizontal)} − ${fmt(r.horizontal)} = 0 kN</span><span>ΣM<sub>A</sub> = ${fmt(it.final.AB)} + ${fmt(it.final.DC)} + ${fmt(r.vertical)}×${fmt(L)} − ${fmt(w * L)}×${fmt(L / 2)} = 0 kN·m</span>`;
  }

  document.querySelectorAll('[data-diagram]').forEach(tab => tab.addEventListener('click', () => {
    document.querySelectorAll('[data-diagram]').forEach(item => {
      const selected = item === tab;
      item.classList.toggle('selected', selected);
      item.setAttribute('aria-selected', String(selected));
    });
    document.querySelectorAll('[data-panel]').forEach(panel => panel.classList.toggle('is-hidden', panel.dataset.panel !== tab.dataset.diagram));
  }));

  Object.entries(dataDefaults).forEach(([name, value]) => { byField(name).value = value; });
  goTo(0);
})();
