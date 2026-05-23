// =============================================
//  GROQ CONFIG — API KEY HARDCODED (no settings needed)
// =============================================
const GROQ_API_KEY = 'gsk_YOUR_GROQ_KEY_HERE'; // <-- Replace with your actual Groq API key
const GROQ_VISION_MODEL = 'meta-llama/llama-4-scout-17b-16e-instruct';
const GROQ_CHAT_MODEL = 'llama-3.3-70b-versatile';

// =============================================
//  STATE
// =============================================
let state = {
  history: [],
  totalScans: 0,
  defectCount: 0,
  healthyCount: 0,
  diseaseCounts: {},
  currentSample: null,
  currentFile: null,
  currentImageBase64: null,
  chatHistory: [],
};

const LS_KEY = 'tealeafnet_data';

// =============================================
//  STORAGE
// =============================================
function saveStateLocal() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({
      history: state.history,
      totalScans: state.totalScans,
      defectCount: state.defectCount,
      healthyCount: state.healthyCount,
      diseaseCounts: state.diseaseCounts,
    }));
  } catch(e) { console.warn('localStorage save failed:', e); }
}

function loadStateLocal() {
  try {
    const saved = localStorage.getItem(LS_KEY);
    if (saved) {
      const d = JSON.parse(saved);
      state.history = d.history || [];
      state.totalScans = d.totalScans || 0;
      state.defectCount = d.defectCount || 0;
      state.healthyCount = d.healthyCount || 0;
      state.diseaseCounts = d.diseaseCounts || {};
    }
  } catch(e) {}
}

// =============================================
//  DISEASE DATA
// =============================================
const DISEASES = {
  healthy:     { label:'Healthy Leaf',    emoji:'🌿', conf:96, severity:'None',   action:'Clear for processing',       actionColor:'#2e7d32', actionBg:'#e8f5e9', heroBg:'#e8f5e9', heroColor:'#1b5e20', barColor:'#4caf50', verdict:'PASS',   verdictBg:'#e8f5e9', verdictColor:'#2e7d32', desc:'No disease detected. The leaf shows healthy green coloration with intact cellular structure, uniform color distribution, and no visible lesions or spots. Suitable for premium quality tea production.' },
  blight:      { label:'Tea Blight',      emoji:'🍂', conf:94, severity:'High',   action:'Remove from sorting line',   actionColor:'#c62828', actionBg:'#ffebee', heroBg:'#ffebee', heroColor:'#b71c1c', barColor:'#ef5350', verdict:'REJECT', verdictBg:'#ffebee', verdictColor:'#c62828', desc:'Brown blight detected — caused by Phytophthora cinnamomi. Characterized by dark brown lesions spreading from leaf margins, leading to complete leaf necrosis if untreated.' },
  anthracnose: { label:'Anthracnose',     emoji:'🍁', conf:91, severity:'High',   action:'Remove from sorting line',   actionColor:'#c62828', actionBg:'#ffebee', heroBg:'#fff3e0', heroColor:'#bf360c', barColor:'#ff7043', verdict:'REJECT', verdictBg:'#ffebee', verdictColor:'#c62828', desc:'Anthracnose infection detected — caused by Colletotrichum camelliae. Shows circular dark spots with reddish-brown margins and pale gray centers.' },
  rust:        { label:'Gray Blight',     emoji:'🟤', conf:88, severity:'Medium', action:'Quarantine & review',        actionColor:'#e65100', actionBg:'#fff8e1', heroBg:'#fff8e1', heroColor:'#e65100', barColor:'#ffa726', verdict:'REVIEW', verdictBg:'#fff8e1', verdictColor:'#e65100', desc:'Gray blight/rust detected. Exhibits small circular spots with concentric rings and gray-white centers, caused by Pestalotiopsis theae.' },
  helopeltis:  { label:'Helopeltis',      emoji:'🪲', conf:92, severity:'High',   action:'Remove from sorting line',   actionColor:'#c62828', actionBg:'#ffebee', heroBg:'#fce4ec', heroColor:'#880e4f', barColor:'#ec407a', verdict:'REJECT', verdictBg:'#ffebee', verdictColor:'#c62828', desc:'Helopeltis (mosquito bug) damage detected. Brown necrotic lesions caused by insect feeding. Severely impacts leaf quality.' },
  red:         { label:'Red Leaf Spot',   emoji:'🔴', conf:87, severity:'Medium', action:'Quarantine & review',        actionColor:'#e65100', actionBg:'#fff8e1', heroBg:'#ffebee', heroColor:'#c62828', barColor:'#ef5350', verdict:'REVIEW', verdictBg:'#fff8e1', verdictColor:'#e65100', desc:'Red leaf spot detected — caused by Cercospora theae. Distinctive reddish-brown circular spots on leaf surface.' },
  white:       { label:'White Spot',      emoji:'⚪', conf:83, severity:'Low',    action:'Quarantine & review',        actionColor:'#e65100', actionBg:'#fff8e1', heroBg:'#f3e5f5', heroColor:'#6a1b9a', barColor:'#ab47bc', verdict:'REVIEW', verdictBg:'#fff8e1', verdictColor:'#e65100', desc:'White spot infection detected — caused by Elsinoe leucospila. Small white circular spots scattered across leaf surface.' },
  algal:       { label:'Algal Leaf Spot', emoji:'🟢', conf:89, severity:'Medium', action:'Quarantine & review',        actionColor:'#e65100', actionBg:'#fff8e1', heroBg:'#e0f2f1', heroColor:'#004d40', barColor:'#26a69a', verdict:'REVIEW', verdictBg:'#fff8e1', verdictColor:'#e65100', desc:'Algal leaf spot detected — caused by Cephaleuros virescens. Rusty or gray-green velvety patches on leaf surface.' },
};
const ALL_KEYS = Object.keys(DISEASES);

