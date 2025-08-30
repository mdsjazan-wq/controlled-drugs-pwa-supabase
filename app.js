
const $ = s => document.querySelector(s); const $$ = s => Array.from(document.querySelectorAll(s));
const CFG = window.CD_CONFIG || { USE_SUPABASE:false };
let sb = null; if (CFG.USE_SUPABASE && window.supabase) { sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY); }
function today(){ const d=new Date();const m=(''+(d.getMonth()+1)).padStart(2,'0');const day=(''+d.getDate()).padStart(2,'0'); return `${d.getFullYear()}-${m}-${day}`; }
function fmt(n){ return Number(n).toLocaleString('ar-EG'); }
let items=[], centers=[], receipts=[], issues=[], returnsArr=[];

async function loadAll(){
  if(!CFG.USE_SUPABASE || !sb){ throw new Error('Supabase غير مفعّل. فعّل USE_SUPABASE وأدخل المفاتيح في config.js'); }
  const i = await sb.from('items').select('*').order('id');
  const c = await sb.from('centers').select('*').order('id');
  const r = await sb.from('receipts').select('*').order('happened_at');
  const s = await sb.from('issues').select('*').order('happened_at');
  const t = await sb.from('returns').select('*').order('happened_at');
  if(i.error||c.error||r.error||s.error||t.error){ console.error(i.error||c.error||r.error||s.error||t.error); throw new Error('فشل تحميل البيانات من Supabase'); }
  items=i.data; centers=c.data; receipts=r.data; issues=s.data; returnsArr=t.data;
}
async function insertReceipt(itemId, qty, date){ const { error } = await sb.from('receipts').insert({ item_id:itemId, qty:Number(qty), happened_at: date }); if(error) throw error; }
async function insertIssue(itemId, centerId, qty, date){ const { error } = await sb.from('issues').insert({ item_id:itemId, center_id:centerId, qty:Number(qty), happened_at: date }); if(error) throw error; }
async function insertReturn(itemId, centerId, qty, status, date){ const { error } = await sb.from('returns').insert({ item_id:itemId, center_id:centerId, qty:Number(qty), status, happened_at: date }); if(error) throw error; }

function computeWarehouseStock(itemId){
  const item = items.find(x=>x.id===itemId); const base=item?.initial||0;
  const rec = receipts.filter(r=>r.item_id===itemId).reduce((a,b)=>a+Number(b.qty),0);
  const iss = issues.filter(i=>i.item_id===itemId).reduce((a,b)=>a+Number(b.qty),0);
  return base + rec - iss;
}
function computeCenterStock(centerId, itemId){
  const iss = issues.filter(i=>i.center_id===centerId && i.item_id===itemId).reduce((a,b)=>a+Number(b.qty),0);
  const ret = returnsArr.filter(r=>r.center_id===centerId && r.item_id===itemId).reduce((a,b)=>a+Number(b.qty),0);
  return iss - ret;
}
function computeReturnTotals(itemId, status){ return returnsArr.filter(r=>r.item_id===itemId && r.status===status).reduce((a,b)=>a+Number(b.qty),0); }

function bindNav(){
  $$('.nav button').forEach(b=>b.addEventListener('click', async ()=>{
    $$('.nav button').forEach(x=>x.classList.remove('active')); b.classList.add('active');
    const tab=b.getAttribute('data-tab'); $$('.tab').forEach(s=>s.hidden=true); $('#tab-'+tab).hidden=false;
    if(tab==='dashboard') renderDashboard(); if(tab==='issue') renderIssue(); if(tab==='receive') renderReceive(); if(tab==='returns') renderReturns(); if(tab==='reports') renderReports(); if(tab==='settings') renderSettings();
  }));
}

