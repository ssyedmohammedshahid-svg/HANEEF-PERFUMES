try { require('dotenv').config(); } catch (e) { /* dotenv optional: env vars can come from the host */ }
const express = require('express'), crypto = require('crypto'), fs = require('fs'), path = require('path');
const Razorpay = require('razorpay');
const { RAZORPAY_KEY_ID: KEY, RAZORPAY_KEY_SECRET: SECRET, RAZORPAY_WEBHOOK_SECRET: WH, ADMIN_KEY,
        WA_TOKEN, WA_PHONE_ID, WA_TO, WA_TEMPLATE, PORT = 3000 } = process.env;
const rz = KEY && SECRET ? new Razorpay({ key_id: KEY, key_secret: SECRET }) : null;

/* Products live in ONE place: public/products.json (edit prices there; base price in rupees).
   The browser reads the same file, and the server re-reads it so prices can never disagree. */
const PRODUCTS_FILE = path.join(__dirname, 'public', 'products.json');
const getProducts = () => JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf8'));
try { getProducts(); } catch (e) { console.error('Cannot read public/products.json:', e.message); process.exit(1); }

const FILE = path.join(__dirname, 'orders.json');
const load = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return []; } };
const save = o => { const tmp = FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(o, null, 2)); fs.renameSync(tmp, FILE); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const digits = s => String(s).replace(/\D/g, '').length;
const safeEqual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '50kb', verify: (req, res, buf) => { req.raw = buf; } }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/products', (req, res) => res.json(getProducts()));

/* 1. customer taps Pay: server computes unit price from product + selected size */
app.post('/api/create-order', async (req, res) => {
  try {
    const b = req.body || {}, bc = b.customer || {};
    const p = getProducts().find(x => x.id === Number(b.productId)), q = Math.floor(Number(b.qty));
    const c = { name: clean(bc.name, 80), phone: clean(bc.phone, 20), alt: clean(bc.alt, 20), address: clean(bc.address, 500) };
    if (!p || !(q >= 1 && q <= 99) || c.name.length < 2 || digits(c.phone) < 10 || digits(c.phone) > 15 || c.address.length < 5)
      return res.status(400).json({ error: 'Invalid order' });

    const sizes = p.sizes || [['Standard', 1]];
    const variant = sizes.find(s => s[0] === b.size) || sizes[0];
    const unitPrice = Math.round(p.price * variant[1]);
    const itemLabel = `${p.name} (${variant[0]})`;

    if (b.method === 'cod') {
      const cod = { orderId: 'COD' + Date.now() + crypto.randomBytes(2).toString('hex'), method: 'cod', product: itemLabel, qty: q,
        amount: unitPrice * q, status: 'cod', customer: c, created: new Date().toISOString() };
      const list = load(); list.push(cod); save(list);
      await notifyAdmin(cod);
      return res.json({ cod: true, orderId: cod.orderId });
    }
    if (!rz) return res.status(500).json({ error: 'Online payment is not configured yet. Please choose Cash on delivery.' });
    const amount = unitPrice * q * 100;
    const o = await rz.orders.create({ amount, currency: 'INR', receipt: 'hp_' + Date.now(),
      notes: { product: itemLabel, qty: String(q), name: c.name, phone: c.phone } });
    const orders = load();
    orders.push({ orderId: o.id, product: itemLabel, qty: q, amount: amount / 100, method: 'online', status: 'created',
      customer: c, created: new Date().toISOString() });
    save(orders);
    res.json({ key: KEY, orderId: o.id, amount });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Could not start payment' }); }
});

/* 2. mark paid (safe to call twice: verify + webhook may both arrive) and tell the admin */
async function markPaid(orderId, paymentId) {
  const orders = load(), o = orders.find(x => x.orderId === orderId);
  if (!o || o.status === 'paid') return;
  o.status = 'paid'; o.paymentId = paymentId; o.paid = new Date().toISOString();
  save(orders);
  await notifyAdmin(o);
}

/* 3a. browser confirms payment */
app.post('/api/verify', async (req, res) => {
  try {
    const { razorpay_order_id: oid, razorpay_payment_id: pid, razorpay_signature: sig } = req.body || {};
    /* never verify against an empty secret: that would let anyone forge a "paid" signature */
    if (!SECRET || typeof oid !== 'string' || typeof pid !== 'string' || typeof sig !== 'string') return res.status(400).json({ ok: false });
    const good = crypto.createHmac('sha256', SECRET).update(oid + '|' + pid).digest('hex');
    if (!safeEqual(sig, good)) return res.status(400).json({ ok: false });
    await markPaid(oid, pid);
    res.json({ ok: true });
  } catch (e) { console.error(e); res.status(500).json({ ok: false }); }
});

/* 3b. Razorpay webhook */
app.post('/api/webhook', async (req, res) => {
  try {
    if (!WH) return res.sendStatus(503);               /* secret not configured: refuse instead of trusting a blank-key signature */
    const good = crypto.createHmac('sha256', WH).update(req.raw || '').digest('hex');
    if (!safeEqual(req.get('x-razorpay-signature') || '', good)) return res.sendStatus(400);
    const e = req.body || {}, ent = e.payload && e.payload.payment && e.payload.payment.entity;
    if (e.event === 'payment.captured' && ent) await markPaid(ent.order_id, ent.id);
    res.sendStatus(200);
  } catch (e) { console.error(e); res.sendStatus(500); }
});

/* admin WhatsApp alert */
async function notifyAdmin(o) {
  const c = o.customer;
  const text = `${o.method === 'cod' ? 'COD ORDER (collect on delivery)' : 'PAID'} Rs ${o.amount} | ${o.product} x ${o.qty} | ${c.name} | ${c.phone}` +
    `${c.alt ? ' / ' + c.alt : ''} | ${c.address}${o.paymentId ? ' | Payment ' + o.paymentId : ''}`;
  console.log('NEW ORDER:', text);
  if (!(WA_TOKEN && WA_PHONE_ID && WA_TO && WA_TEMPLATE)) return;
  try {
    /* WhatsApp template parameters cannot contain newlines/tabs, so flatten whitespace */
    const r = await fetch(`https://graph.facebook.com/v20.0/${WA_PHONE_ID}/messages`, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + WA_TOKEN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: WA_TO, type: 'template',
        template: { name: WA_TEMPLATE, language: { code: 'en' },
          components: [{ type: 'body', parameters: [{ type: 'text', text: text.replace(/\s+/g, ' ').slice(0, 1000) }] }] } })
    });
    if (!r.ok) console.error('WhatsApp notify failed', r.status, await r.text());
  } catch (e) { console.error('WhatsApp notify failed', e.message); }
}

