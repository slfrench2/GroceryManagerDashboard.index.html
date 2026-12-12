/* Phase 3D — Dashboard and Associate Work List Integration */
(function(){
'use strict';
const $=id=>document.getElementById(id),SETKEY='gsmPhase3SettingsV1';
const norm=s=>String(s||'').toLowerCase().replace(/,/g,' ').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const disp=s=>{const p=String(s||'').split(',');return p.length>1?(p.slice(1).join(' ').trim()+' '+p[0].trim()).replace(/\s+/g,' ').trim():String(s||'').trim();};
const day=()=>ymd(new Date());
function settings(){try{return JSON.parse(localStorage.getItem(SETKEY)||'{}')}catch(e){return {};}}
function rosterForDay(date){
 const recs=schedules.filter(r=>r.grid?.dates?.includes(date)).sort((a,b)=>String(b.created).localeCompare(String(a.created)));
 if(!recs.length)return null;
 const rec=recs[0],order=[],groups={};
 (rec.grid.rows||[]).forEach(row=>{
  const shifts=row.shifts?.[date];if(!shifts?.length)return;
  const byDept=new Map(),homeRefs=[];shifts.forEach(sh=>{const dept=sh.dept||row.dept||'Unassigned';if(!byDept.has(dept))byDept.set(dept,[]);byDept.get(dept).push(sh);if(row.dept&&dept!==row.dept)homeRefs.push(sh);});
  byDept.forEach((items,dept)=>{if(!groups[dept]){groups[dept]=[];order.push(dept);}groups[dept].push({name:row.name,job:row.job||'',shifts:items,dept,isCoverage:!!row.isCoverage,row,assignmentType:items.every(x=>x.assignmentType==='staffing-credit')?'staffing-credit':'working'});});
  if(homeRefs.length&&row.dept){if(!groups[row.dept]){groups[row.dept]=[];order.push(row.dept);}groups[row.dept].push({name:row.name,job:row.job||'',shifts:homeRefs.map(sh=>({...sh,sourceDept:sh.dept,dept:row.dept,assignmentType:'working'})),dept:row.dept,isCoverage:false,row,isHomeReference:true,assignmentType:'working'});}
 });
 const prevDate=new Date(date+'T12:00:00');prevDate.setDate(prevDate.getDate()-1);const prevKey=ymd(prevDate);
 const prevRec=schedules.filter(x=>x.grid?.dates?.includes(prevKey)).sort((a,b)=>String(b.created).localeCompare(String(a.created)))[0];
 (prevRec?.grid?.rows||[]).forEach(row=>(row.shifts?.[prevKey]||[]).forEach(sh=>{
  const m=String(sh.t||'').match(/(\d{1,2}:\d{2}\s?[AP]M)\s*[–-]\s*(\d{1,2}:\d{2}\s?[AP]M)/i);if(!m)return;
  const cv=(h,mm,ap)=>((Number(h)%12)+(ap.toUpperCase()==='PM'?12:0))*60+Number(mm),start=cv(...m[1].match(/(\d{1,2}):(\d{2})\s?([AP]M)/i).slice(1)),end=cv(...m[2].match(/(\d{1,2}):(\d{2})\s?([AP]M)/i).slice(1));
  if(end>start)return;const dept=sh.dept||row.dept||'Unassigned';if(!groups[dept]){groups[dept]=[];order.push(dept);}
  const spill={...sh,t:'12:00AM–'+m[2]},nameKey=norm(disp(row.name)),existing=groups[dept].find(p=>norm(disp(p.name))===nameKey);
  if(existing)existing.shifts.push(spill);else groups[dept].push({name:row.name,job:row.job||'',shifts:[spill],dept,row,isCoverage:!!row.isCoverage,overnightCarry:true});
 }));
 return {rec,order,groups};
}
function uniqueRosterCount(r){
 const names=new Set();if(r)r.order.forEach(d=>(r.groups[d]||[]).forEach(p=>{if(!p.isCoverage&&(p.shifts||[]).some(sh=>sh.t))names.add(norm(disp(p.name)));}));return names.size;
}
function peakCoverage(rows,date){
 const people=new Map();
 (rows||[]).filter(p=>!p.isCoverage).forEach(p=>{
  const name=norm(disp(p.name));if(!name)return;
  const exception=date===day()&&(state.callIns||[]).find(x=>norm(disp(x.name))===name&&x.status!=='resolved'&&(x.type==='no-show'||(x.type==='late'&&!x.arrived)||['sick','personal','emergency','transportation','other'].includes(x.type)));
  if(exception&&(exception.type!=='late'||!exception.arrived))return;
  const spans=(p.shifts||[]).map(sh=>{const m=String(sh.t||'').match(/(\d{1,2}):(\d{2})\s?([AP]M)\s*[–-]\s*(\d{1,2}):(\d{2})\s?([AP]M)/i);if(!m)return null;const cv=(h,mm,ap)=>((Number(h)%12)+(ap.toUpperCase()==='PM'?12:0))*60+Number(mm);const start=cv(m[1],m[2],m[3]);let end=cv(m[4],m[5],m[6]);if(end<=start)end+=1440;return {start,end};}).filter(Boolean);
  if(!spans.length)return;people.set(name,[...(people.get(name)||[]),...spans]);
 });
 if(!people.size)return 0;
 const points=[...new Set([...people.values()].flatMap(xs=>xs.flatMap(x=>[x.start,x.end])))].sort((a,b)=>a-b);let peak=0;
 for(let i=0;i<points.length-1;i++){const t=(points[i]+points[i+1])/2;peak=Math.max(peak,[...people.values()].filter(xs=>xs.some(x=>x.start<=t&&t<x.end)).length);}
 return peak;
}
function staffingWarnings(){
 const mins=settings().minimums||{},warnings=[],key=day(),r=rosterForDay(key);
 if(!r)return warnings;
 Object.entries(mins).forEach(([dept,value])=>{
  const minimum=value&&typeof value==='object'?Number(value[new Date(key+'T12:00:00').getDay()]||0):Number(value||0);
  if(!minimum)return;
  const count=peakCoverage(r.groups?.[dept]||[],key);
  if(count<minimum)warnings.push({date:key,dept,count,min:minimum});
 });
 return warnings;
}
function installSnapshot(){
 const list=$('.gsm-daily-snapshot-list');if(!list)return;
 const warns=staffingWarnings();let button=$('gsmP3StaffingAlerts');
 if(!warns.length){button?.remove();return;}
 if(!button){button=document.createElement('button');button.id='gsmP3StaffingAlerts';button.type='button';button.onclick=()=>goTab('schedule');button.innerHTML='<span class="gsm-daily-icon">⚑</span><span><strong>Staffing Coverage</strong><small id="gsmP3StaffingAlertDetail"></small></span><span>›</span>';list.append(button);}
 const detail=$('gsmP3StaffingAlertDetail');if(detail)detail.textContent=warns.map(x=>x.dept+' '+x.count+'/'+x.min).join(' · ');
 button.classList.add('warn');
}
function installEmployeeCallinButtons(){
 const root=$('employeeDirectory');if(!root)return;
 root.querySelectorAll('.task').forEach(card=>{
  if(card.querySelector('[data-p3-employee-callin]')||[...card.querySelectorAll('button')].some(b=>b.textContent.trim()==='Report Call-In'))return;
  const name=card.querySelector('strong')?.textContent?.trim();if(!name)return;
  const btn=document.createElement('button');btn.type='button';btn.className='secondary';btn.dataset.p3EmployeeCallin='1';btn.textContent='Report Call-In';
  btn.onclick=()=>{goTab('callins');const p=(state.employeeDirectory||[]).find(x=>norm(x.name)===norm(name));if(p){$('callinEmployee').value='emp:'+p.id;$('callinDept').value=(p.departments||[])[0]||'';$('callinEmployee').dispatchEvent(new Event('change',{bubbles:true}));}};
  card.querySelector('.emp-actions')?.append(btn);
 });
}
function setupAssigneeDropdown(){
 const input=$('p2Assignee');if(!input||input.tagName==='SELECT')return;
 const select=document.createElement('select');select.id='p2Assignee';select.setAttribute('aria-label','Assign to associate or entire department');input.replaceWith(select);
 function refresh(){
  const id=$('p2Department')?.value,date=$('p2Due')?.value||day();
  let data={};try{data=JSON.parse(localStorage.getItem('gsmDepartmentManagementV1')||'{}')}catch(e){}
  const dept=(data.departments||[]).find(x=>x.id===id),deptName=dept?.name||'';
  const r=rosterForDay(date),scheduled=(r?.groups?.[deptName]||[]).map(p=>disp(p.name));
  const people=(state.employeeDirectory||[]).filter(p=>!p.archivedAt&&((p.departments||[]).includes(deptName)||scheduled.some(n=>norm(n)===norm(p.name))));
  const old=select.value;select.innerHTML='<option value="">Entire Department</option>';
  const makeGroup=(label,list)=>{if(!list.length)return;const group=document.createElement('optgroup');group.label=label;list.forEach(p=>{const o=document.createElement('option');o.value=p.name;o.textContent=p.name;group.append(o);});select.append(group);};
  const first=people.filter(p=>scheduled.some(n=>norm(n)===norm(p.name))).sort((a,b)=>a.name.localeCompare(b.name));
  makeGroup('Scheduled on '+date,first);
  if([...select.options].some(o=>o.value===old))select.value=old;
 }
 refresh();$('p2Department')?.addEventListener('change',refresh);$('p2Due')?.addEventListener('change',refresh);
}
function install(){
 const avail=document.querySelector('label');document.querySelectorAll('label').forEach(l=>{if(l.textContent.trim()==='Available days')l.style.display='none';});
 installSnapshot();installEmployeeCallinButtons();
 const oldRender=renderStoreSnapshot;
 renderStoreSnapshot=function(){oldRender();const r=rosterForDay(day());const count=uniqueRosterCount(r);const el=$('snapshotAssociates');if(el)el.textContent=String(count);const daily=$('gsmDailyAssociatesStatus');if(daily)daily.textContent=count+' scheduled · Tap to view';installSnapshot();};
 const observer=new MutationObserver(()=>{
  setupAssigneeDropdown();installEmployeeCallinButtons();
 });
 observer.observe(document.body,{childList:true,subtree:true});
 setupAssigneeDropdown();
 if(typeof renderStoreSnapshot==='function')renderStoreSnapshot();
}
install();
})();
