/* Phase 3C — Call-In Log, Replacement Suggestions, Coverage, Reporting */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const norm=s=>String(s||'').toLowerCase().replace(/,/g,' ').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const disp=s=>{const p=String(s||'').split(',');return p.length>1?(p.slice(1).join(' ').trim()+' '+p[0].trim()).replace(/\s+/g,' ').trim():String(s||'').trim();};
const today=()=>ymd(new Date());
function emp(name){return (state.employeeDirectory||[]).find(p=>norm(p.name)===norm(disp(name)))||null;}
function shiftStart(sh){const m=String(sh||'').match(/(\d{1,2}):(\d{2})\s?([AP]M)/i);if(!m)return '';let h=Number(m[1])%12;if(m[3].toUpperCase()==='PM')h+=12;return String(h).padStart(2,'0')+':'+m[2];}
function roster(){return rosterFor(today());}
function currentCallin(name){return (state.callIns||[]).find(x=>norm(x.name)===norm(disp(name))&&x.type!=='late'&&x.type!=='tardy');}
function candidates(entry){
 const r=roster(),scheduled=new Map();
 if(r)r.order.forEach(d=>(r.groups[d]||[]).forEach(p=>scheduled.set(norm(disp(p.name)),{p,dept:d})));
 const start=entry.sched?timeToMin(entry.sched):99999,out=[];
 (state.employeeDirectory||[]).forEach(p=>{
  if(norm(p.name)===norm(entry.name)||currentCallin(p.name)||!(p.departments||[]).includes(entry.dept))return;
  const found=scheduled.get(norm(p.name));
  if(!found){out.push({name:p.name,label:'Not scheduled'});return;}
  const other=minStart(found.p);
  if(other<start)out.push({name:p.name,label:'Scheduled earlier · possible extension'});
  else if(other>start)out.push({name:p.name,label:'Scheduled later · possible earlier start'});else out.push({name:p.name,label:'Scheduled at the same time'});
 });
 return out;
}
function reassignTasks(entry){
 try{
  const key='gsmDepartmentManagementV1',data=JSON.parse(localStorage.getItem(key)||'{}');let changed=0;
  (data.departments||[]).forEach(d=>(d.tasks||[]).forEach(t=>{
   const assigned=norm(t.assignedTo||''),due=String(t.dueDate||t.listDate||t.createdAt||'').slice(0,10);
   if(!t.done&&!t.archived&&assigned===norm(entry.name)){t.assignedTo='Entire Department';t.assignmentType='department';t.reassignedAfterCallIn=true;changed++;}
  }));
  if(changed)localStorage.setItem(key,JSON.stringify(data));
 }catch(e){}
}
function ensureHistory(){
 state.callInHistory=Array.isArray(state.callInHistory)?state.callInHistory:[];
 if(state.callInsDate&&state.callInsDate!==today()&&Array.isArray(state.callIns)&&state.callIns.length){
  const prior=state.callIns.map(x=>({...x,date:x.date||state.callInsDate,status:'resolved',autoClosed:true,closedAt:new Date().toISOString()}));
  const ids=new Set(state.callInHistory.map(x=>x.id));state.callInHistory.push(...prior.filter(x=>!ids.has(x.id)));
 }
 const cutoff=new Date();cutoff.setFullYear(cutoff.getFullYear()-1);const key=ymd(cutoff);
 state.callInHistory=state.callInHistory.filter(x=>String(x.date||'')>=key);
}
function snapshot(){
 const list=$('.gsm-daily-snapshot-list');if(!list)return;
 const items=(state.callIns||[]).filter(x=>x.status!=='resolved');
 let box=$('gsmP3SnapshotCallins');
 if(!items.length){box?.remove();return;}
 if(!box){box=document.createElement('details');box.id='gsmP3SnapshotCallins';box.style.cssText='padding:10px;border:1px solid var(--line);border-radius:10px;margin:6px 0';const summary=document.createElement('summary');summary.style.cssText='font-weight:700;cursor:pointer';summary.id='gsmP3SnapshotCallinSummary';box.append(summary);const content=document.createElement('div');content.id='gsmP3SnapshotCallinDetail';content.style.marginTop='8px';box.append(content);list.append(box);}
 const summary=$('gsmP3SnapshotCallinSummary');if(summary)summary.textContent='Attendance Exceptions · '+items.length;
 const detail=$('gsmP3SnapshotCallinDetail');if(detail){detail.innerHTML='';items.forEach(x=>{const btn=document.createElement('button');btn.type='button';btn.className='secondary';btn.style.cssText='display:block;width:100%;text-align:left;margin:4px 0';btn.textContent=x.name+' · '+(CALLIN_LABEL[x.type]||x.type);btn.onclick=()=>goTab('callins');detail.append(btn);});}
}
function coverageCard(root,entry){
 if(root.querySelector('[data-p3-coverage="'+entry.id+'"]'))return;const box=document.createElement('div');box.className='callin-entry';box.dataset.p3Coverage=entry.id;box.style.borderLeft='4px solid var(--green)';
 const strong=document.createElement('strong');strong.textContent=entry.replacementName+' · Covering';box.append(strong);
 const line=document.createElement('div');line.className='line';line.textContent='Covering '+entry.name+(entry.sched?' · '+fmt12(entry.sched)+' shift':'');box.append(line);root.append(box);
}
function renderCoverageOnRoster(){ /* Coverage shifts are displayed directly in the roster rows. */ }
function renderCallins(){
 const root=$('callinList');if(!root)return;
 fillCallinEmployees();const other=$('callinEmployee')?.querySelector('option[value="__other"]');if(other)other.remove();const list=state.callIns||[];
 $('callinAbsent').textContent=String(list.filter(x=>x.type!=='late'&&x.type!=='no-show').length);$('callinNcns').textContent=String(list.filter(x=>x.type==='no-show').length);$('callinTardy').textContent=String(list.filter(x=>x.type==='late').length);$('callinCount').textContent=list.length+' today';
 const tab=document.querySelector('.nav button[data-tab="callins"]');if(tab)tab.textContent='Call-ins'+(list.length?' ('+list.length+')':'');
 root.innerHTML='';
 const uncovered=list.filter(x=>x.type!=='late'&&!x.replacementName&&x.status!=='resolved').length;
 if(uncovered){const alert=document.createElement('div');alert.className='pill bad';alert.style.marginBottom='10px';alert.textContent=uncovered+' call-in(s) still need coverage';root.append(alert);}
 if(!list.length){root.innerHTML='<p class="muted">No call-ins logged today.</p>';snapshot();return;}
 list.forEach(entry=>{
  const card=document.createElement('div');card.className='callin-entry';const top=document.createElement('div');top.className='row';
  const name=document.createElement('strong');name.textContent=entry.name;top.append(name);
  const badge=document.createElement('span');badge.className='pill '+(entry.type==='late'?'warn':'bad');badge.textContent=CALLIN_LABEL[entry.type]||entry.type;top.append(badge);
  const del=document.createElement('button');del.type='button';del.className='secondary danger';del.textContent='×';del.setAttribute('aria-label','Delete call-in for '+entry.name);del.onclick=()=>{if(!confirm('Delete this call-in record?'))return;state.callIns=state.callIns.filter(x=>x.id!==entry.id);save();renderCallins();renderSchedules();if(typeof renderStoreSnapshot==='function')renderStoreSnapshot();};top.append(del);card.append(top);
  const meta=document.createElement('div');meta.className='line';meta.textContent=(entry.dept||'Department not specified')+' · Scheduled '+(entry.scheduledShift||(entry.sched?fmt12(entry.sched):'shift unavailable'))+' · Reported '+(entry.time||entry.logged||'');card.append(meta);
  if(entry.expectedReturn){const line=document.createElement('div');line.className='line';line.textContent='Expected return: '+new Date(entry.expectedReturn+'T12:00:00').toLocaleDateString();card.append(line);}
  if(entry.notes){const line=document.createElement('div');line.className='line';line.textContent='Manager notes: '+entry.notes;card.append(line);}
  if(entry.coverageNotes){const line=document.createElement('div');line.className='line';line.textContent='Coverage arrangements: '+entry.coverageNotes;card.append(line);}
  if(entry.arrived){const line=document.createElement('div');line.className='line';line.textContent='Arrived at: '+fmt12(entry.arrived);card.append(line);}
  const statusRow=document.createElement('label');statusRow.textContent='Status';const status=document.createElement('select');
  [['reported','Reported'],['coverage found','Coverage found'],['resolved','Resolved']].forEach(([v,t])=>{const o=document.createElement('option');o.value=v;o.textContent=t;status.append(o);});
  status.value=entry.status|| (entry.replacementName?'coverage found':'reported');status.onchange=()=>{entry.status=status.value;save();renderCallins();snapshot();if(typeof renderStoreSnapshot==='function')renderStoreSnapshot();};statusRow.append(status);card.append(statusRow);
  if(entry.replacementName){const c=document.createElement('div');c.className='line';c.textContent='Covering: '+entry.replacementName+(entry.coverageUpdated?' · Schedule updated':'');card.append(c);}
  else if(entry.type!=='late'&&entry.status!=='resolved'){
   const options=candidates(entry);
   if(options.length){
    const label=document.createElement('label');label.textContent='Suggested replacement';const select=document.createElement('select');const empty=document.createElement('option');empty.value='';empty.textContent='Choose an associate…';select.append(empty);
    options.forEach(x=>{const o=document.createElement('option');o.value=x.name;o.textContent=x.name+' · '+x.label;select.append(o);});label.append(select);card.append(label);
    const assign=document.createElement('button');assign.type='button';assign.className='secondary';assign.textContent='Assign replacement';assign.onclick=async()=>{
     if(!select.value){alert('Choose a replacement first.');return;}
     const rosterNow=roster(),shiftRanges=(entry.scheduledShift||'').split(';').map(t=>{const m=t.match(/(\d{1,2}:\d{2}\s?[AP]M)\s*[–-]\s*(\d{1,2}:\d{2}\s?[AP]M)/i);if(!m)return null;let a=timeToMin(m[1]),b=timeToMin(m[2]);if(b<=a)b+=1440;return {a,b};}).filter(Boolean);
     const conflicts=[];(rosterNow?.order||[]).filter(d=>d!==entry.dept).forEach(d=>(rosterNow.groups[d]||[]).forEach(p=>{if(norm(disp(p.name))!==norm(disp(select.value)))return;(p.shifts||[]).forEach(sh=>{const m=String(sh.t||'').match(/(\d{1,2}:\d{2}\s?[AP]M)\s*[–-]\s*(\d{1,2}:\d{2}\s?[AP]M)/i);if(!m)return;let a=timeToMin(m[1]),b=timeToMin(m[2]);if(b<=a)b+=1440;if(shiftRanges.some(x=>a<x.b&&x.a<b))conflicts.push(d+' ('+sh.t+')');});}));
     if(conflicts.length&&!confirm(select.value+' is already scheduled in '+conflicts.join(', ')+'. This may leave that department short. Continue anyway?'))return;
     entry.replacementName=select.value;entry.status='coverage found';
     entry.coverageUpdated=confirm('Update '+select.value+"'s schedule to cover this shift?");
     if(entry.coverageUpdated){
      const rec=roster()?.rec,original=(rec?.grid?.rows||[]).find(x=>norm(disp(x.name))===norm(entry.name)&&x.dept===entry.dept),shifts=original?.shifts?.[today()]||[];
      if(rec&&shifts.length){const existing=(rec.grid.rows||[]).find(row=>norm(disp(row.name))===norm(select.value)&&row.dept===entry.dept&&!row.isCoverage);if(existing){existing.shifts=existing.shifts||{};existing.shifts[today()]=[...(existing.shifts[today()]||[]),...shifts.map(sh=>({...sh,desc:'Covering for '+entry.name}))];}else rec.grid.rows.push({name:select.value,dept:entry.dept,job:'',shifts:{[today()]:shifts.map(sh=>({...sh,desc:'Covering for '+entry.name}))},isCoverage:true,coverageFor:entry.name});await dbPut(rec);}else{entry.coverageUpdated=false;alert('The original shift time was not available, so the replacement is recorded without changing the schedule.');}
     }
     save();renderCallins();await loadSchedules();renderCoverageOnRoster();snapshot();if(typeof renderStoreSnapshot==='function')renderStoreSnapshot();
    };card.append(assign);
   }else{const empty=document.createElement('div');empty.className='small muted';empty.textContent='No potential replacement found in this department.';card.append(empty);}
  }
  root.append(card);
 });
 snapshot();
}
function addCallin(){
 const v=$('callinEmployee').value,p=(state.employeeDirectory||[]).find(x=>'emp:'+x.id===v);
 const name=p?.name||$('callinName').value.trim();if(!name){alert('Select an employee.');return;}
 const type=$('callinType').value,dept=$('callinDept').value.trim(),r=roster(),person=(r?.groups?.[dept]||[]).find(x=>norm(x.name)===norm(name)),scheduledShift=(person?.shifts||[]).map(x=>x.t).filter(Boolean).join('; '),entry={id:'p3ci-'+Date.now(),name,type,dept,sched:$('callinSched').value,scheduledShift,arrived:$('callinArrived').value,reason:CALLIN_LABEL[type]||type,notes:$('callinReason').value.trim(),coverageNotes:$('callinCoverage').value.trim(),expectedReturn:$('p3ExpectedReturnDate')?.value||'',status:'reported',logged:fmtDateTime(new Date()),date:today(),time:new Date().toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}),replacementName:'',coverageUpdated:false};
 state.callIns=state.callIns||[];state.callIns.push(entry);if(type!=='late')reassignTasks(entry);
 ['callinEmployee','callinName','callinDept','callinSched','callinArrived','callinReason','callinCoverage','p3ExpectedReturnDate'].forEach(id=>{if($(id))$(id).value='';});
 save();renderCallins();renderSchedules();snapshot();if(typeof renderStoreSnapshot==='function')renderStoreSnapshot();
}
function fillFromEmployee(){
 const v=$('callinEmployee').value,p=(state.employeeDirectory||[]).find(x=>'emp:'+x.id===v);if(!p)return;
 let found=null;const r=roster();r?.order.forEach(d=>(r.groups[d]||[]).forEach(x=>{if(norm(disp(x.name))===norm(p.name))found={...x,dept:d};}));
 if(found){$('callinDept').value=found.dept;$('callinSched').value=shiftStart(found.shifts?.[0]?.t)||'';}
}
function directButtons(){
 const root=$('dailyRoster');if(!root)return;
 root.querySelectorAll('.callin-entry').forEach(card=>{
  if(card.querySelector('[data-p3-report-callin]'))return;
  const name=card.querySelector('strong')?.textContent?.trim();if(!name||name.includes('Covering'))return;
  if((state.callIns||[]).some(x=>norm(x.name)===norm(name)))return;
  let prev=card.previousElementSibling,dept='';while(prev){if(prev.tagName==='H3'){dept=prev.textContent.trim();break;}prev=prev.previousElementSibling;}
  const shift=[...card.querySelectorAll('.line')].map(x=>x.textContent).find(x=>/[AP]M/i.test(x))||'';
  if(ymd(schedDate)!==today())return;const btn=document.createElement('button');btn.type='button';btn.className='secondary';btn.dataset.p3ReportCallin='1';btn.textContent='Report Call-In';
  btn.onclick=()=>{goTab('callins');const p=emp(name);if(p)$('callinEmployee').value='emp:'+p.id;$('callinDept').value=dept;$('callinSched').value=shiftStart(shift);};
  card.append(btn);
 });
 renderCoverageOnRoster();
}
function setupForm(){
 fillCallinEmployees=function(){const sel=$('callinEmployee');if(!sel)return;const prev=sel.value;sel.innerHTML='';const add=(v,t)=>{const o=document.createElement('option');o.value=v;o.textContent=t;sel.append(o);};add('','Select an employee…');(state.employeeDirectory||[]).filter(p=>!p.archivedAt).slice().sort((a,b)=>a.name.localeCompare(b.name)).forEach(p=>add('emp:'+p.id,p.name));sel.value=[...sel.options].some(o=>o.value===prev)?prev:'';};
 if($('callinName'))$('callinName').style.display='none';
 const type=$('callinType');if(type){type.innerHTML='<option value="sick">Call-In · Sick</option><option value="personal">Call-In · Personal</option><option value="emergency">Call-In · Emergency</option><option value="transportation">Call-In · Transportation</option><option value="other">Call-In · Other</option><option value="late">Late Arrival</option><option value="no-show">No-Show</option>';const label=document.querySelector('label[for="callinType"]');if(label)label.textContent='Reason';}
 const notesLabel=document.querySelector('label[for="callinReason"]');if(notesLabel)notesLabel.textContent='Manager notes (optional)';
 const coverageLabel=document.querySelector('label[for="callinCoverage"]');if(coverageLabel)coverageLabel.textContent='Coverage arrangements (optional)';
 const arrivedLabel=document.querySelector('label[for="callinArrived"]');if(arrivedLabel)arrivedLabel.textContent='Actual arrival time';
 const arrivedWrap=$('callinArrived')?.closest('div');const toggleArrived=()=>{if(arrivedWrap)arrivedWrap.style.display=type.value==='late'?'':'none';};
 if(type){type.addEventListener('change',toggleArrived);toggleArrived();}
 if($('callinArrived')&&!$('p3MarkArrivedNow')){const btn=document.createElement('button');btn.id='p3MarkArrivedNow';btn.type='button';btn.className='secondary';btn.textContent='Mark Arrived Now';btn.onclick=()=>{const d=new Date();$('callinArrived').value=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};$('callinArrived').insertAdjacentElement('afterend',btn);}
 if(!$('p3ExpectedReturnDate')){const wrap=document.createElement('div');wrap.style.margin='8px 0';const label=document.createElement('label');label.htmlFor='p3ExpectedReturnDate';label.textContent='Expected return date (optional)';const input=document.createElement('input');input.type='date';input.id='p3ExpectedReturnDate';wrap.append(label,input);$('callinCoverage').insertAdjacentElement('afterend',wrap);}
 const deptLabel=document.querySelector('label[for="callinDept"]');if(deptLabel)deptLabel.textContent='Department';
 const schedLabel=document.querySelector('label[for="callinSched"]');if(schedLabel)schedLabel.textContent='Scheduled shift start';
 $('addCallin').onclick=addCallin;$('callinEmployee').addEventListener('change',fillFromEmployee);
}
function patchReport(){
 if(!$('copyReport'))return;
 $('copyReport').onclick=()=>{
  const by={};(state.callIns||[]).forEach(x=>{const d=x.dept||'Unassigned';by[d]=(by[d]||0)+1;});
  const breakdown=Object.entries(by).map(([d,n])=>d+': '+n).join(', ')||'None';
  let staffingText='Minimums not configured';try{const cfg=JSON.parse(localStorage.getItem('gsmPhase3SettingsV1')||'{}'),mins=cfg.minimums||{},rec=schedules.filter(x=>x.grid?.dates?.includes(today())).sort((a,b)=>String(b.created).localeCompare(String(a.created)))[0];if(rec){const byDept={};(rec.grid.rows||[]).forEach(row=>{const shifts=row.shifts?.[today()]||[];if(!shifts.length||row.isCoverage)return;const name=norm(disp(row.name)),called=(state.callIns||[]).some(x=>norm(disp(x.name))===name&&x.status!=='resolved'&&(x.type!=='late'||!x.arrived));if(called)return;const active=shifts.filter(sh=>sh.t);if(!active.length)return;const depts=new Set(active.map(sh=>sh.dept||row.dept).filter(Boolean));if([...depts].some(d=>d!==row.dept)&&row.dept)depts.add(row.dept);depts.forEach(d=>{(byDept[d]||(byDept[d]=new Set())).add(name);});});const checks=Object.keys(byDept).map(d=>{const n=byDept[d].size,m=Number(mins[d]||0);return m?d+': '+n+'/'+m+(n<m?' BELOW MINIMUM':'') : d+': '+n+' scheduled';});staffingText=checks.join(', ')||'No scheduled departments';}}catch(e){}
  const text='DAILY GROCERY STORE MANAGER REPORT\nDate: '+new Date().toLocaleDateString()+'\nSales goal: '+money(state.goal)+'\nActual sales: '+money(state.sales)+'\nGoal achievement: '+$('achievement').textContent+'\nLabor: '+(state.labor||'—')+'%\nShrink / spoilage: '+money(state.shrink)+'\nOut of stocks: '+(state.outs||'—')+'\nCustomer complaints: '+(state.complaints||'—')+'\nConference call: '+(state.calltime||'Not set')+' — '+(state.calltopic||'')+'\nCall-ins: '+(state.callIns||[]).filter(x=>x.type!=='late'&&x.type!=='no-show').length+'\nLate arrivals: '+(state.callIns||[]).filter(x=>x.type==='late').length+'\nNo-Shows: '+(state.callIns||[]).filter(x=>x.type==='no-show').length+'\nCall-ins by department: '+breakdown+'\nStaffing: '+staffingText+'\nNotes: '+(state.reportnotes||state.notes||'—');
  navigator.clipboard?.writeText(text).then(()=>alert('Daily report copied.')).catch(()=>prompt('Copy your report:',text));
 };
}
function install(){
 callInText=function(){const xs=state.callIns||[];return 'CALL-INS — '+new Date().toLocaleDateString()+(xs.length?'\n'+xs.map(x=>'• '+x.name+' — '+(CALLIN_LABEL[x.type]||x.type)+(x.dept?' ('+x.dept+')':'')+(x.sched?' · '+fmt12(x.sched):'')+(x.replacementName?' · Covering: '+x.replacementName:'')+(x.status?' · '+x.status:'')+(x.expectedReturn?' · Return '+x.expectedReturn:'')).join('\n'):'\nNone logged.');};
 ensureHistory();CALLIN_LABEL.sick='Call-In · Sick';CALLIN_LABEL.personal='Call-In · Personal';CALLIN_LABEL.emergency='Call-In · Emergency';CALLIN_LABEL.late='Late Arrival';CALLIN_LABEL['no-show']='No-Show';CALLIN_LABEL.transportation='Call-In · Transportation';CALLIN_LABEL.other='Call-In · Other';
 if(state.callInsDate!==today()){state.callInsDate=today();state.callIns=[];}
 state.callIns=(state.callIns||[]).map(x=>({...x,date:x.date||today(),time:x.time||x.logged||''}));
 setupForm();patchReport();
 if(typeof renderCallIns==='function')renderCallIns=renderCallins;
 if(typeof renderStoreSnapshot==='function'){const old=renderStoreSnapshot;renderStoreSnapshot=function(){old();snapshot();};}
 renderCallins();snapshot();
 const observer=new MutationObserver(()=>directButtons());if($('dailyRoster'))observer.observe($('dailyRoster'),{childList:true,subtree:true});directButtons();
 save();
}
install();
})();
