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
function displayShifts(shifts){
 const list=(shifts||[]).filter(x=>x&&x.t).slice().sort((a,b)=>timeToMin(a.t.split('–')[0])-timeToMin(b.t.split('–')[0]));
 const out=[];
 list.forEach(sh=>{
  const prev=out[out.length-1];
  if(prev&&prev.t&&sh.t&&prev.dept===sh.dept&&prev.assignmentType===sh.assignmentType){
   const pr=range(prev.t),sr=range(sh.t);
   if(pr&&sr){
    let pe=pr.end,se=sr.end;if(pe<=pr.start)pe+=1440;if(se<=sr.start)se+=1440;
    if(sr.start-pe===30){prev.t=prev.t.split('–')[0]+'–'+sh.t.split('–')[1];prev.lunchMerged=true;return;}
   }
  }
  out.push({...sh});
 });
 const nonTimed=(shifts||[]).filter(x=>!x?.t);
 return [...out,...nonTimed];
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
   if(currentOnly)members=members.filter(p=>working(p.shifts.filter(sh=>sh.assignmentType!=='staffing-credit'))&&!called(p.name,day));
   if(!members.length)return;
   const section=document.createElement('details');section.open=true;section.style.margin='8px 0';
   const summary=document.createElement('summary');summary.style.cssText='font-weight:800;background:var(--soft);padding:11px;border-radius:9px;cursor:pointer';summary.textContent=dept+' · '+new Set(members.map(p=>norm(disp(p.name)))).size+' scheduled';section.append(summary);
   members.forEach(p=>{
    const card=document.createElement('div');card.className='callin-entry';card.style.margin='7px 0';
    const top=document.createElement('div');top.className='row';const name=document.createElement('strong');name.textContent=disp(p.name);top.append(name);
    const ci=(state.callIns||[]).find(x=>day===dayNow()&&norm(x.name)===norm(disp(p.name))&&x.status!=='resolved');
    if(ci){const badge=document.createElement('span');badge.className='pill '+(ci.type==='late'?'warn':'bad');badge.textContent=ci.type==='late'?'Late Arrival':'Called In';top.append(badge);card.style.borderLeft='3px solid '+(ci.type==='late'?'var(--amber)':'var(--red)');}
    card.append(top);
    const prof=employee(p.name);if(prof?.phone){const phone=document.createElement('a');phone.className='call-link';phone.href=phoneHref(prof.phone);phone.textContent='☎ '+prof.phone;card.append(phone);}
    const visible=displayShifts(p.shifts);
    visible.forEach(sh=>{
     const line=document.createElement('div');line.className='line';
     const label=p.isHomeReference?(sh.t?sh.t.replace('–',' – ')+' · Home department shift':'Home department shift'):(sh.t?sh.t.replace('–',' – '):(sh.nonWorkingLabel||({PHOLH:'Paid Time Off',OFF:'Off','NO PAY':'No Pay'}[String(sh.desc||'').toUpperCase()]||sh.desc||'Schedule entry')));
     line.textContent=label+(sh.jobDesc?' · '+sh.jobDesc:'');
     card.append(line);
    });
    const tools=document.createElement('details');tools.style.marginTop='6px';
    const toolsSummary=document.createElement('summary');toolsSummary.className='small';toolsSummary.textContent='Manager tools';tools.append(toolsSummary);
    (p.shifts||[]).filter(sh=>sh.t).forEach(sh=>{
     const mode=document.createElement('button');mode.type='button';mode.className='secondary';mode.textContent=sh.assignmentType==='staffing-credit'?'Mark as working':'Mark as staffing credit';mode.onclick=()=>{sh.assignmentType=sh.assignmentType==='staffing-credit'?'working':'staffing-credit';dbPut(r.rec).then(()=>loadSchedules());};tools.append(mode);
    });
    const edit=document.createElement('button');edit.type='button';edit.className='secondary';edit.textContent='Edit shift';edit.onclick=()=>editShift(r.rec,p,day);tools.append(edit);
    card.append(tools);section.append(card);
   });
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
function weeklyDisplayShifts(shifts, rosterDept){
 const list=(shifts||[]).filter(x=>x&&x.t).slice().sort((a,b)=>timeToMin(a.t.split('–')[0])-timeToMin(b.t.split('–')[0]));
 const out=[];
 const deptKey=String(rosterDept||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const sameDept=(a,b)=>{
  const ak=String(a?.dept||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const bk=String(b?.dept||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const family=x=>!!(deptKey&&x&&x.includes(deptKey));
  return a?.dept===b?.dept || (family(ak)&&family(bk));
 };
 list.forEach(sh=>{
  const prev=out[out.length-1];
  if(prev&&prev.t&&sameDept(prev,sh)){
   const pr=range(prev.t),sr=range(sh.t);
   if(pr&&sr){
    let pe=pr.end,se=sr.end;if(pe<=pr.start)pe+=1440;if(se<=sr.start)se+=1440;
    const gap=sr.start-pe;
    if(gap>=0&&gap<=30){
     prev.t=prev.t.split('–')[0]+'–'+sh.t.split('–')[1];
     prev.dept=prev.dept||sh.dept;
     prev.assignmentType=prev.assignmentType||sh.assignmentType;
     return;
    }
   }
  }
  out.push({...sh});
 });
 return [...out,...(shifts||[]).filter(x=>!x?.t)];
}
function p3bWeekly(){
 const root=$('weeklySchedList');if(!root)return;root.innerHTML='';
 const ws=weekStartOf(schedDate),days=Array.from({length:7},(_,i)=>{const d=new Date(ws);d.setDate(d.getDate()+i);return ymd(d);});
 const depts=departments();if(!depts.length){root.innerHTML='<p class="muted">Import a weekly schedule PDF to see employee shifts by department.</p>';return;}
 const weekTitle=document.createElement('div');weekTitle.className='small';weekTitle.style.margin='0 0 10px';weekTitle.textContent=new Date(days[0]+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'})+' – '+new Date(days[6]+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});root.append(weekTitle);
 const rosters=days.map(day=>getRoster(day));
 depts.forEach(dept=>{
  const entries=new Map();
  rosters.forEach((roster,di)=>{
   (roster?.groups?.[dept]||[]).forEach(person=>{
    const key=norm(disp(person.name));if(!key)return;
    if(!entries.has(key))entries.set(key,{name:person.name,job:person.job||'',days:Array.from({length:7},()=>[])});
    // If an associate works in this department at any point today, show every
    // department segment for their full shift in this department's weekly view.
    const allDay=(person.row?.shifts?.[days[di]]||person.shifts||[]).map(sh=>({...sh,dept:sh.dept||person.row?.dept||dept}));
    const dayList=entries.get(key).days[di],seen=new Set(dayList.map(sh=>[sh.t||'',sh.dept||'',sh.assignmentType||'',sh.desc||''].join('|')));
    allDay.forEach(sh=>{const sig=[sh.t||'',sh.dept||'',sh.assignmentType||'',sh.desc||''].join('|');if(!seen.has(sig)){seen.add(sig);dayList.push(sh);}});
   });
  });
  if(!entries.size)return;
  const section=document.createElement('details');section.open=false;section.style.margin='10px 0 16px';
  const heading=document.createElement('summary');heading.style.cssText='font-weight:800;background:var(--soft);padding:11px;border-radius:9px;cursor:pointer';heading.textContent=dept+' · '+entries.size+' associate(s)';section.append(heading);
  const scroller=document.createElement('div');scroller.style.cssText='overflow-x:auto;max-width:100%;border:1px solid var(--line);border-radius:9px;margin-top:8px;-webkit-overflow-scrolling:touch';
  const table=document.createElement('table');table.style.cssText='border-collapse:collapse;width:100%;min-width:760px;font-size:12px;background:var(--card)';
  const thead=document.createElement('thead'),headRow=document.createElement('tr');
  const nameHead=document.createElement('th');nameHead.textContent='Employee';nameHead.style.cssText='position:sticky;left:0;z-index:2;background:var(--soft);text-align:left;min-width:145px;padding:9px;border:1px solid var(--line)';headRow.append(nameHead);
  days.forEach(day=>{
   const d=new Date(day+'T12:00:00'),th=document.createElement('th');
   th.textContent=d.toLocaleDateString(undefined,{weekday:'short'})+'\n'+d.toLocaleDateString(undefined,{month:'numeric',day:'numeric'});
   th.style.cssText='white-space:pre-line;text-align:center;min-width:94px;padding:8px 5px;background:var(--soft);border:1px solid var(--line);vertical-align:middle';headRow.append(th);
  });
  thead.append(headRow);table.append(thead);
  const tbody=document.createElement('tbody');
  [...entries.values()].sort((a,b)=>disp(a.name).localeCompare(disp(b.name))).forEach(person=>{
   const tr=document.createElement('tr');
   const nameCell=document.createElement('th');nameCell.textContent=disp(person.name);nameCell.style.cssText='position:sticky;left:0;z-index:1;background:var(--card);text-align:left;vertical-align:top;padding:9px;border:1px solid var(--line);font-weight:700';tr.append(nameCell);
   person.days.forEach(shifts=>{
    const td=document.createElement('td');td.style.cssText='vertical-align:top;text-align:center;padding:7px 5px;border:1px solid var(--line);line-height:1.45;white-space:normal';
    const visible=weeklyDisplayShifts(shifts,dept);
    if(!visible.length){td.textContent='—';td.style.color='var(--muted)';}
    else{
     visible.forEach((sh,i)=>{
      const line=document.createElement('div');
      if(sh.t){
       line.textContent=sh.t.replace('–',' – ');
       const extra=[];
       const deptKey=String(dept||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
       const shiftDeptKey=String(sh.dept||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
       // A longer assignment label that contains this roster's department
       // (for example, "Grocery Replenishment Clerk" in Grocery) is the same
       // department for display purposes, not a cross-department assignment.
       const sameDeptFamily=!!(deptKey&&shiftDeptKey&&shiftDeptKey.includes(deptKey));
       if(sh.dept&&sh.dept!==dept&&!sameDeptFamily)extra.push(sh.dept);
       if(sh.jobDesc&&sh.crossDepartment&&!sameDeptFamily){
        const jobKey=String(sh.jobDesc).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
        if(!(deptKey&&jobKey.includes(deptKey)))extra.push(sh.jobDesc);
       }
       if(extra.length){const sub=document.createElement('div');sub.className='small';sub.textContent=extra.join(' · ');line.append(sub);}
      }
      else line.textContent=sh.nonWorkingLabel||({PHOLH:'Paid Time Off',OFF:'Off','NO PAY':'No Pay'}[String(sh.desc||'').toUpperCase()]||sh.desc||'—');
      if(i)line.style.marginTop='3px';td.append(line);
     });
    }
    tr.append(td);
   });
   tbody.append(tr);
  });
  table.append(tbody);scroller.append(table);section.append(scroller);root.append(section);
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
 const f=$('schedFile').files[0],status=$('schedStatus'),btn=$('schedImport'),kind='weekly';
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

const LABOR_FORECAST_KEY='gsmLaborForecastsV1';
const laborForecasts=()=>{try{return JSON.parse(localStorage.getItem(LABOR_FORECAST_KEY)||'{}')}catch(e){return {}}};
const saveLaborForecasts=v=>localStorage.setItem(LABOR_FORECAST_KEY,JSON.stringify(v));
function laborWeekDays(){const s=weekStartOf(schedDate);return Array.from({length:7},(_,i)=>{const d=new Date(s);d.setDate(d.getDate()+i);return ymd(d);});}
function laborHoursForWeek(days){
 const totals={},daily={},seen=new Set();let storeHours=0;
 days.forEach(day=>{const rec=schedules.filter(r=>r.grid?.dates?.includes(day)).sort((a,b)=>String(b.created).localeCompare(String(a.created)))[0];(rec?.grid?.rows||[]).forEach(row=>(row.shifts?.[day]||[]).forEach(sh=>{
  if(!sh?.t||['staffing-credit','non-working'].includes(sh.assignmentType))return;
  const m=String(sh.t).match(/(\d{1,2}):(\d{2})\s?([AP]M)\s*[–-]\s*(\d{1,2}):(\d{2})\s?([AP]M)/i);if(!m)return;
  const mins=(h,mi,ap)=>((Number(h)%12)+(ap.toUpperCase()==='PM'?12:0))*60+Number(mi),a=mins(m[1],m[2],m[3]),b=mins(m[4],m[5],m[6]),dur=(b<=a?b+1440:b)-a;if(dur<=0||dur>1440)return;
  const dept=sh.dept||row.dept||'Unassigned',key=[day,norm(disp(row.name)),norm(dept),sh.t].join('|');if(seen.has(key))return;seen.add(key);const h=dur/60;totals[dept]=(totals[dept]||0)+h;daily[day]=(daily[day]||0)+h;storeHours+=h;
 }));});
 return {totals,daily,storeHours};
}
function parseLaborCsv(text){
 const normalized=String(text||'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 const sample=normalized.split('\n',1)[0]||'';
 const delimiters=[',',';','\t'];const delim=delimiters.sort((x,y)=>(sample.split(y).length-sample.split(x).length))[0];
 const rows=[];let row=[],field='',quoted=false;const src=normalized;
 for(let i=0;i<src.length;i++){const ch=src[i];if(quoted){if(ch==='"'&&src[i+1]==='"'){field+='"';i++;}else if(ch==='"')quoted=false;else field+=ch;}else if(ch==='"')quoted=true;else if(ch===delim){row.push(field);field='';}else if(ch==='\n'){row.push(field.replace(/\r$/,''));if(row.some(x=>String(x).trim()))rows.push(row);row=[];field='';}else field+=ch;}
 if(field.length||row.length){row.push(field.replace(/\r$/,''));if(row.some(x=>String(x).trim()))rows.push(row);}
 const clean=x=>String(x??'').replace(/^\uFEFF/,'').replace(/[\u200B-\u200D\uFEFF]/g,'').replace(/\u00A0/g,' ').trim().replace(/^"|"$/g,'');
 const key=x=>clean(x).normalize('NFKC').replace(/[\s_-]+/g,'').toLowerCase();
 const headerIndex=rows.findIndex(r=>r.some(x=>/^Location Type$/i.test(clean(x)))&&r.some(x=>/^Indicators$/i.test(clean(x)))&&r.some(x=>/^All$/i.test(clean(x))));
 if(headerIndex<0)throw Error('Could not find the header row. First row detected: '+(rows[0]||[]).map(clean).join(' | '));
 const h=rows[headerIndex].map(clean),di=h.findIndex(x=>/^Location Type$/i.test(x)),mi=h.findIndex(x=>/^Indicators$/i.test(x)),ai=h.findIndex(x=>/^All$/i.test(x));
 const parseDate=x=>{const s=clean(x);let m=s.match(/(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})/);if(!m)return null;let y=Number(m[3]);if(y<100)y+=y>=70?1900:2000;const d=new Date(y,Number(m[1])-1,Number(m[2]),12);return Number.isNaN(d.getTime())?null:ymd(d);};
 const dateCols=h.map((v,i)=>({date:parseDate(v),i})).filter(x=>x.date);
 if(dateCols.length!==7)throw Error('Found '+dateCols.length+' daily date columns (expected 7). Headers detected: '+h.join(' | '));
 const dataRows=rows.slice(headerIndex+1),num=x=>{const raw=String(x??'').replace(/[$,\s]/g,'');const n=Number(raw);return raw!==''&&Number.isFinite(n)?n:0;};
 const forecast=dataRows.filter(r=>key(r[mi])==='forecasted'),summary=forecast.find(r=>key(r[di])==='summary');
 if(!summary){const examples=dataRows.slice(0,5).map(r=>'['+clean(r[di])+' | '+clean(r[mi])+' | '+clean(r[ai])+']').join('; ');throw Error('Found the headers and dates, but could not identify the Summary / Forecasted row. Parsed '+dataRows.length+' data rows using delimiter '+JSON.stringify(delim)+'. Samples: '+(examples||'none')+'.');}
 const departments={};forecast.forEach(r=>{const name=String(r[di]||'').trim();if(name&&name.toLowerCase()!=='summary')departments[name]={weekly:num(r[ai]),daily:Object.fromEntries(dateCols.map(d=>[d.date,num(r[d.i])]))};});
 return {weekStart:dateCols[0].date,dates:dateCols.map(x=>x.date),store:num(summary[ai]),daily:Object.fromEntries(dateCols.map(d=>[d.date,num(summary[d.i])])),departments};
}
function p3bLabor(){
 const schedule=$('schedule');if(!schedule)return;let root=$('gsmP3LaborPlanning');if(!root){root=document.createElement('div');root.id='gsmP3LaborPlanning';root.className='card';const anchor=$('gsmP3StaffingSettings')?.closest('.card');if(anchor)anchor.parentNode.insertBefore(root,anchor);else schedule.append(root);}root.innerHTML='';
 const days=laborWeekDays(),key=days[0],week=laborForecasts()[key]||{departments:{}},actual=laborHoursForWeek(days),first=new Date(key+'T12:00:00');
 const title=document.createElement('h2');title.textContent='Labor Planning';root.append(title);
 const intro=document.createElement('p');intro.className='muted';intro.textContent='Import your weekly Metrics CSV to load store and department forecasts, including daily targets. Scheduled hours are calculated from the employee schedule.';root.append(intro);
 const period=document.createElement('div');period.className='small';period.textContent=first.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})+' – '+new Date(days[6]+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});root.append(period);
 const choose=document.createElement('button');choose.type='button';choose.className='secondary';choose.textContent='Import Metrics CSV';const input=document.createElement('input');input.type='file';input.accept='.csv,text/csv';input.hidden=true;choose.onclick=()=>input.click();root.append(choose,input);
 const preview=document.createElement('div');root.append(preview);
 input.onchange=async()=>{const f=input.files?.[0];if(!f)return;try{const data=parseLaborCsv(await f.text());preview.innerHTML='';const box=document.createElement('div');box.style.cssText='padding:12px;margin:10px 0;border:1px solid var(--line);border-radius:12px;background:var(--soft)';
  const h=document.createElement('h3');h.textContent='Review forecast import';box.append(h);const p=document.createElement('p');p.className='small';p.textContent=data.weekStart+' through '+data.dates[6]+' · '+Object.keys(data.departments).length+' departments';box.append(p);
  const metric=document.createElement('div');metric.className='metric';metric.innerHTML='<div class="muted">Store weekly forecast</div><div class="value">'+data.store.toFixed(2)+' hrs</div>';box.append(metric);
  const list=document.createElement('p');list.className='small';list.textContent=Object.entries(data.departments).map(([n,v])=>n+': '+v.weekly.toFixed(2)).join(' · ');box.append(list);
  const note=document.createElement('p');note.className='small';note.textContent=data.weekStart===key?'This matches the selected schedule week.':'This is a different week. Import will save to the CSV week.';box.append(note);
  const ok=document.createElement('button');ok.type='button';ok.className='primary';ok.textContent='Confirm & Import';const cancel=document.createElement('button');cancel.type='button';cancel.className='secondary';cancel.textContent='Cancel';box.append(ok,cancel);preview.append(box);
  ok.onclick=()=>{const all=laborForecasts();all[data.weekStart]={store:String(data.store),departments:Object.fromEntries(Object.entries(data.departments).map(([n,v])=>[n,String(v.weekly)])),dailyStore:data.daily,dailyDepartments:Object.fromEntries(Object.entries(data.departments).map(([n,v])=>[n,v.daily])),source:f.name,importedAt:new Date().toISOString()};saveLaborForecasts(all);schedDate=parseYmd(data.weekStart);if($('schedDate'))$('schedDate').value=data.weekStart;p3bLabor();};cancel.onclick=()=>{preview.innerHTML='';input.value='';};
 }catch(e){preview.textContent='Could not read CSV: '+e.message;preview.style.color='var(--red)';}};
 const pulse=$('gsmLaborPulseCard');
 if(pulse){
  const fmt=n=>Number(n).toFixed(1),signed=n=>(n>0?'+':'')+fmt(n);
  const put=(id,value)=>{const el=$(id);if(el)el.textContent=value;};
  const day=dayNow(),todayActual=actual.daily[day]||0,todayForecast=week.dailyStore?.[day],weekForecast=week.store===''||week.store===undefined?null:Number(week.store),variance=weekForecast===null?null:actual.storeHours-weekForecast;
  put('gsmLaborPulseWeek',new Date(key+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'})+' – '+new Date(days[6]+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'}));
  put('gsmLaborPulseScheduled',fmt(actual.storeHours));
  put('gsmLaborPulseForecast',weekForecast===null?'—':fmt(weekForecast));
  put('gsmLaborPulseVariance',variance===null?'—':signed(variance));
  put('gsmLaborPulseVarianceLabel',variance===null?'Import a forecast':variance>0?'hours over forecast':variance<0?'hours under forecast':'on forecast');
  const vEl=$('gsmLaborPulseVariance');if(vEl)vEl.style.color=variance===null?'var(--muted)':variance>0?'var(--red)':variance<0?'var(--green2)':'var(--ink)';
  put('gsmLaborPulseToday',"Today: "+fmt(todayActual)+" scheduled hours"+(todayForecast===undefined?' · no daily forecast':" · "+fmt(todayForecast)+" forecast · "+signed(todayActual-Number(todayForecast))+" variance"));
  const list=$('gsmLaborPulseDepartments');if(list){list.innerHTML='';const rows=Object.entries(week.departments||{}).map(([name,hours])=>({name,forecast:Number(hours),scheduled:actual.totals[name]||0,variance:(actual.totals[name]||0)-Number(hours)})).sort((a,b)=>Math.abs(b.variance)-Math.abs(a.variance)).slice(0,3);
   rows.forEach(r=>{const line=document.createElement('div');line.className='gsm-labor-pulse-dept';const n=document.createElement('span');n.textContent=r.name;const val=document.createElement('strong');val.textContent=signed(r.variance)+' hrs';val.style.color=r.variance>0?'var(--red)':r.variance<0?'var(--green2)':'var(--ink)';line.append(n,val);list.append(line);});
  }
 }
 const storeForecast=week.store===''||week.store===undefined?null:Number(week.store),store=document.createElement('div');store.className='metric';store.style.marginTop='12px';store.innerHTML='<div class="muted">Store scheduled hours</div><div class="value">'+actual.storeHours.toFixed(1)+'</div>';root.append(store);
 const sv=document.createElement('p');sv.className='small';sv.textContent=storeForecast===null?'No store forecast imported.': 'Store variance: '+(actual.storeHours-storeForecast>=0?'+':'')+(actual.storeHours-storeForecast).toFixed(1)+' hours';root.append(sv);
 const heading=document.createElement('h3');heading.textContent='Department labor';root.append(heading);
 const table=document.createElement('table');table.style.cssText='width:100%;border-collapse:collapse;font-size:13px';table.innerHTML='<thead><tr><th style="text-align:left;padding:7px">Department</th><th style="text-align:right;padding:7px">Scheduled</th><th style="text-align:right;padding:7px">Forecast</th><th style="text-align:right;padding:7px">Variance</th></tr></thead>';const body=document.createElement('tbody');
 [...new Set([...departments(),...Object.keys(actual.totals),...Object.keys(week.departments||{})])].sort().forEach(dept=>{const f=week.departments?.[dept],v=f===undefined||f===''?null:(actual.totals[dept]||0)-Number(f),tr=document.createElement('tr');[dept,(actual.totals[dept]||0).toFixed(1),f===undefined?'—':Number(f).toFixed(2),v===null?'—':(v>=0?'+':'')+v.toFixed(1)].forEach((x,i)=>{const td=document.createElement(i===0?'th':'td');td.textContent=x;td.style.cssText='padding:7px;border-top:1px solid var(--line);text-align:'+(i===0?'left':'right');if(i===3&&v!==null)td.style.color=v>0?'var(--red)':v<0?'var(--green2)':'var(--ink)';tr.append(td);});body.append(tr);});table.append(body);const wrap=document.createElement('div');wrap.style.overflowX='auto';wrap.append(table);root.append(wrap);
 const dh=document.createElement('h3');dh.textContent='Daily forecast vs. scheduled';dh.style.marginTop='16px';root.append(dh);const daily=document.createElement('table');daily.style.cssText='width:100%;border-collapse:collapse;font-size:12px';daily.innerHTML='<thead><tr><th style="text-align:left;padding:7px">Day</th><th style="text-align:right;padding:7px">Forecast</th><th style="text-align:right;padding:7px">Scheduled</th><th style="text-align:right;padding:7px">Variance</th></tr></thead>';const db=document.createElement('tbody');
 days.forEach(day=>{const f=week.dailyStore?.[day],s=actual.daily[day]||0,v=f===undefined?null:s-Number(f),tr=document.createElement('tr');[new Date(day+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'numeric',day:'numeric'}),f===undefined?'—':Number(f).toFixed(2),s.toFixed(1),v===null?'—':(v>=0?'+':'')+v.toFixed(1)].forEach((x,i)=>{const td=document.createElement(i===0?'th':'td');td.textContent=x;td.style.cssText='padding:7px;border-top:1px solid var(--line);text-align:'+(i===0?'left':'right');if(i===3&&v!==null)td.style.color=v>0?'var(--red)':v<0?'var(--green2)':'var(--ink)';tr.append(td);});db.append(tr);});daily.append(db);const dw=document.createElement('div');dw.style.overflowX='auto';dw.append(daily);root.append(dw);
 if(!schedules.some(r=>(r.grid?.dates||[]).some(d=>days.includes(d)))){const n=document.createElement('p');n.className='muted';n.textContent='Import a weekly employee schedule to calculate scheduled labor hours.';root.append(n);}
}

function install(){
 if(!window.__p3ScheduleGoTabWrapped&&typeof goTab==='function'){
  const originalGoTab=goTab;goTab=function(id){if(id==='schedule'){if(window.__p3KeepScheduleDate)window.__p3KeepScheduleDate=false;else{schedDate=parseYmd(dayNow());if($('schedDate'))$('schedDate').value=dayNow();}}return originalGoTab(id);};window.__p3ScheduleGoTabWrapped=true;
 }
 const input=$('schedFile');if(input)input.accept='application/pdf,image/*,.pdf,.png,.jpg,.jpeg,.webp';
 const lab=document.querySelector('label[for="schedFile"]');if(lab)lab.textContent='PDF or image schedule';
 const card=$('schedFile')?.closest('.card');const desc=card?.querySelector('p.muted');if(desc)desc.textContent='Upload a weekly PDF or a photo/screenshot. PDFs with selectable text can populate the daily and weekly roster after review; photos and scanned PDFs are saved as viewable references.';
 if(!$('gsmP3ScheduleReview')){const panel=document.createElement('div');panel.id='gsmP3ScheduleReview';panel.hidden=true;$('schedStatus').parentNode.insertBefore(panel,$('schedStatus').nextSibling);}
 if(!$('gsmP3StaffingSettings')){const c=document.createElement('div');c.className='card';c.innerHTML='<h2>Schedule Settings · Minimum Staffing</h2><div id="gsmP3StaffingSettings"></div>';$('schedule').append(c);}
 $('schedImport').onclick=importPdf;
 const oldRoster=renderRoster;renderRoster=p3bRenderRoster;
 const oldSchedules=renderSchedules;renderSchedules=function(){oldSchedules();p3bWeekly();p3bSettings();p3bLabor();updateStaffingSnapshot();};
 const oldSnapshot=renderStoreSnapshot;renderStoreSnapshot=function(){oldSnapshot();const rr=getRoster(dayNow()),seen=new Set();rr?.order.forEach(d=>(rr.groups[d]||[]).forEach(p=>seen.add(norm(disp(p.name)))));const el=$('snapshotAssociates');if(el)el.textContent=String(seen.size);};
 loadSchedules().then(pruneOldSchedules);
}
install();
})();