// =============================================
//  CLOCK
// =============================================
function updateClock() {
  document.getElementById('timeBadge').textContent = new Date().toLocaleTimeString('en-IN', { hour:'2-digit', minute:'2-digit', second:'2-digit' });
}
updateClock();
setInterval(updateClock, 1000);

// =============================================
//  TABS
// =============================================
document.querySelectorAll('.nav-item[data-tab]').forEach(item => {
  item.addEventListener('click', e => {
    e.preventDefault();
    const tab = item.dataset.tab;
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    item.classList.add('active');
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.getElementById('tab-' + tab).classList.add('active');
    const titles = { detect:'Disease Detection', assistant:'AI Assistant', dashboard:'Analytics Dashboard', history:'Detection History', about:'About the Model' };
    const subs = { detect:'Upload or select a tea leaf image to begin analysis', assistant:'Chat with Groq AI about tea leaf diseases & treatments', dashboard:'Model performance + live session stats', history:'Log of all detection sessions', about:'Architecture, dataset, and disease classes' };
    document.getElementById('pageTitle').textContent = titles[tab];
    document.getElementById('pageSub').textContent = subs[tab];
    if (tab === 'dashboard') updateDashboard();
    if (tab === 'history') renderHistory();
  });
});

// =============================================
//  FILE UPLOAD
// =============================================
const fileInput = document.getElementById('fileInput');
const dropZone = document.getElementById('dropZone');

fileInput.addEventListener('change', e => {
  const f = e.target.files[0];
  if (!f) return;
  state.currentFile = f;
  state.currentSample = null;
  clearSampleActive();
  const reader = new FileReader();
  reader.onload = ev => {
    const dataUrl = ev.target.result;
    state.currentImageBase64 = dataUrl.split(',')[1];
    document.getElementById('previewImg').src = dataUrl;
    document.getElementById('previewMeta').innerHTML = `📄 <strong>${f.name}</strong> &nbsp;|&nbsp; 📦 ${(f.size/1024).toFixed(1)} KB &nbsp;|&nbsp; ${f.type} <span style="margin-left:8px;background:#e8f5e9;color:#2e7d32;border-radius:6px;padding:2px 6px;font-size:10px;font-weight:600;">✓ Ready for AI Analysis</span>`;
    document.getElementById('previewWrap').style.display = 'block';
    document.getElementById('dropZone').style.display = 'none';
    document.getElementById('analyzeBtn').disabled = false;
  };
  reader.readAsDataURL(f);
  clearResultDisplay();
});

dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drag'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag'));
dropZone.addEventListener('drop', e => {
  e.preventDefault(); dropZone.classList.remove('drag');
  const f = e.dataTransfer.files[0];
  if (f && f.type.startsWith('image/')) {
    const dt = new DataTransfer(); dt.items.add(f);
    fileInput.files = dt.files;
    fileInput.dispatchEvent(new Event('change'));
  }
});

