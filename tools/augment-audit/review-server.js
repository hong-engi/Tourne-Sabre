// Augment balance review Web UI: http://127.0.0.1:3005
// Shows current augment vs proposed change side-by-side and saves user decisions
// to tools/augment-audit/review-decisions.json.
const http = require('http');
const fs = require('fs');
const path = require('path');

const RULES = path.join(__dirname, '../../frontend/src/gameRules');
const SKILL_BOOK = path.join(__dirname, '../../frontend/src/skillBook');
const PROPOSALS_FILE = path.join(__dirname, 'review-proposals.json');
const AUDIT_DIR = path.join(__dirname, 'audit');
const OUT = path.join(__dirname, 'review-decisions.json');
const PAGE = path.join(__dirname, 'review.html');
const PORT = Number(process.env.REVIEW_PORT || 3005);

function loadProposals() {
  return JSON.parse(fs.readFileSync(PROPOSALS_FILE, 'utf8'));
}

function loadAuditMap() {
  const map = new Map();
  for (const f of fs.readdirSync(AUDIT_DIR).filter(x => x.endsWith('.json')).sort()) {
    for (const r of JSON.parse(fs.readFileSync(path.join(AUDIT_DIR, f), 'utf8'))) map.set(r.id, r);
  }
  return map;
}

function loadRulesData() {
  Object.keys(require.cache).forEach(k => {
    if (k.includes('frontend/src/')) delete require.cache[k];
  });
  const rules = require(RULES);
  const defs = new Map(rules.AUGMENTS.map(a => [a.id, a]));
  const skills = new Map((rules.SKILLS || []).concat(require(SKILL_BOOK).NEW_SKILLS || []).map(s => [s.id, s]));
  return { defs, skills };
}

function loadDecisions() {
  try { return JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch (e) { return {}; }
}

function buildPayload() {
  const proposals = loadProposals();
  const auditMap = loadAuditMap();
  const { defs, skills } = loadRulesData();
  const items = proposals.map(p => {
    const def = defs.get(p.id) || {};
    const au = auditMap.get(p.id) || {};
    const reqSkill = p.requires ? skills.get(p.requires) : null;
    return {
      ...p,
      name: def.name || p.id,
      currentVals: def.vals || p.currentVals || {},
      currentDesc: def.description || p.currentDesc || '',
      score: au.power ?? p.score,
      target: au.target ?? p.target,
      verdict: au.verdict ?? p.verdict,
      reason: au.reason ?? p.reason,
      requiresName: reqSkill ? reqSkill.name : p.requires,
    };
  });
  return { items, decisions: loadDecisions() };
}

const server = http.createServer((req, res) => {
  const send = (code, body, type = 'application/json') => {
    res.writeHead(code, { 'Content-Type': `${type}; charset=utf-8` });
    res.end(body);
  };
  if (req.method === 'GET' && req.url === '/') return send(200, fs.readFileSync(PAGE), 'text/html');
  if (req.method === 'GET' && req.url === '/api/items') {
    return send(200, JSON.stringify(buildPayload()));
  }
  if (req.method === 'POST' && req.url === '/api/decision') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 2e6) req.destroy(); });
    req.on('end', () => {
      try {
        const { id, action, text } = JSON.parse(body);
        const all = loadDecisions();
        const cleanText = String(text || '').trim();
        const cleanAction = String(action || '').trim();
        if (!cleanText && !cleanAction) delete all[id];
        else all[id] = { action: cleanAction, text: cleanText, at: new Date().toISOString() };
        fs.writeFileSync(OUT, JSON.stringify(all, null, 1) + '\n');
        send(200, JSON.stringify({ ok: true, decisions: all }));
      } catch (e) {
        send(400, JSON.stringify({ error: String(e) }));
      }
    });
    return;
  }
  send(404, '{}');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`augment-review: http://127.0.0.1:${PORT}`);
});
