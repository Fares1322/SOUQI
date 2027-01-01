import { load, errorText } from './firebase.js';
import { SECTIONS } from './taxonomy.js';
const $=id=>document.getElementById(id);
let cats=[],products=[],shown=[],stores=[],fb,turn=0;
const fallback=Object.entries(SECTIONS).map(([id,[name]])=>({id,name,parentId:''}));
function el(tag,text,cls){const n=document.createElement(tag);n.textContent=text||'';if(cls)n.className=cls;return n;}
const names=id=>{const c=cats.find(x=>x.id===id);return c?[c.name,c.nameFr,c.nameEn].join(' '):'';};
const link=(c,on)=>{const a=el('a',c.name,on?'on':'');a.href='#'+c.id;return a;};
function drawStores(){const host=$('home-stores');if(!host)return;const active=stores.filter(s=>s.name&&s.wilaya).slice(0,8);host.replaceChildren(...active.map(s=>{const a=el('a','store-card');a.href='store.html?id='+encodeURIComponent(s.id);a.append(el('span','S','store-mark'),el('h3',s.name),el('p',s.wilaya),el('b','زيارة المتجر ←'));return a;}));$('stores-empty').hidden=active.length>0;}
function render(){
 const id=location.hash.slice(1),q=$('q').value.trim().toLowerCase(),all=cats.some(c=>!c.parentId)?cats:[...fallback,...cats],cur=all.find(c=>c.id===id),subs=all.filter(c=>(c.parentId||'')===id);
 const list=q?all.filter(c=>names(c.id).toLowerCase().includes(q)).slice(0,12):subs.length?subs:all.filter(c=>c.parentId===cur?.parentId);
 const back=cur?[link({id:cur.parentId||'',name:'رجوع'})]:[];
 $('cats').replaceChildren(...back,...list.map(c=>link(c,c.id===id)));const where=$('where');if(where)where.textContent=cur?.name||'المنتجات';
 const found=(id?shown:products).filter(p=>[p.name,names(p.mainCategory),names(p.categoryId),names(p.subcategoryId)].join(' ').toLowerCase().includes(q));
 $('products').replaceChildren(...found.map(p=>{const card=el('article');if(p.images?.[0]){const i=el('img');i.src=p.images[0];i.alt=p.name;i.loading='lazy';card.append(i);}const more=el('a','التفاصيل والطلب');more.href='product.html?id='+encodeURIComponent(p.id);const shop=stores.find(s=>s.id===p.sellerId);card.append(el('h3',p.name),el('b',p.price+' دج'));if(shop){const store=el('a',shop.name+' · '+shop.wilaya);store.href='store.html?id='+encodeURIComponent(shop.id);store.className='product-store-link';card.append(store);}card.append(el('br'),more);return card;}));
 $('empty').hidden=found.length>0;
}
const get=async(col,...w)=>(await fb.F.getDocs(fb.F.query(fb.F.collection(fb.db,col),...w))).docs.map(d=>({id:d.id,...d.data()}));
const approved=(...w)=>get('products',fb.F.where('status','==','approved'),...w,fb.F.limit(16));
async function go(){const id=location.hash.slice(1),now=++turn;shown=[];render();if(!id||!fb)return;try{const found=(await Promise.all(['mainCategory','categoryId','subcategoryId'].map(k=>approved(fb.F.where(k,'==',id))))).flat();if(now===turn){shown=[...new Map(found.map(p=>[p.id,p])).values()];render();}}catch(e){console.error(e);$('note').textContent=errorText(e);}}
addEventListener('hashchange',go);$('q').addEventListener('input',render);render();
try{fb=await load();cats=(await get('categories',fb.F.where('active','==',true))).sort((a,b)=>(a.order||0)-(b.order||0));products=await approved();try{stores=await get('publicStores');drawStores();}catch(e){console.error('Public stores unavailable',e);if($('note'))$('note').textContent='تعذر تحميل المتاجر حالياً.';}await go();}catch(e){console.error(e);$('note').textContent=errorText(e);}
