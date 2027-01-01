import { $, guard } from './common.js';
guard('seller',async({me})=>{$('app').hidden=false;$('state').textContent=me.status==='active'?'متجرك جاهز للإدارة.':'حسابك قيد المراجعة أو موقوف.';});