function clearImage() {
  state.currentFile = null; state.currentSample = null; state.currentImageBase64 = null;
  document.getElementById('previewWrap').style.display = 'none';
  document.getElementById('dropZone').style.display = 'flex';
  document.getElementById('analyzeBtn').disabled = true;
  fileInput.value = '';
  clearSampleActive();
  clearResultDisplay();
  resetPipeline();
}

function clearResultDisplay() {
  document.getElementById('resultBody').innerHTML = `<div class="result-placeholder"><div class="placeholder-icon">🔍</div><p>No analysis yet</p><p class="placeholder-sub">Select a sample or upload an image, then click "Run Analysis"</p></div>`;
}

// =============================================
//  SAMPLES
// =============================================
function loadSample(key) {
  clearSampleActive();
  document.getElementById('st-' + key).classList.add('active');
  state.currentSample = key;
  state.currentFile = null;
  state.currentImageBase64 = null;
  document.getElementById('previewWrap').style.display = 'none';
  document.getElementById('dropZone').style.display = 'flex';
  document.getElementById('analyzeBtn').disabled = false;
  clearResultDisplay();
  resetPipeline();
}
function clearSampleActive() { document.querySelectorAll('.sample-tile').forEach(t => t.classList.remove('active')); }

// =============================================
//  PIPELINE ANIMATION
// =============================================
function resetPipeline() {
  for (let i = 1; i <= 4; i++) {
    document.getElementById('ps' + i).className = 'pipe-step';
    document.getElementById('pss' + i).textContent = '—';
    document.getElementById('pss' + i).style.color = '#b2c9b4';
  }
}
function setPipeStep(i, status) {
  const el = document.getElementById('ps' + i);
  const st = document.getElementById('pss' + i);
  if (status === 'running') { el.className = 'pipe-step active'; st.textContent = '⏳'; st.style.color = '#ff9800'; }
  else if (status === 'done') { el.className = 'pipe-step done'; st.textContent = '✓ Done'; st.style.color = '#4caf50'; }
}

// =============================================
//  GROQ VISION — DISEASE DETECTION
// =============================================
async function runGroqVisionAnalysis(imageBase64, mimeType) {
  const prompt = `You are TeaLeafNet, an expert AI system for tea leaf disease detection used in tea factory sorting lines.

Analyze this tea leaf image and classify it into one of these categories:
1. healthy - Healthy leaf, no disease
2. blight - Tea Blight (Phytophthora cinnamomi)
3. anthracnose - Anthracnose (Colletotrichum camelliae)
4. gray_blight - Gray Blight (Pestalotiopsis theae)
5. helopeltis - Helopeltis insect damage
6. red_leaf_spot - Red Leaf Spot (Cercospora theae)
7. white_spot - White Spot (Elsinoe leucospila)
8. algal_leaf - Algal Leaf Spot (Cephaleuros virescens)

IMPORTANT: Respond ONLY with valid JSON, no markdown, no extra text:
{
  "disease_key": "healthy|blight|anthracnose|gray_blight|helopeltis|red_leaf_spot|white_spot|algal_leaf",
  "disease_label": "human readable name",
  "confidence": 85,
  "severity": "None|Low|Medium|High",
  "verdict": "PASS|REVIEW|REJECT",
  "action": "recommended action",
  "description": "detailed 2-3 sentence clinical description of what you observe",
  "alternatives": [
    {"label": "Disease Name", "confidence": 8},
    {"label": "Disease Name", "confidence": 4},
    {"label": "Disease Name", "confidence": 3}
  ],
  "observations": "key visual observations from this specific leaf"
}`;

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: GROQ_VISION_MODEL,
      max_tokens: 1000,
      messages: [{
        role: 'user',
        content: [
          { type: 'image_url', image_url: { url: `data:${mimeType || 'image/jpeg'};base64,${imageBase64}` } },
          { type: 'text', text: prompt }
        ]
      }]
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || `Groq API Error ${response.status}`);
  }

  const data = await response.json();
  const text = data.choices[0].message.content || '';
  const clean = text.replace(/```json\n?|```\n?/g, '').trim();
  return JSON.parse(clean);
}

