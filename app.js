import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js'

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
const $ = (s) => document.querySelector(s)
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const pub = (path) => sb.storage.from('photos').getPublicUrl(path).data.publicUrl
const S = { admin: false, products: [], q: '', vid: {}, login: false, err: '', busy: {}, lb: null, open: new Set(), sort: 'new', loading: true }
let tt
const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2200) }

// resize max 1600px + WebP: foto jadi ~100-250KB
async function toWebp(file, max = 1600, quality = 0.8) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const r = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r)
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
  return new Promise((res) => c.toBlob(res, 'image/webp', quality))
}

async function load() {
  const { data } = await sb.from('products').select('id,name,variants(id,name,created_at,photos(id,path,created_at))').order('created_at', { ascending: false })
  const by = (a, b) => a.created_at.localeCompare(b.created_at)
  S.products = (data || []).map((p) => ({ ...p, variants: [...p.variants].sort(by).map((v) => ({ ...v, photos: [...v.photos].sort(by) })) }))
  const first = S.loading
  S.loading = false
  render()
  const m = first && location.hash.match(/^#p=(.+)$/)
  if (m && findP(m[1])) { S.open.add(m[1]); render(); setTimeout(() => document.getElementById('p-' + m[1])?.scrollIntoView(), 50) }
}

function curHTML(p, v) {
  const items = v.photos.map((x, i) => `<figure><img src="${pub(x.path)}" alt="${esc(p.name + ', ' + v.name)}" loading="lazy" data-act="zoom" data-p="${p.id}" data-i="${i}">${S.admin ? `<button class="x" aria-label="Hapus foto" data-act="delPhoto" data-id="${x.id}">×</button>` : ''}</figure>`).join('')
  const busy = S.busy[v.id]
  return `${S.admin ? `<label class="drop">${busy ? `Mengupload, sisa ${busy} foto` : 'Tarik foto ke sini, atau klik untuk memilih'}<input type="file" accept="image/*" multiple hidden data-up="${v.id}"></label>` : ''}
    ${v.photos.length ? `<div class="wall">${items}</div>` : '<div class="empty" style="padding:24px">Varian ini belum punya foto.</div>'}`
}

function productHTML(p) {
  const open = S.open.has(p.id)
  const cur = p.variants.find((v) => v.id === S.vid[p.id]) || p.variants[0]
  const total = p.variants.reduce((n, v) => n + v.photos.length, 0)
  const cover = p.variants.flatMap((v) => v.photos)[0]
  const body = !open ? '' : `<div class="pb">
    <div class="chips">${p.variants.map((v) => `<button class="chip${cur && cur.id === v.id ? ' on' : ''}" data-act="pick" data-p="${p.id}" data-id="${v.id}">${esc(v.name)}<small>${v.photos.length}</small></button>`).join('')}
      ${!p.variants.length && !S.admin ? '<span class="sub">Belum ada varian.</span>' : ''}</div>
    ${S.admin ? `<form class="inline" data-form="variant" data-id="${p.id}" style="margin-bottom:14px"><input name="name" placeholder="Varian baru, misal Hitam / XL" required><button class="btn main">Tambah varian</button></form>` : ''}
    ${cur ? curHTML(p, cur) : ''}
    <div class="acts"><button class="btn sm" data-act="share" data-id="${p.id}">Salin link produk</button>
      ${S.admin ? `<button class="btn sm" data-act="renameProduct" data-id="${p.id}">Ganti nama produk</button>
      ${cur ? `<button class="btn sm" data-act="renameVariant" data-id="${cur.id}">Ganti nama varian</button><button class="btn sm bad" data-act="delVariant" data-id="${cur.id}">Hapus varian</button>` : ''}
      <button class="btn sm bad" data-act="delProduct" data-id="${p.id}">Hapus produk</button>` : ''}</div></div>`
  return `<section class="product${open ? ' open' : ''}" id="p-${p.id}">
    <button class="ph" data-act="toggle" data-id="${p.id}" aria-expanded="${open}">
      ${cover ? `<img class="cov" src="${pub(cover.path)}" alt="" loading="lazy">` : '<span class="cov">📷</span>'}
      <span><span class="pn">${esc(p.name)}</span><span class="sub">${p.variants.length} varian, ${total} foto</span></span>
      <svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
    </button>${body}</section>`
}

function render() {
  $('#authbtn').textContent = S.admin ? 'Keluar' : 'Admin'
  const q = S.q.toLowerCase()
  const list = S.products.filter((p) => p.name.toLowerCase().includes(q) || p.variants.some((v) => v.name.toLowerCase().includes(q)))
  const cnt = (p) => p.variants.reduce((n, v) => n + v.photos.length, 0)
  if (S.sort === 'az') list.sort((a, b) => a.name.localeCompare(b.name))
  if (S.sort === 'foto') list.sort((a, b) => cnt(b) - cnt(a))
  const nv = S.products.reduce((n, p) => n + p.variants.length, 0), np = S.products.reduce((n, p) => n + cnt(p), 0)
  let h = ''
  if (!S.admin && S.login) h += `<form class="inline panel" data-form="login"><input type="email" name="email" placeholder="Email admin" required><input type="password" name="pw" placeholder="Password" required><button class="btn main">Masuk</button>${S.err ? `<small style="color:var(--danger);width:100%">${S.err}</small>` : ''}</form>`
  if (S.admin) h += `<div class="panel"><form class="inline" data-form="product"><input name="name" placeholder="Nama produk baru" required><button class="btn main">Tambah produk</button></form><div class="sub">Tip: tempel foto dengan Ctrl+V ke varian yang sedang terbuka.</div></div>`
  if (S.loading) return void ($('#app').innerHTML = h + '<div class="empty">Memuat…</div>')
  h += `<div class="tools"><span class="sub">${S.products.length} produk, ${nv} varian, ${np} foto</span>
    <select class="btn sm" data-sort aria-label="Urutkan"><option value="new"${S.sort === 'new' ? ' selected' : ''}>Terbaru</option><option value="az"${S.sort === 'az' ? ' selected' : ''}>Nama A-Z</option><option value="foto"${S.sort === 'foto' ? ' selected' : ''}>Foto terbanyak</option></select>
    <button class="btn sm" data-act="toggleAll">${S.open.size ? 'Tutup semua' : 'Buka semua'}</button></div>`
  h += list.map(productHTML).join('')
  if (!list.length) h += `<div class="empty">${S.q ? 'Produk atau varian tidak ditemukan.' : S.admin ? 'Belum ada produk. Tambahkan produk pertama di atas.' : 'Belum ada produk.'}</div>`
  $('#app').innerHTML = h
}

function renderLb() {
  const L = S.lb
  $('#lb').innerHTML = !L ? '' : `<div class="lb" data-act="lbclose"><img src="${L.items[L.i].src}" alt="" data-act="none"><p>${esc(L.items[L.i].cap)} (${L.i + 1}/${L.items.length})</p>
    <div class="lbbar"><button class="pill" data-act="lbcopy">Salin link</button><button class="pill" data-act="lbdl">Download</button></div>
    ${L.items.length > 1 ? '<button class="prev" data-act="lbprev" aria-label="Sebelumnya">‹</button><button class="next" data-act="lbnext" aria-label="Berikutnya">›</button>' : ''}</div>`
}
const step = (d) => { S.lb.i = (S.lb.i + d + S.lb.items.length) % S.lb.items.length; renderLb() }

async function uploadFiles(vid, list) {
  const files = [...list].filter((f) => f.type.startsWith('image/'))
  S.busy[vid] = files.length; render()
  for (const f of files) {
    const blob = await toWebp(f)
    const path = `${vid}/${crypto.randomUUID()}.webp`
    const { error } = await sb.storage.from('photos').upload(path, blob, { contentType: 'image/webp', cacheControl: '31536000' })
    if (!error) await sb.from('photos').insert({ variant_id: vid, path })
    S.busy[vid]--; render()
  }
  delete S.busy[vid]; toast('Foto tersimpan'); load()
}

const rm = async (paths) => { if (paths.length) await sb.storage.from('photos').remove(paths) }
const findP = (id) => S.products.find((p) => p.id === id)
const findV = (id) => S.products.flatMap((p) => p.variants).find((v) => v.id === id)

const copy = async (t, m) => { try { await navigator.clipboard.writeText(t); toast(m) } catch { prompt('Salin link ini:', t) } }
const rename = async (table, row, label) => {
  const n = (prompt(`Nama ${label} baru:`, row.name) || '').trim()
  if (!n || n === row.name) return
  await sb.from(table).update({ name: n }).eq('id', row.id); toast('Nama diganti'); load()
}
const acts = {
  toggle: (d) => { S.open.has(d.id) ? S.open.delete(d.id) : S.open.add(d.id); render() },
  toggleAll: () => { S.open.size ? S.open.clear() : S.products.forEach((p) => S.open.add(p.id)); render() },
  share: (d) => copy(location.origin + location.pathname + '#p=' + d.id, 'Link produk disalin'),
  renameProduct: (d) => rename('products', findP(d.id), 'produk'),
  renameVariant: (d) => rename('variants', findV(d.id), 'varian'),
  lbcopy: () => copy(S.lb.items[S.lb.i].src, 'Link foto disalin'),
  lbdl: async () => {
    const it = S.lb.items[S.lb.i]
    try {
      const b = await (await fetch(it.src)).blob(), a = document.createElement('a')
      a.href = URL.createObjectURL(b); a.download = it.cap.replace(/[^\w-]+/g, '_') + '.webp'; a.click(); URL.revokeObjectURL(a.href)
    } catch { window.open(it.src, '_blank') }
  },
  pick: (d) => { S.vid[d.p] = d.id; render() },
  zoom: (d) => {
    const p = findP(d.p), v = p.variants.find((x) => x.id === S.vid[p.id]) || p.variants[0]
    S.lb = { i: +d.i, items: v.photos.map((x) => ({ src: pub(x.path), cap: `${p.name}, ${v.name}` })) }; renderLb()
  },
  lbclose: () => { S.lb = null; renderLb() },
  lbprev: () => step(-1), lbnext: () => step(1), none: () => {},
  delPhoto: async (d) => {
    const ph = S.products.flatMap((p) => p.variants).flatMap((v) => v.photos).find((x) => x.id === d.id)
    await rm([ph.path]); await sb.from('photos').delete().eq('id', d.id); toast('Foto dihapus'); load()
  },
  delVariant: async (d) => {
    const v = findV(d.id)
    if (!confirm(`Hapus varian "${v.name}" beserta fotonya?`)) return
    await rm(v.photos.map((x) => x.path)); await sb.from('variants').delete().eq('id', v.id); load()
  },
  delProduct: async (d) => {
    const p = findP(d.id)
    if (!confirm(`Hapus produk "${p.name}" beserta semua varian dan fotonya?`)) return
    await rm(p.variants.flatMap((v) => v.photos.map((x) => x.path))); await sb.from('products').delete().eq('id', p.id); load()
  },
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]')
  if (el && acts[el.dataset.act]) { e.stopPropagation(); acts[el.dataset.act](el.dataset) }
})
document.addEventListener('submit', async (e) => {
  const f = e.target, kind = f.dataset.form
  if (!kind) return
  e.preventDefault()
  const d = new FormData(f), name = (d.get('name') || '').trim()
  if (kind === 'product') { await sb.from('products').insert({ name }); load() }
  if (kind === 'variant') { await sb.from('variants').insert({ product_id: f.dataset.id, name }); load() }
  if (kind === 'login') {
    const { error } = await sb.auth.signInWithPassword({ email: d.get('email'), password: d.get('pw') })
    S.err = error ? 'Email atau password salah.' : ''; render()
  }
})
document.addEventListener('change', (e) => { if (e.target.dataset.up) uploadFiles(e.target.dataset.up, e.target.files) })
document.addEventListener('dragover', (e) => { const z = e.target.closest('.drop'); if (z) { e.preventDefault(); z.classList.add('over') } })
document.addEventListener('dragleave', (e) => { const z = e.target.closest('.drop'); if (z) z.classList.remove('over') })
document.addEventListener('drop', (e) => {
  const z = e.target.closest('.drop')
  if (z) { e.preventDefault(); uploadFiles(z.querySelector('input').dataset.up, e.dataTransfer.files) }
})
document.addEventListener('change', (e) => { if (e.target.dataset.sort !== undefined) { S.sort = e.target.value; render() } })
document.addEventListener('paste', (e) => {
  if (!S.admin || S.open.size !== 1) return
  const p = findP([...S.open][0]), v = p && (p.variants.find((x) => x.id === S.vid[p.id]) || p.variants[0])
  if (v && e.clipboardData.files.length) uploadFiles(v.id, e.clipboardData.files)
})
let sx = 0
document.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX }, { passive: true })
document.addEventListener('touchend', (e) => { if (S.lb) { const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 60) step(d < 0 ? 1 : -1) } })
document.addEventListener('keydown', (e) => {
  if (!S.lb) return
  if (e.key === 'Escape') acts.lbclose()
  if (e.key === 'ArrowRight') step(1)
  if (e.key === 'ArrowLeft') step(-1)
})
$('#q').addEventListener('input', (e) => { S.q = e.target.value; render() })
$('#authbtn').addEventListener('click', () => { if (S.admin) sb.auth.signOut(); else { S.login = !S.login; render() } })

sb.auth.getSession().then(({ data }) => { S.admin = !!data.session; render() })
sb.auth.onAuthStateChange((_, s) => { S.admin = !!s; render() })
load()
