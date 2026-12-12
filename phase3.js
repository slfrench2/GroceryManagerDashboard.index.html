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
async function employeeImportRows(file){
 const ext=(file.name.split('.').pop()||'').toLowerCase();
 if(ext==='csv')return parseCsv(await file.text());
 if(ext==='xlsx'||ext==='xls'){
  const XLSX=await loadSheetJs(),book=XLSX.read(await file.arrayBuffer(),{type:'array'}),sheet=book.Sheets[book.SheetNames[0]];
  return XLSX.utils.sheet_to_json(sheet,{header:1,defval:'',raw:false});
 }
 if(ext==='pdf'||file.type==='application/pdf'){
  const lib=await loadPdfJs(),pdf=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise,all=[];
  for(let i=1;i<=Math.min(pdf.numPages,20);i++){
   const page=await pdf.getPage(i),tc=await page.getTextContent(),items=tc.items.filter(x=>x.str&&x.str.trim()).map(x=>({text:x.str.trim(),x:x.transform[4],y:x.transform[5]})).sort((a,b)=>b.y-a.y||a.x-b.x);
   const lines=[];items.forEach(it=>{let line=lines.find(x=>Math.abs(x.y-it.y)<4);if(!line){line={y:it.y,parts:[]};lines.push(line);}line.parts.push(it);});
   lines.sort((a,b)=>b.y-a.y).forEach(line=>{const text=line.parts.sort((a,b)=>a.x-b.x).map(x=>x.text).join(' ').replace(/\s+/g,' ').trim();if(text)all.push([text]);});
  }
  return all;
 }
 throw new Error('Use a CSV, Excel (.xlsx/.xls), or PDF file.');
}
async function importCsv(file){
 const status=$('p3CsvStatus');status.textContent='Reading file…';
 try{
  const rows=await employeeImportRows(file);if(rows.length<1){status.textContent='No employee rows found.';return;}
  const first=(rows[0]||[]).map(x=>String(x||'').trim().toLowerCase()),hasHeader=first.some(x=>['name','employee','employee name','associate'].includes(x));
  const headers=hasHeader?first:[],data=hasHeader?rows.slice(1):rows;
  const parsed=data.map(row=>{
   const cells=Array.isArray(row)?row.map(x=>String(x??'').trim()):[String(row||'').trim()];
   if(headers.length){
    const ix=(...keys)=>headers.findIndex(h=>keys.includes(h)),ni=ix('name','employee','employee name','associate'),di=ix('department','dept','departments'),pi=ix('phone','phone number','mobile');
    if(ni>=0)return {name:cells[ni]||'',departments:di<0?[]:String(cells[di]||'').split(/[;|/]/).map(x=>x.trim()).filter(Boolean),phone:pi<0?'':cells[pi]||''};
   }
   const raw=cells.join(' ').trim(),phone=(raw.match(/(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/)||[])[0]||'';
   const known=departments().sort((a,b)=>b.length-a.length),found=known.find(d=>raw.toLowerCase().includes(d.toLowerCase()));
   const clean=phone?raw.replace(phone,' '):raw,withoutDept=found?clean.replace(new RegExp(found,'ig'),' '):clean;
   const parts=cells.length>1?cells.filter(x=>x&&x!==phone&&!known.includes(x)):withoutDept.split(/\s{2,}|[,;|\t]/).map(x=>x.trim()).filter(Boolean);
   return {name:(parts[0]||withoutDept).replace(/\s+/g,' ').trim(),departments:found?[found]:parts.slice(1).filter(x=>known.includes(x)),phone};
  }).filter(x=>x.name);
  if(!parsed.length){status.textContent='No employee names could be identified. Use a Name column in the file.';return;}
  const missing=parsed.some(x=>!x.departments.length);let defaultDept='';if(missing){const opts=departments();if(opts.length===1)defaultDept=opts[0];else if(opts.length>1)defaultDept=prompt('Default department for imported entries without one? Choose from: '+opts.join(', '),'')||'';}
  let added=0,updated=0,skipped=0;
  parsed.forEach(item=>{if(!item.departments.length&&defaultDept&&departments().includes(defaultDept))item.departments=[defaultDept];if(!item.departments.length){skipped++;return;}
   const match=find(item.name)||similar(item.name);
   if(match){
    if(confirm(item.name+' may match '+match.name+'. Update that existing profile?')){match.phone=item.phone||match.phone;match.departments=[...new Set((match.departments||[]).concat(item.departments))];updated++;}
    else if(confirm('Create a separate profile for '+item.name+'?')){state.employeeDirectory.push({id:'emp-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),...item});added++;}
    else skipped++;
   }else if(confirm('Add '+item.name+' to the employee directory?')){state.employeeDirectory.push({id:'emp-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),...item});added++;}
   else skipped++;
  });
  save();render();status.textContent='Added '+added+' employee(s); updated '+updated+' existing profile(s); skipped '+skipped+'.';$('p3EmployeeCsv').value='';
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
 if(card&&!$('p3CsvWrap')){const w=document.createElement('div');w.id='p3CsvWrap';w.style.cssText='margin-top:14px;padding-top:12px;border-top:1px solid var(--line)';w.innerHTML='<strong>Import employee list</strong><p class="small muted">Supports CSV, Excel (.xlsx/.xls), and text-based PDF lists. Use Name, Department, and Phone columns when available.</p><input id="p3EmployeeCsv" type="file" accept=".csv,.xlsx,.xls,.pdf,text/csv,application/pdf"><div class="small" id="p3CsvStatus" aria-live="polite"></div>';card.append(w);$('p3EmployeeCsv').addEventListener('change',e=>{if(e.target.files[0])importCsv(e.target.files[0]);});}
 const oldImport=$('importEmployeesBtn');if(oldImport){oldImport.textContent='Import employee list';oldImport.onclick=()=>$('p3EmployeeCsv')?.click();}if($('employeeImportPanel'))$('employeeImportPanel').style.display='none';
 $('showEmployeeForm').onclick=()=>{editing=null;open(null);};$('cancelEmployeeEdit').onclick=close;$('saveEmployeeProfile').onclick=saveEmployee;
 if(typeof renderEmployeeDirectory==='function')renderEmployeeDirectory=render;
 render();
}
install();
})();