/* admin page: http://localhost:3000/admin?key=YOUR_ADMIN_KEY */
app.get('/admin', (req, res) => {
  res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });   /* keep customer data out of caches/search */
  const key = typeof req.query.key === 'string' ? req.query.key : '';
  if (!ADMIN_KEY || !safeEqual(key, ADMIN_KEY)) {
    return res.status(401).send(`<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Admin Login – Haneef Perfumes</title><link rel="stylesheet" href="/style.css">
    <style>body{background:var(--bg);color:var(--ink);font:16px system-ui;display:grid;place-items:center;min-height:100vh;margin:0}
    form{background:var(--panel);border:1px solid var(--line);padding:28px;border-radius:12px;display:grid;gap:12px;width:min(92vw,360px)}
    input{padding:10px 12px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:inherit}</style>
    <form method="GET" action="/admin"><h2 style="margin:0;color:var(--gold2)">Admin Orders</h2>
    <input type="password" name="key" placeholder="Enter ADMIN_KEY" required>
    <button class="btn" type="submit">Open Dashboard</button><a href="/index.html" style="color:var(--muted);font-size:14px;text-align:center">Back to Storefront</a></form>`);
  }
  const all = load().reverse();
  /* only count orders that are real: paid online or COD (not abandoned "created" checkouts) */
  const real = all.filter(o => o.status === 'paid' || o.status === 'cod');
  const totalRev = real.reduce((s, o) => s + (Number(o.amount) || 0), 0);
  const rows = all.map(o => { const c = o.customer || {};
    return `<tr><td>${esc((o.paid || o.created || '').slice(0, 16).replace('T', ' '))}</td>
    <td>${esc(o.method || 'online')} / ${esc(o.status)}</td><td>${esc(o.product)} x ${esc(o.qty)}</td><td>Rs ${esc(o.amount)}</td>
    <td>${esc(c.name)}</td><td>${esc(c.phone)}<br>${esc(c.alt)}</td><td>${esc(c.address)}</td></tr>`; }).join('');
  res.send(`<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Orders Admin – Haneef Perfumes</title><link rel="stylesheet" href="/style.css">
  <style>body{background:var(--bg);color:var(--ink);font:15px system-ui;margin:0;padding:24px}
  .top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:20px}
  h1{color:var(--gold2);margin:0} .stats{display:flex;flex-wrap:wrap;gap:16px;margin-bottom:18px}
  .card{background:var(--panel);border:1px solid var(--line);padding:14px 20px;border-radius:10px}
  table{border-collapse:collapse;width:100%;background:var(--panel)}
  td,th{border:1px solid var(--line);padding:10px;text-align:left;vertical-align:top}th{background:#1e1810;color:var(--gold2)}</style>
  <div class="top"><div style="display:flex;align-items:center;gap:12px"><button type="button" class="sb-toggle">&#9776; Pages</button><h1>Orders Dashboard</h1></div></div>
  <div class="stats"><div class="card">Total Orders: <strong>${real.length}</strong></div><div class="card">Total Order Value: <strong>Rs ${totalRev.toLocaleString('en-IN')}</strong></div>
  <div class="card">Unpaid / abandoned checkouts: <strong>${all.length - real.length}</strong></div></div>
  <div style="overflow-x:auto"><table><tr><th>Time</th><th>Status</th><th>Item</th><th>Amount</th><th>Name</th><th>Phone</th><th>Address</th></tr>${rows}</table></div>
  <script src="/shared.js"></script>`);
});

/* unknown API routes -> JSON 404; bad JSON bodies -> JSON 400 */
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  console.error(err); res.status(500).json({ error: 'Server error' });
});

app.listen(PORT, () => console.log('Shop running at http://localhost:' + PORT + '/index.html'));
