import { $,el,say,fail,on,guard } from './common.js';
import { WILAYAS } from './wilayas.js';
const AR={new:'جديد',review:'قيد المراجعة',processing:'قيد المعالجة',confirmed:'مؤكد',preparing:'قيد التجهيز',shipped:'تم الشحن',delivered:'تم التسليم',failed:'تعذر التسليم',returned:'مرتجع',cancelled:'ملغي'};
const NEXT={new:['confirmed','cancelled'],review:['confirmed','cancelled'],processing:['confirmed','cancelled'],confirmed:['shipped','cancelled'],preparing:['shipped','cancelled'],shipped:['delivered','failed'],failed:['returned'],delivered:[],cancelled:[],returned:[]};
guard(['customer','seller','admin'],async({F,db,user,me,all})=>{
 $('app').hidden=false;
 const isSeller=me.role==='seller';
 const dialog=$('rates-dialog');
 $('open-rates')?.addEventListener('click',()=>dialog.showModal());
 $('close-rates')?.addEventListener('click',()=>dialog.close());
 dialog?.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
 async function move(o,status){
  const next=me.role==='customer'?(o.status==='new'?['cancelled']:[]):(NEXT[o.status]||[]);
  if(!next.includes(status))throw Error('لا يمكن نقل الطلب إلى هذه الحالة.');
  const at=F.serverTimestamp(),b=F.writeBatch(db),data={status};
  data['history.'+status]={by:user.uid,at};
  if(status==='shipped'){
   const carrier=$('carrier-'+o.id)?.value.trim()||'',tracking=$('track-'+o.id)?.value.trim()||'',url=$('url-'+o.id)?.value.trim()||'';
   if(isSeller&&(!carrier||!tracking))return say('أدخل شركة التوصيل ورقم التتبع قبل تأكيد الشحن.');
   if(url&&!/^https:\/\//i.test(url))return say('رابط التتبع يجب أن يبدأ بـ https://');
   if(carrier)Object.assign(data,{carrierName:carrier});
   if(tracking)Object.assign(data,{tracking});
   if(url)Object.assign(data,{trackingUrl:url});
  }
  b.update(F.doc(db,'orders',o.id),data);
  if(status==='cancelled'||status==='returned'){
   const vr=F.doc(db,'productVariants',o.variantId),v=(await F.getDoc(vr)).data(),id=o.id+'_r';
   if(!v)throw Error('تعذر العثور على مخزون المنتج لإرجاع الكمية.');
   b.update(vr,{stock:v.stock+o.qty,lastLogId:id});
   b.set(F.doc(db,'inventoryLogs',id),{sellerId:o.sellerId,actorId:user.uid,productId:o.productId,variantId:o.variantId,size:v.size,color:v.color,colorHex:v.colorHex||'#777777',before:v.stock,after:v.stock+o.qty,type:'restock',reason:AR[status],at});
  }
  await b.commit();say(status==='delivered'?'تم تسجيل التسليم وإغلاق الطلب.':'تم تحديث حالة الطلب.');await draw();
 }
 async function draw(){
  const where=me.role==='admin'?[]:[F.where(me.role==='customer'?'customerId':'sellerId','==',user.uid)];
  const orders=(await all('orders',...where)).sort((a,b)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0));
  $('list').replaceChildren(...orders.map(o=>{
   const li=el('li',null,{className:'order-record'});
   const top=el('div',null,{className:'order-record-top'});
   top.append(el('b','SQ-'+o.id.slice(0,8)),el('span',AR[o.status]||o.status,{className:'order-status status-'+o.status}));
   li.append(top,el('p',o.label+' × '+o.qty+'. المنتج '+o.price*o.qty+'، التوصيل '+o.shipping+'، المجموع '+o.total+' دج',{className:'order-product-line'}),el('p',o.fullName+'، '+o.phone+'، '+o.wilaya+'، '+o.commune+'، '+o.address+' ('+(o.delivery==='home'?'المنزل':'المكتب')+')'));
   if(o.tracking){li.append(el('p','شركة التوصيل: '+(o.carrierName||'غير محددة')+' — التتبع: '+(o.tracking||'')));if(o.trackingUrl)li.append(el('a','فتح رابط التتبع',{href:o.trackingUrl,target:'_blank',rel:'noopener'}));}
   const next=me.role==='customer'?(o.status==='new'?['cancelled']:[]):(NEXT[o.status]||[]);
   if(next.includes('shipped')&&isSeller)li.append(el('div',null,{className:'tracking-fields'}),);
   if(next.includes('shipped')&&isSeller){const fields=li.querySelector('.tracking-fields');fields.append(el('input',null,{id:'carrier-'+o.id,placeholder:'شركة التوصيل',maxLength:60}),el('input',null,{id:'track-'+o.id,placeholder:'رقم التتبع',maxLength:100}),el('input',null,{id:'url-'+o.id,placeholder:'رابط التتبع (اختياري)',type:'url'}));}
   if(next.length){const actions=el('div',null,{className:'order-actions'});for(const s of next){const btn=el('button',AR[s],{type:'button',className:s==='delivered'?'complete-order':'',onclick:()=>{btn.disabled=true;move(o,s).catch(e=>{fail(e);btn.disabled=false;});}});actions.append(btn);}li.append(actions);}
   else if(o.status==='delivered')li.append(el('p','✓ تم التسليم — الطلب مغلق',{className:'order-closed'}));
   return li;
  }));
  if(!orders.length)$('list').append(el('li','لا توجد طلبات بعد.'));
 }
 if(isSeller){
  const f=$('rates'),ref=F.doc(db,'shipping',user.uid);$('rates-card').hidden=false;
  let rates=(await F.getDoc(ref)).data()||{wilayas:{}};
  f.wilaya.append(...WILAYAS.map(w=>el('option',w,{value:w})));
  const fill=()=>{const r=f.wilaya.value?(rates.wilayas?.[f.wilaya.value]||{}):rates;f.home.value=r.home??'';f.office.value=r.office??'';f.carrierName.value=rates.carrierName||'';f.carrierMode.value=rates.carrierMode||'manual';};
  f.wilaya.onchange=fill;fill();
  on(f,async()=>{
   const w=f.wilaya.value,home=f.home.value===''?null:Number(f.home.value),office=f.office.value===''?null:Number(f.office.value);
   if(home===null&&office===null)throw Error('أدخل سعراً واحداً على الأقل.');
   if((home!==null&&(!Number.isInteger(home)||home<0))||(office!==null&&(!Number.isInteger(office)||office<0)))throw Error('السعر يجب أن يكون رقماً صحيحاً غير سالب.');
   if(w){rates.wilayas=rates.wilayas||{};rates.wilayas[w]={...(rates.wilayas[w]||{}),...(home===null?{}:{home}),...(office===null?{}:{office})};}
   else{if(home!==null)rates.home=home;else delete rates.home;if(office!==null)rates.office=office;else delete rates.office;}
   rates.carrierName=f.carrierName.value.trim();rates.carrierMode=f.carrierMode.value;
   await F.setDoc(ref,rates);say('تم حفظ إعدادات التوصيل.');fill();dialog.close();
  });
 }
 await draw();
});