// Map Groq disease keys to display styles
function mapGroqResult(ai) {
  const keyMap = {
    'healthy':       { emoji:'🌿', heroBg:'#e8f5e9', heroColor:'#1b5e20', barColor:'#4caf50', verdictBg:'#e8f5e9', verdictColor:'#2e7d32', actionColor:'#2e7d32', actionBg:'#e8f5e9' },
    'blight':        { emoji:'🍂', heroBg:'#ffebee', heroColor:'#b71c1c', barColor:'#ef5350', verdictBg:'#ffebee', verdictColor:'#c62828', actionColor:'#c62828', actionBg:'#ffebee' },
    'anthracnose':   { emoji:'🍁', heroBg:'#fff3e0', heroColor:'#bf360c', barColor:'#ff7043', verdictBg:'#ffebee', verdictColor:'#c62828', actionColor:'#c62828', actionBg:'#ffebee' },
    'gray_blight':   { emoji:'🟤', heroBg:'#fff8e1', heroColor:'#e65100', barColor:'#ffa726', verdictBg:'#fff8e1', verdictColor:'#e65100', actionColor:'#e65100', actionBg:'#fff8e1' },
    'helopeltis':    { emoji:'🪲', heroBg:'#fce4ec', heroColor:'#880e4f', barColor:'#ec407a', verdictBg:'#ffebee', verdictColor:'#c62828', actionColor:'#c62828', actionBg:'#ffebee' },
    'red_leaf_spot': { emoji:'🔴', heroBg:'#ffebee', heroColor:'#c62828', barColor:'#ef5350', verdictBg:'#fff8e1', verdictColor:'#e65100', actionColor:'#e65100', actionBg:'#fff8e1' },
    'white_spot':    { emoji:'⚪', heroBg:'#f3e5f5', heroColor:'#6a1b9a', barColor:'#ab47bc', verdictBg:'#fff8e1', verdictColor:'#e65100', actionColor:'#e65100', actionBg:'#fff8e1' },
    'algal_leaf':    { emoji:'🟢', heroBg:'#e0f2f1', heroColor:'#004d40', barColor:'#26a69a', verdictBg:'#fff8e1', verdictColor:'#e65100', actionColor:'#e65100', actionBg:'#fff8e1' },
  };
  const style = keyMap[ai.disease_key] || keyMap['healthy'];
  return { ...ai, ...style, isRealAI: true };
}