function renderDashboard(){
  const kpi=$('#kpi-cards'); kpi.innerHTML='';
  const totalWarehouse = items.reduce((a,it)=>a+computeWarehouseStock(it.id),0);
  const totalCenters = centers.reduce((a,c)=>a + items.reduce((x,it)=>x+computeCenterStock(c.id,it.id),0), 0);
  const totalEmpty = items.reduce((a,it)=>a+computeReturnTotals(it.id,'empty'),0);
  const totalExpired = items.reduce((a,it)=>a+computeReturnTotals(it.id,'expired'),0);
  [{title:'إجمالي رصيد المستودع',val:fmt(totalWarehouse)},{title:'إجمالي أرصدة المراكز',val:fmt(totalCenters)},{title:'رجيع فارغ (إجمالي)',val:fmt(totalEmpty)},{title:'رجيع منتهي (إجمالي)',val:fmt(totalExpired)}].forEach(c=>{const d=document.createElement('div');d.className='kpi';d.innerHTML=`<h3>${c.title}</h3><div class="val">${c.val}</div>`;kpi.appendChild(d);});
  const wtbody=$('#warehouse-table tbody'); wtbody.innerHTML=''; items.forEach(it=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${it.name}</td><td><strong>${fmt(computeWarehouseStock(it.id))}</strong></td><td>${fmt(computeReturnTotals(it.id,'empty'))}</td><td>${fmt(computeReturnTotals(it.id,'expired'))}</td>`; wtbody.appendChild(tr); });
  const ctbody=$('#centers-table tbody'); ctbody.innerHTML=''; centers.forEach(c=>{ items.forEach(it=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${c.name}</td><td>${it.name}</td><td>${fmt(computeCenterStock(c.id,it.id))}</td>`; ctbody.appendChild(tr); }); });
}

function renderIssue(){ const sc=$('#issue-center'); sc.innerHTML=''; centers.forEach(c=>{const o=document.createElement('option');o.value=c.id;o.textContent=c.name;sc.appendChild(o);}); const si=$('#issue-item'); si.innerHTML=''; items.forEach(it=>{const o=document.createElement('option');o.value=it.id;o.textContent=it.name;si.appendChild(o);}); $('#issue-date').value=today(); }
function renderReceive(){ const si=$('#receive-item'); si.innerHTML=''; items.forEach(it=>{const o=document.createElement('option');o.value=it.id;o.textContent=it.name;si.appendChild(o);}); $('#receive-date').value=today(); }
function renderReturns(){ const sc=$('#return-center'); sc.innerHTML=''; centers.forEach(c=>{const o=document.createElement('option');o.value=c.id;o.textContent=c.name;sc.appendChild(o);}); const si=$('#return-item'); si.innerHTML=''; items.forEach(it=>{const o=document.createElement('option');o.value=it.id;o.textContent=it.name;si.appendChild(o);}); $('#return-date').value=today(); }
function renderReports(){ const sel=$('#log-item'); sel.innerHTML=''; items.forEach(it=>{const o=document.createElement('option');o.value=it.id;o.textContent=it.name;sel.appendChild(o);}); sel.onchange=renderLogTable; renderLogTable(); const tbody=$('#returns-table tbody'); tbody.innerHTML=''; returnsArr.sort((a,b)=>(a.happened_at||'').localeCompare(b.happened_at||'')).forEach(r=>{const c=centers.find(x=>x.id===r.center_id);const it=items.find(x=>x.id===r.item_id); const tr=document.createElement('tr'); tr.innerHTML=`<td>${r.happened_at||''}</td><td>${c?.name||'-'}</td><td>${it?.name||'-'}</td><td>${r.status==='empty'?'فارغ':'منتهي'}</td><td>${fmt(r.qty)}</td>`; tbody.appendChild(tr); }); }
function renderLogTable(){ const itemId=Number($('#log-item').value)||items[0]?.id; const tbody=$('#log-table tbody'); tbody.innerHTML=''; if(!itemId) return; const rows=[]; receipts.forEach(x=>rows.push({date:x.happened_at,type:'استلام من الرياض',center:'-',qty:x.qty,itemId:x.item_id,note:''})); issues.forEach(x=>rows.push({date:x.happened_at,type:'صرف لمركز',center:centers.find(c=>c.id===x.center_id)?.name,qty:x.qty,itemId:x.item_id,note:''})); returnsArr.forEach(x=>rows.push({date:x.happened_at,type:(x.status==='empty'?'إرجاع (فارغ)':'إرجاع (منتهي)'),center:centers.find(c=>c.id===x.center_id)?.name,qty:x.qty,itemId:x.item_id,note:'لا يؤثر على رصيد المستودع'})); rows.filter(r=>r.itemId===itemId).sort((a,b)=>(a.date||'').localeCompare(b.date||'')).forEach(r=>{const tr=document.createElement('tr'); tr.innerHTML=`<td>${r.date||''}</td><td>${r.type}</td><td>${r.center||'-'}</td><td>${fmt(r.qty)}</td><td><small>${r.note||''}</small></td>`; tbody.appendChild(tr); }); }

