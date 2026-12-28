import { $, el, on, say, fail, guard } from './common.js';
import { TREE, SECTIONS } from './taxonomy.js';
guard('admin', async ({ F, db, user, all }) => {
  $('app').hidden = false;
  let cats = [], products = [];
  const f = $('cat'), ref = id => F.doc(db,'categories',id);
  const log = (b, action, target) => b.set(F.doc(F.collection(db,'adminLogs')), { actorId:user.uid, action, target, at:F.serverTimestamp() });
  const kids = id => cats.filter(c => (c.parentId || '') === id).sort((a,b) => a.order - b.order);
  const linked = id => products.filter(p => [p.mainCategory,p.categoryId,p.subcategoryId].includes(id)).length;
  const level = id => { const c = cats.find(x => x.id === id); return c ? 1 + level(c.parentId) : 0; };
  async function commit(action, id, work) { const b = F.writeBatch(db); work(b); log(b, action, `categories/${id}`); await b.commit(); await refresh(); }
  function sure(text, work) {
    let armed = false; const b = el('button', text, { type:'button' });
    b.onclick = () => { if (!armed) { armed = true; b.textContent = `تأكيد: ${text}`; return; } work().catch(fail); };
    return b;
  }
  function node(c) {
    const d = el('details', null, { open: open.has(c.id) }); d.ontoggle = () => d.open ? open.add(c.id) : open.delete(c.id);
    const edit = el('button','تعديل',{ type:'button', onclick: () => {
      for (const k of ['name','nameFr','nameEn','description','order']) f[k].value = c[k] ?? '';
      f.cid.value = c.id; f.parent.value = c.parentId || ''; f.scrollIntoView(); } });
    d.append(el('summary', `${c.name} (${linked(c.id)} منتج)${c.active ? '' : ' [متوقف]'}`), edit,
      sure(c.active ? 'إيقاف' : 'تشغيل', () => commit('toggle', c.id, b => b.update(ref(c.id), { active:!c.active, updatedAt:F.serverTimestamp() }))),
      sure('حذف', async () => { if (linked(c.id) || kids(c.id).length) return say('عالج المنتجات والتصنيفات التابعة أولاً.'); await commit('delete', c.id, b => b.delete(ref(c.id))); }),
      ...kids(c.id).map(node));
    return d;
  }
  const open = new Set();
  function draw() {
    const q = $('q').value.trim().toLowerCase();
    $('tree').replaceChildren(...(q ? cats.filter(c => [c.name,c.nameFr,c.nameEn].join(' ').toLowerCase().includes(q)) : kids('')).map(node));
  }
  async function refresh() {
    [cats, products] = await Promise.all([all('categories'), all('products')]);
    const keep = f.parent.value;
    f.parent.replaceChildren(el('option','قسم رئيسي جديد',{ value:'' }), ...cats.filter(c => level(c.id) < 3).map(c => el('option', `${level(c.id) === 2 ? '— ' : ''}${c.name}`, { value:c.id })));
    f.parent.value = keep; draw();
  }
  $('q').oninput = draw;
  on(f, async () => {
    const old = cats.find(c => c.id === f.cid.value), parentId = f.parent.value;
    if (old && (old.parentId || '') !== parentId && (linked(old.id) || level(parentId) !== level(old.parentId))) throw new Error('move');
    const id = old?.id || F.doc(F.collection(db,'categories')).id;
    const data = { name:f.name.value.trim(), nameFr:f.nameFr.value.trim(), nameEn:f.nameEn.value.trim(), description:f.description.value.trim(), parentId, order:Number(f.order.value), updatedAt:F.serverTimestamp() };
    await commit(old ? 'update' : 'create', id, b => old ? b.update(ref(id), data) : b.set(ref(id), { ...data, active:true, createdAt:F.serverTimestamp() }));
    f.reset(); f.cid.value = '';
  });
  // يضيف الناقص فقط: لا يعدل ولا يحذف
  $('seed').onclick = async () => {
    $('seed').disabled = true;
    try {
      await refresh();
      const b = F.writeBatch(db); let added = 0;
      const ensure = (id, parentId, name, nameFr, nameEn, order) => {
        const found = cats.find(c => c.id === id || ((c.parentId || '') === parentId && c.name === name));
        if (found) return found.id;
        b.set(ref(id), { name, nameFr, nameEn, description:'', parentId, order, active:true, createdAt:F.serverTimestamp(), updatedAt:F.serverTimestamp() }); added++; return id;
      };
      Object.entries(TREE).forEach(([sec, text], s) => {
        const root = ensure(sec, '', ...SECTIONS[sec], s + 1);
        text.split('\n').forEach((line, i) => {
          const [head, subs] = line.split(':'), cat = ensure(`${sec}-${i+1}`, root, ...head.split('|'), i + 1);
          subs.split(';').forEach((n, j) => ensure(`${sec}-${i+1}-${j+1}`, cat, n, '', '', j + 1));
        });
      });
      if (added) { log(b, 'seed', 'categories'); await b.commit(); }
      await refresh(); say(`أضيف ${added} عنصر.`);
    } catch (e) { fail(e); }
    $('seed').disabled = false;
  };
  await refresh();
});
