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
 state.employeeDirectory.forEach(p=>{if(!Array.isArray(p.departments))p.departments=p.dept?[p.dept]:[];p.departments=[...new Set(p.departments.map(x=>String(x||'').trim()).filter(Boolean))];if(!p.id)p.id='emp-'+Date.now()+'-'+Math.random().toString(36).slice(2,7);delete p.days;delete p.from;delete p.to;delete p.notes;delete p.dept;delete p.job;});
}
function checkboxes(selected){
 const root=$('p3EmployeeDepartments');root.innerHTML='';
 departments().forEach(d=>{const label=document.createElement('label');label.className='day-choice';label.style.cssText='display:flex;align-items:center;gap:8px;margin:5px 0';const cb=document.createElement('input');cb.type='checkbox';cb.name='p3Dept';cb.value=d;cb.checked=(selected||[]).includes(d);const span=document.createElement('span');span.textContent=d;label.append(cb,span);root.append(label);});
 if(!root.children.length)root.innerHTML='<p class="small muted">Create or import department names before assigning employees.</p>';
}
function selected(){return [...document.querySelectorAll('input[name="p3Dept"]:checked')].map(x=>x.value);}
function find(name){const n=norm(displayName(name));return state.employeeDirectory.find(p=>norm(p.name)===n)||null;}
function similar(name){const n=norm(displayName(name)).split(' ');return state.employeeDirectory.find(p=>{const q=norm(p.name).split(' ');return n.length>=2&&q.length>=2&&n.every(x=>q.includes(x));})||null;}
let editing=null;
function open(p){
 $('employeeFormWrap').style.display='block';$('showEmployeeForm').style.display='none';
 $('employeeName').value=p?.name||'';$('employeePhone').value=p?.phone||'';
 $('saveEmployeeProfile').textContent=p?'Save changes':'Add employee';
 $('employeeEditBanner').textContent=p?'Editing '+p.name:'';$('employeeEditBanner').style.display=p?'block':'none';
 checkboxes(p?.departments||[]);
}
function close(){editing=null;$('employeeName').value='';$('employeePhone').value='';$('employeeFormWrap').style.display='none';$('showEmployeeForm').style.display='';$('employeeEditBanner').style.display='none';$('saveEmployeeProfile').textContent='Add employee';}
function render(){
 migrate();const root=$('employeeDirectory');if(!root)return;fillCallinEmployees();if(typeof renderTasks==='function')renderTasks();
 $('employeeDirectoryCount').textContent=state.employeeDirectory.length+' employee'+(state.employeeDirectory.length===1?'':'s');root.innerHTML='';
 if(!state.employeeDirectory.length){root.innerHTML='<p class="muted">No employee profiles added yet.</p>';return;}
 state.employeeDirectory.slice().sort((a,b)=>a.name.localeCompare(b.name)).forEach(p=>{
  const card=document.createElement('div');card.className='task';card.style.alignItems='flex-start';const details=document.createElement('div');details.style.flex='1';
  const name=document.createElement('strong');name.textContent=p.name;name.style.cssText='font-size:14px;color:var(--ink)';details.append(name);
  const dept=document.createElement('div');dept.className='small';dept.textContent=(p.departments||[]).join(' · ')||'Department not assigned';details.append(dept);
  if(p.phone){const a=document.createElement('a');a.className='call-link';a.href=phoneHref(p.phone);a.textContent='☎ '+p.phone;details.append(a);}else{const x=document.createElement('div');x.className='small';x.textContent='No phone number entered';details.append(x);}
  const actions=document.createElement('div');actions.className='emp-actions';const edit=document.createElement('button');edit.className='secondary';edit.type='button';edit.textContent='Edit';edit.onclick=()=>{editing=p.id;open(p);};
  const del=document.createElement('button');del.className='secondary danger';del.type='button';del.textContent='×';del.setAttribute('aria-label','Permanently delete '+p.name);del.onclick=()=>remove(p.id);
  actions.append(edit,del);card.append(details,actions);root.append(card);
 });
}
async function remove(id){
 const p=state.employeeDirectory.find(x=>x.id===id);if(!p||!confirm('Permanently delete '+p.name+'? Future shifts will be removed and unfinished assigned tasks will return to Entire Department.'))return;
 const cutoff=new Date().toISOString().slice(0,10);
 for(const rec of schedules||[]){if(!rec.grid?.rows)continue;let changed=false;
  rec.grid.rows=rec.grid.rows.filter(row=>{if(norm(displayName(row.name))!==norm(p.name))return true;(rec.grid.dates||[]).filter(d=>d>=cutoff).forEach(d=>{if(row.shifts?.[d]){delete row.shifts[d];changed=true;}});return Object.keys(row.shifts||{}).length>0;});
  if(changed)await dbPut(rec);
 }
 try{const data=JSON.parse(localStorage.getItem(KEY)||'{}');(data.departments||[]).forEach(d=>(d.tasks||[]).forEach(t=>{if(!t.done&&!t.archived&&norm(t.assignedTo)===norm(p.name)){t.assignedTo='Entire Department';t.assignmentType='department';}}));localStorage.setItem(KEY,JSON.stringify(data));}catch(e){}
 state.employeeDirectory=state.employeeDirectory.filter(x=>x.id!==id);if(editing===id)close();save();render();if(typeof loadSchedules==='function')await loadSchedules();
}
function saveEmployee(){
 const name=$('employeeName').value.trim(),phone=$('employeePhone').value.trim(),depts=selected();
 if(!name){alert('Enter the employee name.');return;}if(!depts.length){alert('Choose at least one department.');return;}
 migrate();const old=state.employeeDirectory.find(x=>x.id===editing);
 if(old){const previous=old.departments||[];let chosen=depts;if(previous.some(x=>!depts.includes(x))){if(!confirm('Replace the employee’s existing department assignments? Choose Cancel to keep both old and new departments.'))chosen=[...new Set(previous.concat(depts))];}old.name=name;old.phone=phone;old.departments=chosen;}
 else{const match=find(name)||similar(name);if(match){if(confirm('Is '+name+' the same employee as '+match.name+'?')){match.phone=phone||match.phone;match.departments=[...new Set((match.departments||[]).concat(depts))];}else if(confirm('Create a separate profile for '+name+'?'))state.employeeDirectory.push({id:'emp-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),name,phone,departments:depts});}
 else state.employeeDirectory.push({id:'emp-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),name,phone,departments:depts});}
 close();save();render();
}
function parseCsv(text){
 const rows=[];let row=[],v='',q=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'&&q&&text[i+1]==='"'){v+='"';i++;}else if(c==='"')q=!q;else if(c===','&&!q){row.push(v);v='';}else if((c==='\n'||c==='\r')&&!q){if(c==='\r'&&text[i+1]==='\n')i++;row.push(v);if(row.some(x=>x.trim()))rows.push(row);row=[];v='';}else v+=c;}row.push(v);if(row.some(x=>x.trim()))rows.push(row);return rows;
}
async function importCsv(file){
 const status=$('p3CsvStatus');try{const rows=parseCsv(await file.text());if(rows.length<2){status.textContent='No employee rows found.';return;}
  const heads=rows.shift().map(x=>x.trim().toLowerCase()),idx=(...k)=>heads.findIndex(x=>k.includes(x)),ni=idx('name','employee','employee name','associate'),di=idx('department','dept','departments'),pi=idx('phone','phone number','mobile');
  if(ni<0){status.textContent='CSV needs a Name or Employee column.';return;}
  let added=0,updated=0;
  rows.forEach(r=>{const name=(r[ni]||'').trim();if(!name)return;const ds=di<0?[]:String(r[di]||'').split(/[;|]/).map(x=>x.trim()).filter(Boolean),phone=pi<0?'':String(r[pi]||'').trim();let p=find(name)||similar(name);
   if(p){if(confirm(name+' may match '+p.name+'. Update that existing profile?')){p.phone=phone||p.phone;p.departments=[...new Set((p.departments||[]).concat(ds))];updated++;}else if(confirm('Create a separate profile for '+name+'?')){state.employeeDirectory.push({id:'emp-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),name,phone,departments:ds});added++;}}
   else if(confirm('Add '+name+' to the employee directory?')){state.employeeDirectory.push({id:'emp-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),name,phone,departments:ds});added++;}
  });
  save();render();status.textContent='Added '+added+' employee(s); updated '+updated+' existing profile(s).';$('p3EmployeeCsv').value='';
 }catch(e){status.textContent='Could not read this CSV file.';}
}
function install(){
 migrate();
 const card=document.querySelector('#people .card'),intro=card?.querySelector('p.muted');if(intro)intro.textContent='Employee name, department assignments, and phone number. Saved on this device.';
 const form=$('employeeFormWrap');if(form&&!$('p3EmployeeDepartments')){
  const label=document.createElement('label');label.textContent='Department(s)';const box=document.createElement('div');box.id='p3EmployeeDepartments';box.style.margin='8px 0 12px';
  $('employeePhone').insertAdjacentElement('afterend',label);label.insertAdjacentElement('afterend',box);
 }
 ['employeeDays','employeeAvailableFrom','employeeAvailableTo','employeeAvailabilityNotes'].forEach(id=>{document.querySelectorAll('[name="'+id+'"],#'+id).forEach(el=>{const wrap=el.closest('.availability-days')||el.closest('.grid')||el.closest('label')||el;wrap.style.display='none';});});
 const oldAvailLabel=document.querySelector('label[for="employeeAvailabilityNotes"]');if(oldAvailLabel)oldAvailLabel.style.display='none';
 if(card&&!$('p3CsvWrap')){const w=document.createElement('div');w.id='p3CsvWrap';w.style.cssText='margin-top:14px;padding-top:12px;border-top:1px solid var(--line)';w.innerHTML='<strong>Import employee list</strong><p class="small muted">CSV columns: Name, Department, Phone. Each new employee and possible name match will be confirmed before saving.</p><input id="p3EmployeeCsv" type="file" accept=".csv,text/csv"><div class="small" id="p3CsvStatus" aria-live="polite"></div>';card.append(w);$('p3EmployeeCsv').addEventListener('change',e=>{if(e.target.files[0])importCsv(e.target.files[0]);});}
 $('showEmployeeForm').onclick=()=>{editing=null;open(null);};$('cancelEmployeeEdit').onclick=close;$('saveEmployeeProfile').onclick=saveEmployee;
 if(typeof renderEmployeeDirectory==='function')renderEmployeeDirectory=render;
 render();
}
install();
})();