async function onIssue(){ const centerId=Number($('#issue-center').value); const itemId=Number($('#issue-item').value); const qty=Number($('#issue-qty').value); const date=$('#issue-date').value||today(); const msg=$('#issue-msg'); if(!centerId||!itemId||!qty||qty<=0){msg.innerHTML='<div class="warning">تحقق من الحقول.</div>';return;} const avail=computeWarehouseStock(itemId); if(qty>avail){msg.innerHTML=`<div class="warning">المطلوب (${fmt(qty)}) أكبر من المتاح (${fmt(avail)}).</div>`;return;} await insertIssue(itemId,centerId,qty,date); await loadAll(); renderDashboard(); renderIssue(); msg.innerHTML='<div class="success">تم الصرف بنجاح.</div>'; $('#issue-qty').value=''; }
async function onReceive(){ const itemId=Number($('#receive-item').value); const qty=Number($('#receive-qty').value); const date=$('#receive-date').value||today(); const msg=$('#receive-msg'); if(!itemId||!qty||qty<=0){msg.innerHTML='<div class="warning">تحقق من الحقول.</div>';return;} await insertReceipt(itemId,qty,date); await loadAll(); renderDashboard(); renderReceive(); msg.innerHTML='<div class="success">تم تسجيل الاستلام.</div>'; $('#receive-qty').value=''; }
async function onReturn(){ const centerId=Number($('#return-center').value); const itemId=Number($('#return-item').value); const qty=Number($('#return-qty').value); const status=$('#return-status').value; const date=$('#return-date').value||today(); const msg=$('#return-msg'); if(!centerId||!itemId||!qty||qty<=0){msg.innerHTML='<div class="warning">تحقق من الحقول.</div>';return;} const centerAvail=computeCenterStock(centerId,itemId); if(qty>centerAvail){msg.innerHTML=`<div class="warning">كمية الإرجاع (${fmt(qty)}) أكبر من رصيد المركز (${fmt(centerAvail)}).</div>`;return;} await insertReturn(itemId,centerId,qty,status,date); await loadAll(); renderDashboard(); renderReturns(); msg.innerHTML='<div class="success">تم تسجيل الإرجاع.</div>'; $('#return-qty').value=''; }

function renderSettings(){ const t=$('#cfg-table'); t.innerHTML=''; const rows=[['USE_SUPABASE', String(!!CFG.USE_SUPABASE)],['SUPABASE_URL', CFG.SUPABASE_URL||'-'],['SUPABASE_ANON_KEY', CFG.SUPABASE_ANON_KEY ? (CFG.SUPABASE_ANON_KEY.slice(0,6)+'...') : '-']]; rows.forEach(r=>{const tr=document.createElement('tr'); tr.innerHTML=`<td><code>${r[0]}</code></td><td>${r[1]}</td>`; t.appendChild(tr);}); }

function bindButtons(){ $('#btn-issue').addEventListener('click', ()=>onIssue().catch(e=>alert(e.message))); $('#btn-issue-clear').addEventListener('click', ()=>$('#issue-qty').value=''); $('#btn-receive').addEventListener('click', ()=>onReceive().catch(e=>alert(e.message))); $('#btn-receive-clear').addEventListener('click', ()=>$('#receive-qty').value=''); $('#btn-return').addEventListener('click', ()=>onReturn().catch(e=>alert(e.message))); $('#btn-return-clear').addEventListener('click', ()=>$('#return-qty').value=''); $('#btn-refresh')?.addEventListener('click', async ()=>{ try{ await loadAll(); renderDashboard(); renderIssue(); renderReceive(); renderReturns(); renderReports(); renderSettings(); $('#sync-msg').innerHTML='<div class="success">تم تحديث البيانات.</div>'; }catch(e){ $('#sync-msg').innerHTML='<div class="warning">فشل التحديث: '+e.message+'</div>'; } }); }

async function init(){ bindNav(); bindButtons(); $('#issue-date').value=today(); $('#receive-date').value=today(); $('#return-date').value=today(); try{ await loadAll(); }catch(e){ console.warn(e); } renderDashboard(); renderIssue(); renderReceive(); renderReturns(); renderReports(); renderSettings(); }
window.addEventListener('DOMContentLoaded', init);
