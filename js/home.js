import { load, errorText } from './firebase.js';
const MAIN = [['women','الملابس النسائية'],['men','الملابس الرجالية'],['kids','ملابس الأطفال'],['women-acc','الإكسسوارات النسائية'],['men-acc','الإكسسوارات الرجالية']];
const $ = id => document.getElementById(id);
let cats = MAIN.map(([id,name]) => ({id,name})), products = [];
function el(tag, text, cls) { const n = document.createElement(tag); n.textContent = text || ''; if (cls) n.className = cls; return n; }
function render() {
  const cat = location.hash.slice(1), q = $('q').value.trim();
  $('cats').replaceChildren(...cats.filter(c => !c.parentId).map(c => {
    const a = el('a', c.name, c.id === cat ? 'on' : ''); a.href = '#' + (c.id === cat ? '' : c.id); return a; }));
  const list = products.filter(p => (!cat || p.mainCategory === cat) && String(p.name).includes(q));
  $('products').replaceChildren(...list.map(p => {
    const card = el('article');
    if (p.images?.[0]) { const i = el('img'); i.src = p.images[0]; i.alt = p.name; i.loading = 'lazy'; card.append(i); }
    card.append(el('h3', p.name), el('b', `${p.price} دج`)); return card; }));
  $('empty').hidden = list.length > 0;
}
addEventListener('hashchange', render); $('q').addEventListener('input', render); render();
try {
  const { F, db } = await load();
  const get = async (name, ...c) => (await F.getDocs(F.query(F.collection(db, name), ...c))).docs.map(d => ({ id: d.id, ...d.data() }));
  const found = await get('categories', F.where('active','==',true));
  found.sort((a,b) => a.order - b.order);
  cats = [...(found.some(c => !c.parentId) ? [] : cats), ...found];
  products = await get('products', F.where('status','==','approved'), F.limit(16));
  render();
} catch (e) { console.error(e); $('note').textContent = errorText(e); }
