/* Phase 3A — Employee Directory */
(function(){
'use strict';
const $=id=>document.getElementById(id),KEY='gsmDepartmentManagementV1';
const norm=s=>String(s||'').toLowerCase().replace(/,/g,' ').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const displayName=s=>{const p=String(s||'').split(',');return p.length>1?(p.slice(1).join(' ').trim()+' '+p[0].trim()).replace(/\s+/g,' ').trim():String(s||'').trim();};
function departments(){
 const out=[];
 try{const d=JSON.parse(localStorage.getItem(KEY)||'{}');(d.departments||[]).filter(x=>x.active!==false).forEach(x=>{if(x.name&&!out.includes(x.name))out.push(x.name);});}catch(e){}
 (schedules||[]).forEach(r=>(r.grid?.rows||[]).forEach(x=>{if(x.dept&&!out.includes(x.dept))out.push(x.dept);}));
 (state.employeeDirectory||[]).forEach(p=>(p.departments||[p.dept]).filter(Boolean).forEach(x=>{if(!out.includes(x))out.push(x);}));
 return out;
}
function migrate(){
 state.employeeDirectory=Array.isArray(state.employeeDirectory)?state.employeeDirectory:[];
 state.employeeDirectory.forEach(p=>{
  if(!Array.isArray(p.departments))p.departments=p.dept?[p.dept]:[];
  p.departments=[...new Set(p.departments.map(x=>String(x||'').trim()).filter(Boolean))];
  if(!p.primaryDepartment)p.primaryDepartment=p.departments[0]||'';
  if(!Array.isArray(p.secondaryDepartments))p.secondaryDepartments=p.departments.filter(x=>x!==p.primaryDepartment);
  p.secondaryDepartments=[...new Set(p.secondaryDepartments.filter(x=>x&&x!==p.primaryDepartment))];
  p.departments=[...new Set([p.primaryDepartment,...p.secondaryDepartments].filter(Boolean))];
  if(!p.id)p.id='emp-'+Date.now()+'-'+Math.random().toString(36).slice(2,7);
  delete p.days;delete p.from;delete p.to;delete p.notes;delete p.dept;delete p.job;
 });
}
function checkboxes(selected){
 const root=$('p3EmployeeDepartments');root.innerHTML='';
 departments().forEach(d=>{const label=document.createElement('label');label.className='day-choice';label.style.cssText='display:flex;align-items:center;gap:8px;margin:5px 0';const cb=document.createElement('input');cb.type='checkbox';cb.name='p3Dept';cb.value=d;cb.checked=(selected||[]).includes(d);const span=document.createElement('span');span.textContent=d;label.append(cb,span);root.append(label);});
 if(!root.children.length)root.innerHTML='<p class="small muted">Create or import department names before assigning employees.</p>';
}
function selected(){return [...document.querySelectorAll('input[name="p3Dept"]:checked')].map(x=>x.value);}
function find(name){const n=norm(displayName(name));return state.employeeDirectory.find(p=>!p.archivedAt&&norm(p.name)===n)||null;}
function similar(name){const n=norm(displayName(name)).split(' ');return state.employeeDirectory.find(p=>!p.archivedAt&&(()=>{const q=norm(p.name).split(' ');return n.length>=2&&q.length>=2&&n.every(x=>q.includes(x));})())||null;}
let editing=null;
function open(p){
 $('employeeFormWrap').style.display='block';$('showEmployeeForm').style.display='none';
 $('employeeName').value=p?.name||'';$('employeePhone').value=p?.phone||'';
 $('saveEmployeeProfile').textContent=p?'Save changes':'Add employee';
 $('employeeEditBanner').textContent=p?'Editing '+p.name:'';$('employeeEditBanner').style.display=p?'block':'none';
 checkboxes((p?.departments||[]).filter(d=>d!==(p?.primaryDepartment||p?.departments?.[0])));
 const primary=$('p3PrimaryDepartment');if(primary){primary.innerHTML='';departments().forEach(d=>{const o=document.createElement('option');o.value=d;o.textContent=d;primary.append(o);});primary.value=p?.primaryDepartment||p?.departments?.[0]||departments()[0]||'';}
}
function close(){editing=null;$('employeeName').value='';$('employeePhone').value='';$('employeeFormWrap').style.display='none';$('showEmployeeForm').style.display='';$('employeeEditBanner').style.display='none';$('saveEmployeeProfile').textContent='Add employee';}
function render(){
 migrate();const root=$('employeeDirectory');if(!root)return;fillCallinEmployees();const other=$('callinEmployee')?.querySelector('option[value="__other"]');if(other)other.remove();if(typeof renderTasks==='function')renderTasks();
 const active=state.employeeDirectory.filter(p=>!p.archivedAt);
 $('employeeDirectoryCount').textContent=active.length+' employee'+(active.length===1?'':'s');root.innerHTML='';
 if(!active.length){root.innerHTML='<p class="muted">No active employee profiles added yet.</p>';return;}
 active.slice().sort((a,b)=>a.name.localeCompare(b.name)).forEach(p=>{
  const card=document.createElement('div');card.className='task';card.style.alignItems='flex-start';const details=document.createElement('div');details.style.flex='1';
  const name=document.createElement('strong');name.textContent=p.name;name.style.cssText='font-size:14px;color:var(--ink)';details.append(name);
  const dept=document.createElement('div');dept.className='small';dept.textContent='Primary: '+(p.primaryDepartment||p.departments?.[0]||'Not assigned')+((p.secondaryDepartments||[]).length?' · Secondary: '+p.secondaryDepartments.join(', '):'');details.append(dept);
  const history=[...(state.callInHistory||[]),...(state.callIns||[])].filter(x=>norm(x.name)===norm(p.name)&&new Date((x.date||ymd(new Date()))+'T12:00:00')>=new Date(new Date().setFullYear(new Date().getFullYear()-1)));
  if(history.length){const disclosure=document.createElement('details');disclosure.style.marginTop='6px';const summary=document.createElement('summary');summary.className='small';summary.textContent='12-Month Attendance · '+history.length+' exception(s)';disclosure.append(summary);const counts={};history.forEach(x=>{const k=x.type==='late'?'Late Arrival':x.type==='no-show'?'No-Show':'Call-In';counts[k]=(counts[k]||0)+1;});const totals=document.createElement('div');totals.className='small';totals.textContent=Object.entries(counts).map(([k,v])=>k+': '+v).join(' · ');disclosure.append(totals);history.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).forEach(x=>{const line=document.createElement('div');line.className='small';line.textContent=(x.date||'')+' · '+(CALLIN_LABEL[x.type]||x.type)+(x.time?' · '+x.time:'')+(x.notes?' · '+x.notes:'');disclosure.append(line);});details.append(disclosure);}
  if(p.phone){const a=document.createElement('a');a.className='call-link';a.href=phoneHref(p.phone);a.textContent='☎ '+p.phone;details.append(a);}else{const x=document.createElement('div');x.className='small';x.textContent='No phone number entered';details.append(x);}
  const actions=document.createElement('div');actions.className='emp-actions';const edit=document.createElement('button');edit.className='secondary';edit.type='button';edit.textContent='Edit';edit.onclick=()=>{editing=p.id;open(p);};
  const del=document.createElement('button');del.className='secondary danger';del.type='button';del.textContent='Archive';del.setAttribute('aria-label','Archive '+p.name);del.onclick=()=>remove(p.id);
  actions.append(edit,del);card.append(details,actions);root.append(card);
 });
}
async function remove(id){
 const p=state.employeeDirectory.find(x=>x.id===id);if(!p||p.archivedAt||!confirm('Archive '+p.name+'? Their profile and history will be retained.'))return;
 p.archivedAt=new Date().toISOString();p.active=false;
 try{const data=JSON.parse(localStorage.getItem(KEY)||'{}');(data.departments||[]).forEach(d=>(d.tasks||[]).forEach(t=>{if(!t.done&&!t.archived&&norm(t.assignedTo)===norm(p.name)){t.assignedTo='Entire Department';t.assignmentType='department';}}));localStorage.setItem(KEY,JSON.stringify(data));}catch(e){}
 if(editing===id)close();save();render();if(typeof loadSchedules==='function')await loadSchedules();
}
function saveEmployee(){
 const name=$('employeeName').value.trim(),phone=$('employeePhone').value.trim(),chosen=selected(),primary=$('p3PrimaryDepartment')?.value||chosen[0]||'',depts=[primary,...chosen.filter(x=>x!==primary)].filter(Boolean);
 if(!name){alert('Enter the employee name.');return;}if(!depts.length){alert('Choose at least one department.');return;}
 migrate();const old=state.employeeDirectory.find(x=>x.id===editing);
 if(old){
  const previous=old.departments||[],primary=depts[0]||old.primaryDepartment||'';
  if(old.primaryDepartment&&primary!==old.primaryDepartment&&!confirm('Change primary department from '+old.primaryDepartment+' to '+primary+'?')){alert('Primary department was not changed.');return;}
  old.name=name;old.phone=phone;old.primaryDepartment=primary;old.secondaryDepartments=depts.filter(x=>x!==primary);old.departments=[primary,...old.secondaryDepartments].filter(Boolean);
 }else{
  const match=find(name)||similar(name)||state.employeeDirectory.find(x=>x.archivedAt&&norm(x.name)===norm(name));
  if(match&&match.archivedAt){
   if(confirm('Restore archived employee '+match.name+'? Their saved phone number and department assignments will be restored.')){
    match.archivedAt='';delete match.active;match.name=name;match.phone=phone||match.phone;
    if(!match.primaryDepartment){match.primaryDepartment=match.departments?.[0]||depts[0]||'';match.secondaryDepartments=(match.departments||[]).filter(x=>x!==match.primaryDepartment);}
   }
  }else if(match){
   if(confirm('Is '+name+' the same employee as '+match.name+'?')){match.phone=phone||match.phone;match.secondaryDepartments=[...new Set([...(match.secondaryDepartments||[]),...depts.filter(x=>x!==match.primaryDepartment)])];match.departments=[match.primaryDepartment,...match.secondaryDepartments].filter(Boolean);}
   else if(confirm('Create a separate profile for '+name+'?'))state.employeeDirectory.push({id:'emp-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),name,phone,primaryDepartment:depts[0]||'',secondaryDepartments:depts.slice(1),departments:depts});
  }else state.employeeDirectory.push({id:'emp-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),name,phone,primaryDepartment:depts[0]||'',secondaryDepartments:depts.slice(1),departments:depts});
 }
 close();save();render();
}
function parseCsv(text){
 const rows=[];let row=[],v='',q=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'&&q&&text[i+1]==='"'){v+='"';i++;}else if(c==='"')q=!q;else if(c===','&&!q){row.push(v);v='';}else if((c==='\n'||c==='\r')&&!q){if(c==='\r'&&text[i+1]==='\n')i++;row.push(v);if(row.some(x=>x.trim()))rows.push(row);row=[];v='';}else v+=c;}row.push(v);if(row.some(x=>x.trim()))rows.push(row);return rows;
}
async function loadSheetJs(){
 if(window.XLSX)return window.XLSX;
 await new Promise((resolve,reject)=>{const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';sc.onload=resolve;sc.onerror=()=>reject(new Error('Excel reader unavailable'));document.head.append(sc);});
 return window.XLSX;
}
function groupEmployeePdfLines(items){
 const lines=[];
 (items||[]).filter(x=>x&&x.str&&String(x.str).trim()).forEach(it=>{
  const x=Number(it.transform?.[4]||0),y=Number(it.transform?.[5]||0),width=Number(it.width||0);
  let line=lines.find(v=>Math.abs(v.y-y)<2.5);
  if(!line){line={y,items:[]};lines.push(line);}
  line.items.push({text:String(it.str).trim(),x,width,center:x+width/2});
 });
 return lines.map(line=>{
  line.items.sort((a,b)=>a.x-b.x);
  return {...line,text:line.items.map(x=>x.text).join(' ').replace(/\s+/g,' ').trim()};
 });
}
function validWallScheduleEmployeeName(value){
 const s=String(value||'').replace(/\s+/g,' ').trim();
 return /^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’.-]*(?:\s+[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’.-]*)*,\s*[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’.-]*(?:\s+[A-Za-zÀ-ÖØ-öø-ÿ0-9'’.-]+){0,2}$/u.test(s)
  && !/[\/\\0-9]/.test(s);
}
function validImportedEmployeeName(value,allowSingle){
 const s=String(value||'').replace(/\s+/g,' ').trim();
 if(!s||s.length>80||/[\/\\0-9:]/.test(s)||/\b(kroger|retail|supermarket|wall schedule|employee|associate|job|total|page)\b/i.test(s))return false;
 const parts=s.replace(/,/g,' ').split(/\s+/).filter(Boolean);
 return parts.length>=(allowSingle?1:2)&&parts.length<=6&&parts.every(x=>/^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’.-]*$/.test(x));
}
async function employeeImportRows(file){
 const ext=(file.name.split('.').pop()||'').toLowerCase();
 if(ext==='csv')return parseCsv(await file.text());
 if(ext==='xlsx'||ext==='xls'){
  const XLSX=await loadSheetJs(),book=XLSX.read(await file.arrayBuffer(),{type:'array'}),sheet=book.Sheets[book.SheetNames[0]];
  return XLSX.utils.sheet_to_json(sheet,{header:1,defval:'',raw:false});
 }
 if(ext==='pdf'||file.type==='application/pdf'){
  const lib=await loadPdfJs(),pdf=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise,all=[];
  const wallEntries=new Map(),wallRejected=[];let wallScheduleDetected=false,currentDepartment='';
  for(let pageNo=1;pageNo<=Math.min(pdf.numPages,20);pageNo++){
   const page=await pdf.getPage(pageNo),tc=await page.getTextContent(),items=(tc.items||[]).filter(x=>x.str&&x.str.trim());
   const lines=groupEmployeePdfLines(items);
   const pathLine=lines.find(line=>/^Kroger\/Retail\/Supermarket\//i.test(line.text));
   if(pathLine){
    const cut=pathLine.text.lastIndexOf('/');
    if(cut>=0)currentDepartment=pathLine.text.slice(cut+1).trim();
   }
   const employeeHeader=items.find(x=>String(x.str||'').trim().toLowerCase()==='employee');
   const jobHeader=items.find(x=>String(x.str||'').trim().toLowerCase()==='job');
   if(employeeHeader&&jobHeader){
    wallScheduleDetected=true;
    const empX=Number(employeeHeader.transform?.[4]||0)+Number(employeeHeader.width||0)/2;
    const jobX=Number(jobHeader.transform?.[4]||0)+Number(jobHeader.width||0)/2;
    const employeeColumnRight=(empX+jobX)/2;
    const headerY=Number(employeeHeader.transform?.[5]||0);
    lines.forEach(line=>{
     if(!(line.y<headerY-3))return;
     const left=line.items.filter(x=>x.center<employeeColumnRight);
     if(!left.length)return;
     const raw=left.map(x=>x.text).join(' ').replace(/\s+/g,' ').trim();
     if(!raw)return;
     if(/^Kroger\/Retail\/Supermarket\//i.test(raw)||/^(employee|job|total|page|wall schedule)$/i.test(raw))return;
     if(!validWallScheduleEmployeeName(raw)){
      if(/[A-Za-z]{2}/.test(raw))wallRejected.push({raw,reason:/[\/\\]/.test(raw)?'Store or department path, not an employee name.':/\d/.test(raw)?'Contains schedule numbers.':'Does not match the employee-name column format.'});
      return;
     }
     if(!currentDepartment){
      wallRejected.push({raw,reason:'The schedule department heading could not be identified.'});
      return;
     }
     const name=displayName(raw),key=norm(name);
     if(!wallEntries.has(key))wallEntries.set(key,{name,departments:[],phone:''});
     const entry=wallEntries.get(key);
     if(!entry.departments.includes(currentDepartment))entry.departments.push(currentDepartment);
    });
   }else{
    lines.sort((a,b)=>b.y-a.y).forEach(line=>{if(line.text)all.push([line.text]);});
   }
  }
  if(wallScheduleDetected){
   const uniqueRejected=new Map();wallRejected.forEach(x=>{const k=x.raw.toLowerCase();if(!uniqueRejected.has(k))uniqueRejected.set(k,x);});
   return {kind:'wallSchedule',items:[...wallEntries.values()].sort((a,b)=>a.name.localeCompare(b.name)),rejected:[...uniqueRejected.values()]};
  }
  return all;
 }
 throw new Error('Use a CSV, Excel (.xlsx/.xls), or PDF file.');
}
let pendingEmployeeImportRows=[];
function closeEmployeeImportReview(){
 const root=$('p3EmployeeImportReview');if(root)root.innerHTML='';
 pendingEmployeeImportRows=[];
}
function renderEmployeeImportReview(parsed,rejected,fileName){
 const root=$('p3EmployeeImportReview');if(!root)return;
 root.innerHTML='';pendingEmployeeImportRows=[];
 const unique=new Map();
 (parsed||[]).forEach(item=>{
  const name=displayName(item.name),key=norm(name);
  if(!name||!key)return;
  if(!unique.has(key))unique.set(key,{name,departments:[...new Set((item.departments||[]).map(x=>String(x||'').trim()).filter(Boolean))],phone:String(item.phone||'').trim()});
  else{
   const existing=unique.get(key);
   existing.departments=[...new Set(existing.departments.concat(item.departments||[]).map(x=>String(x||'').trim()).filter(Boolean))];
   if(!existing.phone&&item.phone)existing.phone=String(item.phone).trim();
  }
 });
 pendingEmployeeImportRows=[...unique.values()];
 const panel=document.createElement('div');panel.style.cssText='margin-top:12px;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--surface,var(--card))';
 const heading=document.createElement('strong');heading.textContent='Review employee import';panel.append(heading);
 const known=departments();
 const summary=document.createElement('p');summary.className='small muted';
 summary.textContent=pendingEmployeeImportRows.length+' valid employee name(s) · '+(rejected||[]).length+' rejected / uncertain entr'+((rejected||[]).length===1?'y':'ies')+'. Review names and departments before confirming.';
 panel.append(summary);
 const controls=[];
 pendingEmployeeImportRows.forEach((item,index)=>{
  const row=document.createElement('div');row.style.cssText='display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px;padding:10px 0;border-top:1px solid var(--line);align-items:start';
  const cb=document.createElement('input');cb.type='checkbox';cb.checked=true;cb.setAttribute('aria-label','Import '+item.name);cb.style.cssText='width:20px;height:20px;margin-top:24px';
  const fields=document.createElement('div');fields.style.minWidth='0';
  const nameLabel=document.createElement('label');nameLabel.textContent='Employee name';
  const nameInput=document.createElement('input');nameInput.type='text';nameInput.value=item.name;nameInput.autocomplete='off';nameLabel.append(nameInput);
  const deptLabel=document.createElement('label');deptLabel.textContent='Department(s), comma separated';
  const deptInput=document.createElement('input');deptInput.type='text';deptInput.value=item.departments.join(', ');deptInput.placeholder=known.join(', ')||'Enter department';deptLabel.append(deptInput);
  const phoneLabel=document.createElement('label');phoneLabel.textContent='Phone (optional)';
  const phoneInput=document.createElement('input');phoneInput.type='tel';phoneInput.value=item.phone||'';phoneLabel.append(phoneInput);
  const existing=state.employeeDirectory.find(p=>!p.archivedAt&&norm(displayName(p.name))===norm(item.name));
  if(existing){const note=document.createElement('div');note.className='small muted';note.textContent='Already in directory — selected departments will be merged into this profile.';fields.append(note);}
  fields.append(nameLabel,deptLabel,phoneLabel);row.append(cb,fields);panel.append(row);
  controls.push({cb,nameInput,deptInput,phoneInput});
 });
 if(rejected&&rejected.length){
  const details=document.createElement('details');details.style.cssText='margin-top:10px;padding:10px;border:1px solid var(--line);border-radius:10px';
  const summaryEl=document.createElement('summary');summaryEl.textContent='Rejected / uncertain entries ('+rejected.length+') — not imported';details.append(summaryEl);
  rejected.forEach(item=>{const line=document.createElement('p');line.className='small muted';line.style.margin='8px 0';line.textContent=item.raw+' — '+item.reason;details.append(line);});
  panel.append(details);
 }
 const actions=document.createElement('div');actions.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin-top:12px';
 const cancel=document.createElement('button');cancel.type='button';cancel.className='secondary';cancel.textContent='Cancel';cancel.onclick=()=>{closeEmployeeImportReview();$('p3EmployeeCsv').value='';};
 const add=document.createElement('button');add.type='button';add.className='primary';add.style.flex='1';add.textContent='Confirm and import selected';
 add.disabled=!pendingEmployeeImportRows.length;
 add.onclick=()=>{
  const selected=[];let invalid=false;
  controls.forEach(control=>{
   if(!control.cb.checked)return;
   const name=displayName(control.nameInput.value),deptList=control.deptInput.value.split(/[,;|]/).map(x=>x.trim()).filter(Boolean),phone=control.phoneInput.value.trim();
   if(!validImportedEmployeeName(name,false)){invalid=true;alert('Please correct the employee name "'+name+'". Store paths, headings, numbers, and shift text cannot be imported as names.');control.nameInput.focus();return;}
   if(!deptList.length||deptList.some(d=>/[\/\\]/.test(d))){invalid=true;alert('Enter valid department names (not a store path) for '+name+'.');control.deptInput.focus();return;}
   selected.push({name,departments:deptList,phone});
  });
  if(invalid)return;
  if(!selected.length){alert('Select at least one valid employee to import.');return;}
  let added=0,updated=0;
  selected.forEach(item=>{
   const match=state.employeeDirectory.find(p=>!p.archivedAt&&norm(displayName(p.name))===norm(item.name));
   if(match){
    const merged=[...new Set([...(match.departments||[]),match.primaryDepartment||'',...item.departments].filter(Boolean))];
    match.departments=merged;
    if(!match.primaryDepartment)match.primaryDepartment=merged[0]||'';
    match.secondaryDepartments=merged.filter(x=>x!==match.primaryDepartment);
    if(item.phone)match.phone=item.phone;
    updated++;
   }else{
    const primary=item.departments[0]||'';
    state.employeeDirectory.push({id:'emp-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),name:item.name,phone:item.phone||'',primaryDepartment:primary,secondaryDepartments:item.departments.filter(x=>x!==primary),departments:item.departments});
    added++;
   }
  });
  save();render();closeEmployeeImportReview();
  $('p3CsvStatus').textContent='Imported '+added+' new employee(s); updated '+updated+' existing profile(s). Rejected entries were not imported.';
  $('p3EmployeeCsv').value='';
 };
 panel.append(actions);actions.append(cancel,add);root.append(panel);
}
async function importCsv(file){
 const status=$('p3CsvStatus');status.textContent='Reading file…';
 try{
  const imported=await employeeImportRows(file);
  if(imported&&imported.kind==='wallSchedule'){
   renderEmployeeImportReview(imported.items,imported.rejected,file.name);
   status.textContent='Read MyTime Wall Schedule. Only names from the Employee column were selected; department headings were carried across continuation pages.';
   return;
  }
  const rows=imported;
  if(!Array.isArray(rows)||!rows.length){renderEmployeeImportReview([],[],file.name);status.textContent='No employee rows found.';return;}
  const first=(rows[0]||[]).map(x=>String(x||'').trim().toLowerCase()),hasHeader=first.some(x=>['name','employee','employee name','associate'].includes(x));
  const headers=hasHeader?first:[],data=hasHeader?rows.slice(1):rows,parsed=[],rejected=[];
  data.forEach(row=>{
   const cells=Array.isArray(row)?row.map(x=>String(x??'').trim()):[String(row||'').trim()];
   let item;
   if(headers.length){
    const ix=(...keys)=>headers.findIndex(h=>keys.includes(h)),ni=ix('name','employee','employee name','associate'),di=ix('department','dept','departments'),pi=ix('phone','phone number','mobile');
    if(ni>=0)item={name:cells[ni]||'',departments:di<0?[]:String(cells[di]||'').split(/[;|/]/).map(x=>x.trim()).filter(Boolean),phone:pi<0?'':cells[pi]||''};
   }
   if(!item){
    const raw=cells.join(' ').trim(),phone=(raw.match(/(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/)||[])[0]||'';
    const known=departments().sort((a,b)=>b.length-a.length),found=known.find(d=>raw.toLowerCase().includes(d.toLowerCase()));
    const clean=phone?raw.replace(phone,' '):raw,withoutDept=found?clean.replace(new RegExp(found,'ig'),' '):clean;
    const parts=cells.length>1?cells.filter(x=>x&&x!==phone&&!known.includes(x)):withoutDept.split(/\s{2,}|[,;|\t]/).map(x=>x.trim()).filter(Boolean);
    item={name:(parts[0]||withoutDept).replace(/\s+/g,' ').trim(),departments:found?[found]:parts.slice(1).filter(x=>known.includes(x)),phone};
   }
   if(!validImportedEmployeeName(item.name,hasHeader)){
    if(item.name)rejected.push({raw:item.name,reason:/[\/\\]/.test(item.name)?'Store or department path, not an employee name.':/\d/.test(item.name)?'Contains schedule numbers or shift details.':'Does not look like a full employee name.'});
    return;
   }
   item.name=displayName(item.name);
   parsed.push(item);
  });
  renderEmployeeImportReview(parsed,rejected,file.name);
  status.textContent='Review '+parsed.length+' employee name(s) and '+rejected.length+' rejected entr'+(rejected.length===1?'y':'ies')+'. Nothing has been saved yet.';
 }catch(e){status.textContent='Could not read this file: '+(e.message||'unsupported format');}
}
function install(){
 migrate();
 const card=document.querySelector('#people .card'),intro=card?.querySelector('p.muted');if(intro)intro.textContent='Employee name, department assignments, and phone number. Saved on this device.';
 const form=$('employeeFormWrap');if(form&&!$('p3EmployeeDepartments')){
  const primaryLabel=document.createElement('label');primaryLabel.htmlFor='p3PrimaryDepartment';primaryLabel.textContent='Primary Department';const primary=document.createElement('select');primary.id='p3PrimaryDepartment';primary.style.margin='6px 0 10px';
  const label=document.createElement('label');label.textContent='Secondary Departments';const box=document.createElement('div');box.id='p3EmployeeDepartments';box.style.margin='8px 0 12px';
  $('employeePhone').insertAdjacentElement('afterend',primaryLabel);primaryLabel.insertAdjacentElement('afterend',primary);primary.insertAdjacentElement('afterend',label);label.insertAdjacentElement('afterend',box);
 }
 ['employeeDays','employeeAvailableFrom','employeeAvailableTo','employeeAvailabilityNotes'].forEach(id=>{document.querySelectorAll('[name="'+id+'"],#'+id).forEach(el=>{const wrap=el.closest('.availability-days')||el.closest('.grid')||el.closest('label')||el;wrap.style.display='none';});});
 const daysWrap=document.querySelector('.availability-days');if(daysWrap?.previousElementSibling?.tagName==='LABEL')daysWrap.previousElementSibling.style.display='none';
 const oldAvailLabel=document.querySelector('label[for="employeeAvailabilityNotes"]');if(oldAvailLabel)oldAvailLabel.style.display='none';
 if(card&&!$('p3CsvWrap')){const w=document.createElement('div');w.id='p3CsvWrap';w.style.cssText='margin-top:14px;padding-top:12px;border-top:1px solid var(--line)';w.innerHTML='<strong>Import employee list</strong><p class="small muted">Supports MyTime Wall Schedule PDFs, CSV, and Excel (.xlsx/.xls). Wall Schedule PDFs use the Employee column and department section headings; review everything before importing.</p><input id="p3EmployeeCsv" type="file" accept=".csv,.xlsx,.xls,.pdf,text/csv,application/pdf"><div class="small" id="p3CsvStatus" aria-live="polite"></div><div id="p3EmployeeImportReview"></div>';card.append(w);$('p3EmployeeCsv').addEventListener('change',e=>{if(e.target.files[0])importCsv(e.target.files[0]);});}
 const oldImport=$('importEmployeesBtn');if(oldImport){oldImport.textContent='Import employee list';oldImport.onclick=()=>$('p3EmployeeCsv')?.click();}if($('employeeImportPanel'))$('employeeImportPanel').style.display='none';
 $('showEmployeeForm').onclick=()=>{editing=null;open(null);};$('cancelEmployeeEdit').onclick=close;$('saveEmployeeProfile').onclick=saveEmployee;
 if(typeof renderEmployeeDirectory==='function')renderEmployeeDirectory=render;
 render();
}
install();
})();
