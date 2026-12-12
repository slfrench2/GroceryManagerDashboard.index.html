/* Phase 3B — PDF Schedule Management, Daily/Weekly Rosters, Staffing Minimums */
(function(){
'use strict';
const $=id=>document.getElementById(id),SETKEY='gsmPhase3SettingsV1';
const norm=s=>String(s||'').toLowerCase().replace(/,/g,' ').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const disp=s=>{const p=String(s||'').split(',');return p.length>1?(p.slice(1).join(' ').trim()+' '+p[0].trim()).replace(/\s+/g,' ').trim():String(s||'').trim();};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const settings=()=>{try{return JSON.parse(localStorage.getItem(SETKEY)||'{}')}catch(e){return {}}};
const saveSettings=s=>localStorage.setItem(SETKEY,JSON.stringify(s));
const dayNow=()=>ymd(new Date());
function departments(){
 const out=[];
 try{const d=JSON.parse(localStorage.getItem('gsmDepartmentManagementV1')||'{}');(d.departments||[]).filter(x=>x.active!==false).forEach(x=>{if(x.name&&!out.includes(x.name))out.push(x.name);});}catch(e){}
 (schedules||[]).forEach(r=>(r.grid?.rows||[]).forEach(x=>{if(x.dept&&!out.includes(x.dept))out.push(x.dept);}));
 (state.employeeDirectory||[]).forEach(p=>(p.departments||[]).forEach(x=>{if(x&&!out.includes(x))out.push(x);}));
 return out;
}
function employee(name){return (state.employeeDirectory||[]).find(p=>!p.archivedAt&&norm(p.name)===norm(disp(name)))||null;}
function to24(t){const m=String(t||'').match(/(\d{1,2}):(\d{2})\s?([AP]M)/i);if(!m)return '';let h=Number(m[1])%12;if(m[3].toUpperCase()==='PM')h+=12;return String(h).padStart(2,'0')+':'+m[2];}
function range(t){const m=String(t||'').match(/(\d{1,2}:\d{2}\s?[AP]M)\s*[–-]\s*(\d{1,2}:\d{2}\s?[AP]M)/i);return m?{start:timeToMin(m[1]),end:timeToMin(m[2])}:null;}
function shiftText(sh){return (sh||[]).map(x=>x.t||(x.nonWorkingLabel||x.desc)||'').filter(Boolean).join('; ');}
function parseText(v){const out=[],re=/(\d{1,2}:\d{2}\s?[AP]M)\s*[–-]\s*(\d{1,2}:\d{2}\s?[AP]M)/ig;let m;while((m=re.exec(v))!==null)out.push({t:m[1].replace(/\s/g,'').toUpperCase()+'–'+m[2].replace(/\s/g,'').toUpperCase(),x:false,desc:''});return out;}
function getRoster(day){
 const recs=schedules.filter(r=>r.grid?.dates?.includes(day)).sort((a,b)=>String(b.created).localeCompare(String(a.created)));
 if(!recs.length)return null;const rec=recs[0],order=[],groups={};
 (rec.grid.rows||[]).forEach(row=>{
  const shifts=row.shifts?.[day];if(!shifts?.length)return;
  const byDept=new Map(),homeRefs=[];shifts.forEach(sh=>{const dept=sh.dept||row.dept||'Unassigned';if(!byDept.has(dept))byDept.set(dept,[]);byDept.get(dept).push(sh);if(row.dept&&dept!==row.dept)homeRefs.push(sh);});
  byDept.forEach((items,dept)=>{if(!groups[dept]){groups[dept]=[];order.push(dept);}groups[dept].push({name:row.name,job:row.job||'',shifts:items,dept,row,isCoverage:!!row.isCoverage,coverageFor:row.coverageFor||'',assignmentType:items.every(x=>x.assignmentType==='staffing-credit')?'staffing-credit':'working'});});
  if(homeRefs.length&&row.dept){if(!groups[row.dept]){groups[row.dept]=[];order.push(row.dept);}const refs=homeRefs.map(sh=>({...sh,sourceDept:sh.dept,dept:row.dept,assignmentType:'working'}));groups[row.dept].push({name:row.name,job:row.job||'',shifts:refs,dept:row.dept,row,isCoverage:false,isHomeReference:true,homeAssignmentDepartments:[...new Set(homeRefs.map(x=>x.dept))]});}
 });
 order.forEach(d=>groups[d].sort((a,b)=>Math.min(...a.shifts.map(x=>x.t?timeToMin(x.t.split('–')[0]):99999))-Math.min(...b.shifts.map(x=>x.t?timeToMin(x.t.split('–')[0]):99999))||disp(a.name).localeCompare(disp(b.name))));
 return {rec,order,groups};
}
function called(name,day){return day===dayNow()&&(state.callIns||[]).find(x=>norm(x.name)===norm(disp(name))&&(x.type!=='late'&&x.type!=='tardy'||!x.arrived)&&x.status!=='resolved');}
function overlap(person,day,roster){
 const mine=(person.shifts||[]).map(x=>range(x.t)).filter(Boolean);
 if(!mine.length)return false;
 for(let i=0;i<mine.length;i++)for(let j=i+1;j<mine.length;j++)if(mine[i].start<mine[j].end&&mine[j].start<mine[i].end)return true;
 return roster.order.some(d=>(roster.groups[d]||[]).some(other=>{
  if(other.row===person.row||norm(disp(other.name))!==norm(disp(person.name)))return false;
  return (other.shifts||[]).some(sh=>{const r=range(sh.t);return r&&mine.some(m=>m.start<r.end&&r.start<m.end);});
 }));
}
function working(shifts){
 const n=new Date().getHours()*60+new Date().getMinutes();
 return (shifts||[]).some(s=>{const r=range(s.t);return r&&(r.end<r.start?(n>=r.start||n<r.end):(n>=r.start&&n<r.end));});
}
function nextArrival(shifts){
 const n=new Date().getHours()*60+new Date().getMinutes(),v=(shifts||[]).map(s=>range(s.t)?.start).filter(x=>x!==undefined&&x>n).sort((a,b)=>a-b)[0];
 return v===undefined?'':fmt12(String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0'));
}
function p3bRenderRoster(day){
 const root=$('dailyRoster');if(!root)return false;root.innerHTML='';
 const r=getRoster(day);if(!r)return false;
 const unique=new Set();r.order.forEach(d=>(r.groups[d]||[]).forEach(p=>unique.add(norm(disp(p.name)))));
 const info=document.createElement('div');info.className='small';info.textContent=unique.size+' scheduled associate(s) across '+r.order.length+' department(s) · '+(r.rec.title||r.rec.fileName||'Weekly PDF');root.append(info);
 const filter=document.createElement('select');filter.style.margin='8px 0';filter.innerHTML='<option value="">All departments ('+r.order.length+')</option>';
 r.order.forEach(d=>{const o=document.createElement('option');o.value=d;o.textContent=d+' ('+new Set(r.groups[d].map(p=>norm(disp(p.name)))).size+')';filter.append(o);});root.append(filter);
 const body=document.createElement('div');root.append(body);
 const toolbar=document.createElement('div');toolbar.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0';
 const searchBtn=document.createElement('button');searchBtn.type='button';searchBtn.className='secondary';searchBtn.textContent='⌕ Search';toolbar.append(searchBtn);
 const search=document.createElement('input');search.type='search';search.placeholder='Search associate name';search.setAttribute('aria-label','Search associate name');search.hidden=true;search.style.flex='1';toolbar.append(search);
 const viewBtn=document.createElement('button');viewBtn.type='button';viewBtn.className='secondary';viewBtn.textContent='Currently Working';toolbar.append(viewBtn);
 root.insertBefore(toolbar,body);
 let currentOnly=false;
 searchBtn.onclick=()=>{search.hidden=!search.hidden;if(search.hidden){search.value='';draw();}else search.focus();};
 viewBtn.onclick=()=>{currentOnly=!currentOnly;viewBtn.textContent=currentOnly?'Full Schedule':'Currently Working';draw();};
 function draw(){
  body.innerHTML='';
  const query=search.value.trim().toLowerCase(),searching=!!query;
  r.order.filter(d=>searching||!filter.value||d===filter.value).forEach(dept=>{
   let members=(r.groups[dept]||[]).filter(p=>!searching||disp(p.name).toLowerCase().includes(query));
   if(currentOnly)members=members.filter(p=>working(p.shifts)&&!called(p.name,day));
   const regular=members.filter(p=>!p.isCoverage),out=regular.filter(p=>called(p.name,day));
   if(!members.length)return;
   const coverageEntries=(state.callIns||[]).filter(x=>x.dept===dept&&x.replacementName),coverageNames=new Set(coverageEntries.map(x=>norm(disp(x.replacementName))));
   const section=document.createElement('details');section.open=true;section.style.margin='10px 0';
   const summary=document.createElement('summary');summary.style.cssText='font-weight:800;background:var(--soft);padding:11px;border-radius:9px;cursor:pointer';summary.textContent=dept+' · '+new Set(regular.map(p=>norm(disp(p.name)))).size+' scheduled';section.append(summary);
   const stats=document.createElement('div');stats.className='grid';stats.style.cssText='grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:8px';
   const scheduledCount=new Set(regular.filter(p=>p.shifts.some(sh=>sh.t)).map(p=>norm(disp(p.name)))).size;
   const workingCount=new Set(regular.filter(p=>!called(p.name)&&working(p.shifts.filter(sh=>sh.assignmentType!=='staffing-credit'))).map(p=>norm(disp(p.name)))).size;
   const availableNames=new Set(regular.filter(p=>p.shifts.some(sh=>sh.t)&&p.assignmentType!=='staffing-credit'&&!p.shifts.every(sh=>sh.assignmentType==='staffing-credit')&&!called(p.name)).map(p=>norm(disp(p.name))));coverageNames.forEach(n=>availableNames.add(n));const available=availableNames.size;
   [['Scheduled',scheduledCount],['Called in',new Set(out.map(p=>norm(disp(p.name)))).size],['Available',available],['Working',workingCount]].forEach(([label,value])=>{const box=document.createElement('div');box.className='metric';const l=document.createElement('div');l.className='muted';l.textContent=label;const v=document.createElement('div');v.className='value';v.textContent=String(value);box.append(l,v);stats.append(box);});section.append(stats);
   const next=regular.filter(p=>!called(p.name)).map(p=>nextArrival(p.shifts.filter(sh=>sh.assignmentType!=='staffing-credit'))).filter(Boolean).sort((a,b)=>timeToMin(a)-timeToMin(b))[0]||'—';
   const nx=document.createElement('div');nx.className='small';nx.style.margin='5px 0 8px';nx.textContent='Next arrival: '+next;section.append(nx);
   members.forEach(p=>{
    const card=document.createElement('div');card.className='callin-entry';
    const top=document.createElement('div');top.className='row';const name=document.createElement('strong');name.textContent=disp(p.name);top.append(name);
    if(p.isHomeReference){const home=document.createElement('span');home.className='pill';home.textContent='Home department';top.append(home);}
    const ci=(state.callIns||[]).find(x=>day===dayNow()&&norm(x.name)===norm(disp(p.name)));
    if(p.isCoverage){const badge=document.createElement('span');badge.className='pill good';badge.textContent='Covering';top.append(badge);}
    else if(ci){const badge=document.createElement('span');badge.className='pill '+(ci.type==='late'?'warn':'bad');badge.textContent=ci.type==='late'?'Late Arrival':ci.type==='no-show'?'No-Show':'Called In';top.append(badge);card.style.borderLeft='4px solid '+(ci.type==='late'?'var(--amber)':'var(--red)');}
    else{const creditOnly=p.shifts.length>0&&p.shifts.every(sh=>sh.assignmentType==='staffing-credit');const physicalShifts=p.shifts.filter(sh=>sh.assignmentType!=='staffing-credit');const badge=document.createElement('span');badge.className='pill '+(creditOnly?'warn':working(physicalShifts)?'good':'');badge.textContent=creditOnly?'Staffing Credit only':working(physicalShifts)?'Working now':'Not currently working';top.append(badge);}
    if(overlap(p,day,r)){const badge=document.createElement('span');badge.className='pill warn';badge.textContent='Overlapping shift';top.append(badge);}
    card.append(top);
    const prof=employee(p.name);if(prof?.phone){const phone=document.createElement('a');phone.className='call-link';phone.href=phoneHref(prof.phone);phone.textContent='☎ '+prof.phone;card.append(phone);}
    (p.shifts||[]).forEach((sh,si)=>{
     const line=document.createElement('div');line.className='line';
     const label=p.isHomeReference?(sh.t?sh.t.replace('–',' – ')+' · Home department shift (staffing credit in '+(sh.sourceDept||'another department')+')':'Home department shift'):(sh.t?sh.t.replace('–',' – '):(sh.nonWorkingLabel||({PHOLH:'Paid Time Off',OFF:'Off','NO PAY':'No Pay'}[String(sh.desc||'').toUpperCase()]||sh.desc||'Schedule entry')));
     line.textContent=label+(sh.jobDesc?' · '+sh.jobDesc:'');
     if(sh.assignmentType==='staffing-credit'){const credit=document.createElement('span');credit.className='pill warn';credit.textContent='Staffing Credit';line.append(' ',credit);}
     else if(sh.crossDepartment){const workingBadge=document.createElement('span');workingBadge.className='pill good';workingBadge.textContent='Working';line.append(' ',workingBadge);}
     card.append(line);
     if(sh.t){const mode=document.createElement('button');mode.type='button';mode.className='secondary';mode.textContent=sh.assignmentType==='staffing-credit'?'Mark Working':'Mark Staffing Credit';mode.onclick=()=>{sh.assignmentType=sh.assignmentType==='staffing-credit'?'working':'staffing-credit';dbPut(r.rec).then(()=>{loadSchedules();});};card.append(mode);}
    });
    const edit=document.createElement('button');edit.type='button';edit.className='secondary';edit.textContent='Edit shift';edit.onclick=()=>editShift(r.rec,p,day);card.append(edit);
    section.append(card);
   });
   const coverCount=new Set(out.filter(p=>coverageEntries.some(x=>norm(disp(x.name))===norm(disp(p.name))&&x.replacementName)).map(p=>norm(disp(p.name)))).size;
   const uncovered=Math.max(0,new Set(out.map(p=>norm(disp(p.name)))).size-coverCount);
   if(uncovered){const warn=document.createElement('div');warn.className='pill bad';warn.style.marginTop='7px';warn.textContent=uncovered+' uncovered call-in(s)';section.append(warn);}
   else if(out.length){const ok=document.createElement('div');ok.className='pill good';ok.style.marginTop='7px';ok.textContent='All call-ins covered';section.append(ok);}
   body.append(section);
  });
 }
 filter.onchange=draw;search.addEventListener('input',draw);draw();return true;
}
function editShift(rec,person,day){
 const row=(rec.grid.rows||[]).find(x=>x===person.row);if(!row)return;
 const old=shiftText(row.shifts?.[day]);const val=prompt('Edit '+disp(person.name)+' shift on '+day+'. Enter shift(s), separated by semicolons.',old);if(val===null)return;
 const parsed=val.split(';').flatMap(parseText),applyMore=confirm('Apply this same shift change to the remaining dates in this uploaded schedule? Choose Cancel for this day only.');
 row.shifts=row.shifts||{};const targets=applyMore?(rec.grid.dates||[]).filter(d=>d>=day):[day];
 targets.forEach(d=>{const oldShifts=row.shifts[d]||[],oldTimed=oldShifts.filter(x=>x.t),nonWorking=oldShifts.filter(x=>!x.t);const updated=parsed.map((x,i)=>({...oldTimed[i],...x,dept:oldTimed[i]?.dept||row.dept,assignmentType:oldTimed[i]?.assignmentType||'working'}));if(updated.length||nonWorking.length)row.shifts[d]=[...updated,...nonWorking];else delete row.shifts[d];});
 dbPut(rec).then(loadSchedules);
}
function peakStaffing(members,day){
 const intervals=new Map(),unique=new Set();
 (members||[]).filter(p=>!p.isCoverage).forEach(p=>{
  const name=norm(disp(p.name));if(!name)return;
  const exception=day===dayNow()&&(state.callIns||[]).find(x=>norm(disp(x.name))===name&&x.status!=='resolved'&&(x.type==='no-show'||x.type==='late'||x.type==='sick'||x.type==='personal'||x.type==='emergency'||x.type==='transportation'||x.type==='other'));
  if(exception&&(exception.type!=='late'||!exception.arrived))return;
  const spans=(p.shifts||[]).map(x=>range(x.t)).filter(Boolean).map(r=>({start:r.start,end:r.end<=r.start?r.end+1440:r.end}));
  if(!spans.length)return;
  unique.add(name);intervals.set(name,[...(intervals.get(name)||[]),...spans]);
 });
 if(!unique.size)return 0;
 if(!intervals.size)return unique.size;
 unique.forEach(name=>{if(!intervals.has(name))intervals.set(name,[{start:0,end:1440}]);});
 const points=[...new Set([...intervals.values()].flatMap(xs=>xs.flatMap(x=>[x.start,x.end])))].sort((a,b)=>a-b);let peak=0;
 for(let i=0;i<points.length-1;i++){const t=(points[i]+points[i+1])/2;peak=Math.max(peak,[...intervals.values()].filter(xs=>xs.some(x=>x.start<=t&&t<x.end)).length);}
 return peak||unique.size;
}

function staffingMembersForDay(day,dept){
 const current=getRoster(day),members=(current?.groups?.[dept]||[]).slice();
 const prevDate=new Date(day+'T12:00:00');prevDate.setDate(prevDate.getDate()-1);
 const previous=getRoster(ymd(prevDate));
 (previous?.groups?.[dept]||[]).forEach(person=>{
  const spill=(person.shifts||[]).filter(sh=>{const r=range(sh.t);return r&&r.end<=r.start;}).map(sh=>{const end=sh.t.split('–')[1];return {...sh,t:'12:00AM–'+end};});
  if(spill.length)members.push({...person,shifts:spill});
 });
 return members;
}
function minimumFor(mins,dept,day){
 const value=mins[dept];
 if(value&&typeof value==='object')return Number(value[new Date(day+'T12:00:00').getDay()]||0);
 return Number(value||0);
}
function p3bWeekly(){
 const root=$('weeklySchedList');if(!root)return;root.innerHTML='';
 const ws=weekStartOf(schedDate),days=Array.from({length:7},(_,i)=>{const d=new Date(ws);d.setDate(d.getDate()+i);return ymd(d);}),mins=settings().minimums||{};
 const depts=departments();if(!depts.length){root.innerHTML='<p class="muted">Import a weekly schedule PDF to see employee shifts by department.</p>';return;}
 depts.forEach(dept=>{
  const card=document.createElement('div');card.className='card';card.style.margin='10px 0';const h=document.createElement('h3');h.textContent=dept;card.append(h);
  days.forEach(day=>{
   const members=staffingMembersForDay(day,dept),minimum=minimumFor(mins,dept,day),peak=peakStaffing(members,day),credit=new Set(members.filter(x=>x.shifts.some(sh=>sh.assignmentType==='staffing-credit')).map(x=>norm(disp(x.name)))).size,physical=peakStaffing(members.map(p=>({...p,shifts:p.shifts.filter(sh=>sh.assignmentType!=='staffing-credit')})),day),low=minimum>0&&peak<minimum;
   const line=document.createElement('button');line.type='button';line.className='secondary';line.style.cssText='display:flex;justify-content:space-between;gap:8px;width:100%;padding:9px;margin:4px 0;text-align:left';
   const date=document.createElement('strong');date.textContent=new Date(day+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
   const count=document.createElement('span');count.textContent=peak+' staffing count'+(minimum?' / '+minimum+' minimum':'')+' · '+physical+' physical'+(credit?' · '+credit+' credit':'');if(low)count.style.color='var(--red)';
   line.append(date,count);line.onclick=()=>{schedDate=parseYmd(day);const dateInput=$('schedDate');if(dateInput)dateInput.value=day;window.__p3KeepScheduleDate=true;goTab('schedule');if(typeof renderSchedules==='function')renderSchedules();};card.append(line);
   if(low){const warn=document.createElement('div');warn.className='small';warn.style.color='var(--red)';warn.textContent='Below minimum physical coverage';card.append(warn);}
  });
  root.append(card);
 });
}
function p3bSettings(){
 const root=$('gsmP3StaffingSettings');if(!root)return;root.innerHTML='';
 const s=settings(),mins=s.minimums||{},intro=document.createElement('p');intro.className='muted';intro.textContent='Set physical staffing minimums by department and day. Staffing Credit is shown separately and does not count as physical coverage.';root.append(intro);
 const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
 departments().forEach(dept=>{
  const section=document.createElement('details');section.style.margin='8px 0';const summary=document.createElement('summary');summary.textContent=dept;section.append(summary);
  const grid=document.createElement('div');grid.className='grid';grid.style.cssText='grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:8px';
  days.forEach((label,i)=>{
   const wrap=document.createElement('label');wrap.textContent=label;const input=document.createElement('input');input.type='number';input.min='0';input.max='99';input.value=String(mins[dept]&&typeof mins[dept]==='object'?Number(mins[dept][i]||0):Number(mins[dept]||0));input.setAttribute('aria-label',dept+' minimum '+label);
   input.onchange=()=>{const v=settings();v.minimums=v.minimums||{};const old=v.minimums[dept];const values=old&&typeof old==='object'?{...old}:Object.fromEntries(days.map((_,n)=>[n,Number(old)||0]));values[i]=Math.max(0,Number(input.value)||0);v.minimums[dept]=values;saveSettings(v);p3bWeekly();updateStaffingSnapshot();};
   wrap.append(input);grid.append(wrap);
  });
  section.append(grid);root.append(section);
 });
}

function updateStaffingSnapshot(){
 const el=$('gsmP3StaffingSnapshotDetail');if(!el)return;
 const r=getRoster(dayNow()),mins=settings().minimums||{};
 if(!r){el.textContent='Import a weekly PDF to check minimums';return;}
 const under=[];
 r.order.forEach(dept=>{const n=peakStaffing(r.groups[dept]||[]),m=Number(mins[dept]||0);if(m>0&&n<m)under.push(dept+' ('+n+'/'+m+')');});
 el.textContent=under.length?'Below minimum: '+under.join(', '):'All departments meet minimums';
}

function trimOverlapping(newRec){
 const incoming=new Set(newRec.grid?.dates||[]),pending=[];
 if(!incoming.size)return Promise.resolve();
 const remove=id=>pending.push(dbDel(id));
 schedules.slice().forEach(old=>{
  if(!old.grid?.dates?.length)return;
  const remaining=old.grid.dates.filter(d=>!incoming.has(d));
  if(remaining.length===old.grid.dates.length)return;
  if(!remaining.length){remove(old.id);return;}
  old.grid.dates=remaining;
  old.grid.rows=(old.grid.rows||[]).map(row=>{const shifts={};remaining.forEach(d=>{if(row.shifts?.[d])shifts[d]=row.shifts[d];});return {...row,shifts};}).filter(row=>Object.keys(row.shifts||{}).length);
  pending.push(dbPut(old));
 });
 return Promise.all(pending);
}
function addEmployeesFromGrid(grid){
 let added=0,linked=0;
 (grid?.rows||[]).forEach(row=>{
  const name=disp(row.name);if(!name)return;
  let p=employee(name);
  if(!p){const possible=(state.employeeDirectory||[]).find(x=>{const a=norm(x.name).split(' '),b=norm(name).split(' ');return a.length>1&&b.length>1&&a.every(t=>b.includes(t));});
   if(possible&&confirm('Schedule name "'+name+'" may be '+possible.name+'. Is this the same employee?'))p=possible;
  }
  if(!p&&confirm('Add '+name+' to the employee directory?')){p={id:'emp-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),name,phone:'',departments:[]};state.employeeDirectory.push(p);added++;}
  if(p&&row.dept&&!(p.departments||[]).includes(row.dept)){p.departments=p.departments||[];p.departments.push(row.dept);linked++;}
 });
 return {added,linked};
}
function buildReview(rec){
 const root=$('gsmP3ScheduleReview');root.innerHTML='';root.hidden=false;
 const grid=rec.grid,rows=grid?.rows||[],dates=grid?.dates||[];
 const needs=rows.map((r,i)=>({r,i})).filter(x=>!x.r.name||!x.r.dept||!dates.some(d=>(x.r.shifts?.[d]||[]).some(s=>s.t))||(!employee(x.r.name)));
 const card=document.createElement('div');card.className='card';card.style.border='1px solid var(--line)';
 const h=document.createElement('h3');h.textContent='Review schedule before saving';card.append(h);
 const p=document.createElement('p');p.className='muted';p.textContent=grid?rows.length+' employee row(s) across '+dates.length+' date(s). '+needs.length+' row(s) need review.':'No editable shift rows could be extracted from this file. You can still save it as a viewable reference.';card.append(p);
 const controls=[];
 needs.forEach(({r,i})=>{
  const box=document.createElement('div');box.style.cssText='border:1px solid var(--line);border-radius:10px;padding:10px;margin:9px 0';
  const title=document.createElement('strong');title.textContent='Entry '+(i+1);box.append(title);
  const name=document.createElement('input');name.value=disp(r.name);name.placeholder='Employee name';name.style.marginTop='8px';
  const dept=document.createElement('input');dept.value=r.dept||'';dept.placeholder='Department';
  box.append(name,dept);const shifts={};
  const originalShifts={};dates.forEach(day=>{const lab=document.createElement('label');lab.className='small';lab.textContent=day+' shift(s)';const inp=document.createElement('input');inp.value=shiftText(r.shifts?.[day]);originalShifts[day]=inp.value;inp.placeholder='e.g. 6:00AM-2:00PM';lab.append(inp);box.append(lab);shifts[day]=inp;});
  controls.push({i,name,dept,shifts,originalShifts});card.append(box);
 });
 if(!needs.length&&grid){const no=document.createElement('p');no.className='small';no.textContent='No uncertain entries were detected. Any unfamiliar employee profiles will still require your confirmation.';card.append(no);}
 const summary=document.createElement('div');summary.style.cssText='background:var(--soft);border-radius:10px;padding:10px;margin:10px 0';summary.textContent=dates.length?'Dates covered: '+dates[0]+' through '+dates[dates.length-1]+' · '+rows.length+' employee rows':'No dates detected; this file can only be saved for reference.';card.append(summary);
 const buttons=document.createElement('div');buttons.className='btns';const confirmBtn=document.createElement('button');confirmBtn.className='primary';confirmBtn.textContent='Confirm & Save';const cancel=document.createElement('button');cancel.className='secondary';cancel.textContent='Cancel';buttons.append(confirmBtn,cancel);card.append(buttons);root.append(card);
 cancel.onclick=()=>{root.hidden=true;root.innerHTML='';$('schedStatus').textContent='Import cancelled. Existing schedule unchanged.';};
 confirmBtn.onclick=async()=>{
  controls.forEach(c=>{const row=grid.rows[c.i];row.name=c.name.value.trim();row.dept=c.dept.value.trim();dates.forEach(day=>{const v=c.shifts[day].value.trim();if(v===c.originalShifts[day])return;const parsed=parseText(v);row.shifts=row.shifts||{};const nonWorking=(row.shifts[day]||[]).filter(x=>x.assignmentType==='non-working');if(parsed.length)row.shifts[day]=[...parsed,...nonWorking];else if(v==='')delete row.shifts[day];});});
  if(grid)grid.rows=grid.rows.filter(r=>r.name&&r.dept&&dates.some(d=>(r.shifts?.[d]||[]).length));
  if(!dates.length&&!confirm('No shift dates were detected. Save this schedule file for reference only?'))return;
  confirmBtn.disabled=true;confirmBtn.textContent='Saving…';
  try{
   const people=addEmployeesFromGrid(grid);
   await trimOverlapping(rec);
   await dbPut(rec);
   const prev=weekStartOf(new Date());prev.setDate(prev.getDate()-7);const min=ymd(prev);
   for(const old of schedules.slice()){const ds=old.grid?.dates||[old.date].filter(Boolean),keep=ds.filter(d=>d>=min);if(ds.length&&keep.length!==ds.length){if(!keep.length)await dbDel(old.id);else if(old.grid){old.grid.dates=keep;old.grid.rows=(old.grid.rows||[]).map(row=>{const shifts={};keep.forEach(d=>{if(row.shifts?.[d])shifts[d]=row.shifts[d];});return {...row,shifts};}).filter(row=>Object.keys(row.shifts||{}).length);await dbPut(old);}else await dbDel(old.id);}}
   save();root.hidden=true;root.innerHTML='';$('schedStatus').textContent='Confirmed and saved. '+(grid?.rows?.length||0)+' employee row(s), '+people.added+' new employee(s), '+people.linked+' department assignment(s) updated.';
   $('schedFile').value='';$('schedTitle').value='';schedDate=parseYmd(rec.date);await loadSchedules();
  }catch(e){confirmBtn.disabled=false;confirmBtn.textContent='Confirm & Save';$('schedStatus').textContent='Could not save: '+(e.message||'storage error');}
 };
}
async function importPdf(){
 const f=$('schedFile').files[0],status=$('schedStatus'),btn=$('schedImport'),kind=$('schedKind').value||'daily';
 if(!f){status.textContent='Choose a PDF or a photo of the schedule first.';return;}
 if(!$('schedImportDate').value){status.textContent=kind==='weekly'?'Choose any date covered by the PDF.':'Choose the schedule date.';return;}
 const isPdf=f.type==='application/pdf'||/\.pdf$/i.test(f.name);
 btn.disabled=true;status.textContent=isPdf?'Reading PDF and importing shifts…':'Preparing schedule image…';
 try{
  let pages=[],total=1,grid=null;
  if(isPdf){
   const parsed=await pdfToImages(f);pages=parsed.pages;total=parsed.total;grid=parsed.grid||null;
   const rec={id:'p3s-'+Date.now(),kind,date:$('schedImportDate').value,title:$('schedTitle').value.trim(),fileName:f.name,pages,total,grid,pdf:f,created:new Date().toISOString()};
   if(grid?.dates?.length&&grid?.rows?.length)await trimOverlapping(rec);
   await dbPut(rec);
   schedDate=parseYmd(rec.date);
   await loadSchedules();
   $('schedFile').value='';$('schedTitle').value='';
   status.textContent=grid?.rows?.length
    ?'Imported '+pages.length+' page(s). Read '+grid.rows.length+' employee rows across '+grid.dates.length+' dates. Daily and Weekly Schedule are ready.'
    :'Imported '+pages.length+' page(s), but no editable shift rows were detected. The PDF is saved as a reference; existing schedule data was not replaced.';
   if(idbDown)status.textContent+=' Your browser is blocking persistent storage; this import may be lost when the page is closed or reloaded.';
   return;
  }
  pages=[await imageToDataUrl(f)];
  const rec={id:'p3s-'+Date.now(),kind,date:$('schedImportDate').value,title:$('schedTitle').value.trim(),fileName:f.name,pages,total,grid:null,pdf:null,created:new Date().toISOString()};
  buildReview(rec);
  status.textContent='Review the photo schedule entries, then confirm to save.';
 }catch(e){status.textContent='Could not import this file. '+(e.message||'Please try again.');}
 finally{btn.disabled=false;}
}
async function pruneOldSchedules(){const prev=weekStartOf(new Date());prev.setDate(prev.getDate()-7);const min=ymd(prev);let changed=false;for(const rec of schedules.slice()){const ds=rec.grid?.dates||[rec.date].filter(Boolean);if(ds.length&&ds.every(d=>d<min)){await dbDel(rec.id);changed=true;}}if(changed)await loadSchedules();}
function install(){
 if(!window.__p3ScheduleGoTabWrapped&&typeof goTab==='function'){
  const originalGoTab=goTab;goTab=function(id){if(id==='schedule'){if(window.__p3KeepScheduleDate)window.__p3KeepScheduleDate=false;else{schedDate=parseYmd(dayNow());if($('schedDate'))$('schedDate').value=dayNow();}}return originalGoTab(id);};window.__p3ScheduleGoTabWrapped=true;
 }
 const input=$('schedFile');if(input)input.accept='application/pdf,image/*,.pdf,.png,.jpg,.jpeg,.webp';
 const lab=document.querySelector('label[for="schedFile"]');if(lab)lab.textContent='PDF or image schedule';
 const card=$('schedFile')?.closest('.card');const desc=card?.querySelector('p.muted');if(desc)desc.textContent='Upload a weekly PDF or a photo/screenshot. PDFs with selectable text can populate the daily and weekly roster after review; photos and scanned PDFs are saved as viewable references.';
 const type=$('schedKind');if(type){const wrap=type.closest('.grid')?.querySelector('div');if(wrap)wrap.style.display='';type.addEventListener('change',()=>{const label=$('schedImportDateLabel');if(label)label.textContent=type.value==='weekly'?'Any date covered by the schedule':'Schedule date';});}
 const dateLabel=$('schedImportDateLabel');if(dateLabel)dateLabel.textContent=type?.value==='weekly'?'Any date covered by the schedule':'Schedule date';
 if(!$('gsmP3ScheduleReview')){const panel=document.createElement('div');panel.id='gsmP3ScheduleReview';panel.hidden=true;$('schedStatus').parentNode.insertBefore(panel,$('schedStatus').nextSibling);}
 if(!$('gsmP3StaffingSettings')){const c=document.createElement('div');c.className='card';c.innerHTML='<h2>Schedule Settings · Minimum Staffing</h2><div id="gsmP3StaffingSettings"></div>';$('schedule').append(c);}
 $('schedImport').onclick=importPdf;
 const oldRoster=renderRoster;renderRoster=p3bRenderRoster;
 const oldSchedules=renderSchedules;renderSchedules=function(){oldSchedules();p3bWeekly();p3bSettings();updateStaffingSnapshot();};
 const oldSnapshot=renderStoreSnapshot;renderStoreSnapshot=function(){oldSnapshot();const rr=getRoster(dayNow()),seen=new Set();rr?.order.forEach(d=>(rr.groups[d]||[]).forEach(p=>seen.add(norm(disp(p.name)))));const el=$('snapshotAssociates');if(el)el.textContent=String(seen.size);};
 loadSchedules().then(pruneOldSchedules);
}
install();
})();