// =============================================
//  MAIN ANALYZE
// =============================================
async function analyzeLeaf() {
  const btn = document.getElementById('analyzeBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Analyzing...';
  resetPipeline();

  try {
    setPipeStep(1, 'running'); await sleep(400); setPipeStep(1, 'done');
    setPipeStep(2, 'running'); await sleep(500); setPipeStep(2, 'done');
    setPipeStep(3, 'running');

    let result;

    if (state.currentImageBase64) {
      // Real AI path via Groq Vision
      try {
        const mimeType = state.currentFile?.type || 'image/jpeg';
        const aiResult = await runGroqVisionAnalysis(state.currentImageBase64, mimeType);
        result = mapGroqResult(aiResult);
      } catch(e) {
        console.warn('Groq API failed, using simulated fallback:', e.message);
        const key = ALL_KEYS[Math.floor(Math.random() * ALL_KEYS.length)];
        result = { ...DISEASES[key], disease_key: key, disease_label: DISEASES[key].label, isRealAI: false, fallbackReason: e.message };
        showToast('⚠️ Groq API error — showing simulated result');
      }
    } else if (state.currentSample) {
      result = { ...DISEASES[state.currentSample], disease_key: state.currentSample, isRealAI: false };
    } else {
      const key = ALL_KEYS[Math.floor(Math.random() * ALL_KEYS.length)];
      result = { ...DISEASES[key], disease_key: key, isRealAI: false };
    }

    setPipeStep(3, 'done');
    setPipeStep(4, 'running'); await sleep(300); setPipeStep(4, 'done');

    showResult(result);
    updateStats(result);
    await addToHistory(result);

  } catch(e) {
    console.error('Analysis error:', e);
    document.getElementById('resultBody').innerHTML = `<div class="result-placeholder"><div class="placeholder-icon">❌</div><p style="color:#c62828">Analysis failed</p><p class="placeholder-sub">${e.message}</p></div>`;
    resetPipeline();
  }

  btn.disabled = false;
  btn.innerHTML = '<span class="btn-icon">🧠</span>Run Analysis';
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function showToast(msg) {
  const t = document.createElement('div');
  t.style.cssText = 'position:fixed;bottom:24px;right:24px;background:#333;color:#fff;padding:12px 18px;border-radius:10px;font-size:13px;z-index:999;box-shadow:0 4px 16px rgba(0,0,0,0.2)';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

// =============================================
//  SHOW RESULT
// =============================================
function showResult(r) {
  const alts = r.alternatives || getSimulatedAlts(r.disease_key || '', r.confidence || r.conf || 85);
  const conf = r.confidence || r.conf || 85;
  const desc = r.description || r.desc || '';
  const label = r.disease_label || r.label || '';
  const verdict = r.verdict || 'REVIEW';
  const observations = r.observations ? `<div style="margin-top:10px;padding:10px;background:rgba(0,0,0,0.05);border-radius:8px;font-size:11px;font-style:italic;color:${r.heroColor}80">👁 ${r.observations}</div>` : '';

  document.getElementById('resultBody').innerHTML = `
    ${r.isRealAI ? '<div style="text-align:center;margin-bottom:4px"><span class="ai-badge">⚡ Groq AI Real Analysis</span></div>' : '<div style="text-align:center;margin-bottom:4px"><span style="font-size:10px;color:#adc5af;background:#f4f7f4;padding:2px 10px;border-radius:10px;">Simulated Result</span></div>'}
    <div class="result-hero" style="background:${r.heroBg}">
      <span class="result-emoji">${r.emoji}</span>
      <div class="result-name" style="color:${r.heroColor}">${label}</div>
      <p class="result-desc" style="color:${r.heroColor}">${desc}</p>
      ${observations}
    </div>
    <div class="result-meta-row">
      <div class="result-meta-box"><div class="rmb-val" style="color:${r.verdictColor || r.actionColor}">${verdict}</div><div class="rmb-lbl">Verdict</div></div>
      <div class="result-meta-box"><div class="rmb-val">${r.severity}</div><div class="rmb-lbl">Severity</div></div>
      <div class="result-meta-box"><div class="rmb-val">${new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}</div><div class="rmb-lbl">Time</div></div>
    </div>
    <div class="conf-section">
      <div class="conf-label">Model Confidence</div>
      <div class="conf-bar-outer"><div class="conf-bar-inner" id="confFill" style="width:0%;background:${r.barColor}"></div></div>
      <div class="conf-value" style="color:${r.barColor}">${conf}%</div>
    </div>
    <div class="alt-section">
      <div class="alt-title">Top Alternative Predictions</div>
      ${alts.map(a => `<div class="alt-item"><span class="alt-name">${a.label}</span><div class="alt-bar-outer"><div class="alt-bar-inner" style="width:${a.confidence||a.val||5}%"></div></div><span class="alt-pct">${a.confidence||a.val||5}%</span></div>`).join('')}
    </div>
    <div class="action-banner" style="background:${r.actionBg};color:${r.actionColor}">
      <span style="font-size:1.4rem">${verdict==='PASS'?'✅':verdict==='REJECT'?'🚫':'⚠️'}</span>
      <span>Action: ${r.action}</span>
    </div>
  `;
  setTimeout(() => { const fill = document.getElementById('confFill'); if (fill) fill.style.width = conf + '%'; }, 100);
}

function getSimulatedAlts(mainKey, mainConf) {
  const others = ALL_KEYS.filter(k => k !== mainKey).sort(() => Math.random()-0.5).slice(0,3);
  let rem = 100 - mainConf;
  const splits = [Math.round(rem*0.5), Math.round(rem*0.32), Math.floor(rem*0.18)];
  return others.map((k,i) => ({ label: DISEASES[k].label, confidence: splits[i], val: splits[i] }));
}

// =============================================
//  STATS & HISTORY
// =============================================
function updateStats(result) {
  const key = result.disease_key || 'unknown';
  state.totalScans++;
  if (result.verdict === 'PASS') state.healthyCount++;
  else state.defectCount++;
  state.diseaseCounts[key] = (state.diseaseCounts[key] || 0) + 1;
  document.getElementById('totalScans').textContent = state.totalScans;
  document.getElementById('defectCount').textContent = state.defectCount;
  document.getElementById('healthyCount').textContent = state.healthyCount;
  saveStateLocal();
}

async function addToHistory(result) {
  const key = result.disease_key || 'unknown';
  const label = result.disease_label || result.label || key;
  const conf = result.confidence || result.conf || 0;
  const verdict = result.verdict || 'REVIEW';
  const source = state.currentFile ? state.currentFile.name : (state.currentSample ? 'Sample: ' + state.currentSample : 'unknown');
  const isRealAI = !!result.isRealAI;
  const ts = new Date().toISOString();
  const record = { key, label, conf, verdict, source, isRealAI, timestamp: ts, severity: result.severity, action: result.action };
  state.history.unshift(record);
  if (state.history.length > 50) state.history.pop();
  saveStateLocal();
}

function renderHistory() {
  const el = document.getElementById('historyTable');
  if (!state.history.length) {
    el.innerHTML = `<div class="empty-history"><div style="font-size:3rem;margin-bottom:1rem">📋</div><p>No detections yet. Run an analysis from the Detect tab.</p></div>`;
    return;
  }
  const verdictStyle = (v) => v==='PASS' ? 'background:#e8f5e9;color:#2e7d32' : v==='REJECT' ? 'background:#ffebee;color:#c62828' : 'background:#fff8e1;color:#e65100';
  el.innerHTML = `
    <table class="history-table">
      <thead><tr><th>#</th><th>Disease</th><th>Confidence</th><th>Verdict</th><th>Source</th><th>AI</th><th>Time</th></tr></thead>
      <tbody>
        ${state.history.map((h,i) => `
          <tr>
            <td style="color:#aaa">${state.history.length-i}</td>
            <td style="font-weight:600">${h.label}</td>
            <td style="font-weight:700;color:#2e7d32">${h.conf}%</td>
            <td><span style="${verdictStyle(h.verdict)};border-radius:10px;padding:3px 10px;font-size:11px;font-weight:700">${h.verdict}</span></td>
            <td style="color:#7a9e7f;font-size:12px;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${h.source}</td>
            <td style="text-align:center">${h.isRealAI ? '⚡' : '🎲'}</td>
            <td style="color:#7a9e7f;font-size:12px">${new Date(h.timestamp).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</td>
          </tr>`).join('')}
      </tbody>
    </table>
    <div style="padding:10px 14px;font-size:11px;color:#adc5af;border-top:1px solid #f0f4f0">
      ⚡ = Real Groq AI &nbsp;|&nbsp; 🎲 = Simulated &nbsp;|&nbsp; Showing ${state.history.length} record(s)
    </div>`;
}

function clearHistory() {
  if (!confirm('Clear all history? This cannot be undone.')) return;
  state.history = [];
  state.totalScans = 0; state.defectCount = 0; state.healthyCount = 0; state.diseaseCounts = {};
  document.getElementById('totalScans').textContent = '0';
  document.getElementById('defectCount').textContent = '0';
  document.getElementById('healthyCount').textContent = '0';
  saveStateLocal();
  renderHistory();
  updateDashboard();
}

function exportCSV() {
  if (!state.history.length) { alert('No history to export.'); return; }
  const rows = [['#','Disease','Confidence','Verdict','Severity','Source','AI_Type','Timestamp']];
  state.history.forEach((h,i) => rows.push([state.history.length-i, h.label, h.conf, h.verdict, h.severity||'', h.source, h.isRealAI?'Groq AI':'Simulated', h.timestamp]));
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], {type:'text/csv'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `tealeafnet_history_${new Date().toISOString().slice(0,10)}.csv`; a.click();
}

// =============================================
//  DASHBOARD
// =============================================
function updateDashboard() {
  document.getElementById('dash-total').textContent = state.totalScans;
  document.getElementById('dash-healthy').textContent = state.healthyCount;
  document.getElementById('dash-defect').textContent = state.defectCount;
  const chartEl = document.getElementById('liveDiseaseChart');
  const counts = state.diseaseCounts;
  const total = Object.values(counts).reduce((a,b) => a+b, 0);
  if (!total) { chartEl.innerHTML = '<p style="color:#adc5af;font-size:12px;text-align:center;padding:20px 0">Run some analyses to see distribution</p>'; return; }
  const sorted = Object.entries(counts).sort((a,b) => b[1]-a[1]);
  const maxCount = sorted[0][1];
  const diseaseEmoji = { healthy:'🌿', blight:'🍂', anthracnose:'🍁', gray_blight:'🟤', rust:'🟤', helopeltis:'🪲', red:'🔴', red_leaf_spot:'🔴', white:'⚪', white_spot:'⚪', algal:'🟢', algal_leaf:'🟢' };
  const diseaseColors = { healthy:'#4caf50', blight:'#ef5350', anthracnose:'#ff7043', gray_blight:'#ffa726', rust:'#ffa726', helopeltis:'#ec407a', red:'#ef5350', red_leaf_spot:'#ef5350', white:'#ab47bc', white_spot:'#ab47bc', algal:'#26a69a', algal_leaf:'#26a69a' };
  chartEl.innerHTML = sorted.map(([k,v]) => `
    <div class="bc-row">
      <span class="bc-label">${diseaseEmoji[k]||'🍃'} ${k.replace(/_/g,' ')}</span>
      <div class="bc-bar-wrap"><div class="bc-bar" style="width:${Math.round((v/maxCount)*100)}%;background:${diseaseColors[k]||'#4caf50'}"></div></div>
      <span class="bc-val">${v}</span>
    </div>`).join('');
}

// =============================================
//  AI ASSISTANT CHAT — GROQ
// =============================================
const SYSTEM_PROMPT = `You are TeaLeafNet AI Assistant, a specialized expert in:
- Tea leaf diseases: Tea Blight, Anthracnose, Gray Blight, Helopeltis, Red Leaf Spot, White Spot, Algal Leaf Spot
- Disease symptoms, causes, and clinical identification
- Treatment methods, fungicides, and pesticides for tea plants
- Tea plantation management and disease prevention
- The TeaLeafNet ML model: DenseNet121 + XGBoost architecture
- Computer vision and deep learning for agricultural applications

Be concise, practical, and use relevant emojis. Format responses clearly.
When discussing treatments, always emphasize safety and proper application methods.`;

async function callGroqChat(messages) {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: GROQ_CHAT_MODEL,
      max_tokens: 1024,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        ...messages
      ]
    })
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || `API Error ${response.status}`);
  }
  const data = await response.json();
  return data.choices[0].message.content;
}

function appendChatMsg(role, text, isTyping = false) {
  const el = document.getElementById('chatMessages');
  const div = document.createElement('div');
  div.className = `chat-msg ${role}`;
  if (isTyping) div.id = 'typingMsg';
  div.innerHTML = `
    <div class="msg-avatar">${role === 'bot' ? '🤖' : '👤'}</div>
    <div class="msg-bubble">${isTyping ? '<span class="typing-dots"><span>.</span><span>.</span><span>.</span></span>' : text.replace(/\n/g, '<br>')}</div>
  `;
  el.appendChild(div);
  el.scrollTop = el.scrollHeight;
  return div;
}

async function sendChat() {
  const input = document.getElementById('chatInput');
  const msg = input.value.trim();
  if (!msg) return;

  input.value = '';
  input.style.height = 'auto';
  document.getElementById('chatSendBtn').disabled = true;
  document.getElementById('sendBtnContent').textContent = '⏳';

  appendChatMsg('user', msg);
  state.chatHistory.push({ role: 'user', content: msg });

  const typingEl = appendChatMsg('bot', '', true);

  try {
    const reply = await callGroqChat(state.chatHistory);
    state.chatHistory.push({ role: 'assistant', content: reply });
    typingEl.querySelector('.msg-bubble').innerHTML = reply.replace(/\n/g, '<br>');
    typingEl.removeAttribute('id');
  } catch(e) {
    typingEl.querySelector('.msg-bubble').innerHTML = `<span style="color:#c62828">❌ Error: ${e.message}</span>`;
    state.chatHistory.pop();
  }

  document.getElementById('chatSendBtn').disabled = false;
  document.getElementById('sendBtnContent').textContent = '➤';
  document.getElementById('chatMessages').scrollTop = 99999;
}

function sendQuickPrompt(text) {
  document.getElementById('chatInput').value = text;
  sendChat();
}

function handleChatKey(e) {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); }
}

function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 120) + 'px';
}

// =============================================
//  INIT
// =============================================
loadStateLocal();
document.getElementById('totalScans').textContent = state.totalScans;
document.getElementById('defectCount').textContent = state.defectCount;
document.getElementById('healthyCount').textContent = state.healthyCount;
