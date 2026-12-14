/* Command Center component enhancement. Data is read from existing dashboard state/DOM; no business data is fabricated. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const home=$('today');if(!home||home.dataset.ccEnhanced==='1')return;home.dataset.ccEnhanced='1';
 const main=home.querySelector('.home-dashboard-main');if(!main)return;
 const text=id=>($(id)?.textContent||'').trim();
 const num=id=>{const v=text(id).replace(/,/g,'').match(/-?\d+(?:\.\d+)?/);return v?Number(v[0]):null;};
 const moneyText=v=>{const s=String(v||'').trim();return s&&s!=='—'&&s!=='-'?s:'—';};
 const safe=(v)=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 function ensureNavLayer(){
  const nav=$('storeSectionNav');if(!nav)return;
  /* Keep the sidebar inside <main> so it participates in the same document
     layout and natural page scroll as the dashboard panels. Never portal it
     to <body>: doing so places it after the dashboard and breaks the grid. */
  const main=document.querySelector('main');
  if(main&&nav.parentElement!==main){
   const firstPanel=main.querySelector(':scope > .panel');
   main.insertBefore(nav,firstPanel||null);
  }
  delete nav.dataset.ccPortal;
 }
 function ensureNavScrollRegion(){
  const nav=$('storeSectionNav');if(!nav)return;
  let region=nav.querySelector(':scope > .cc-nav-scroll-region');
  if(!region){region=document.createElement('div');region.className='cc-nav-scroll-region';}
  const close=nav.querySelector(':scope > .mobile-nav-close');
  const quick=nav.querySelector(':scope > .cc-quick-access');
  [...nav.children].forEach(child=>{
   if(child===region||child===close)return;
   region.appendChild(child);
  });
  if(quick&&quick.parentElement!==region)region.appendChild(quick);
  if(region.parentElement!==nav)nav.insertBefore(region,close||null);
 }

 function addHeader(){
  const header=document.querySelector('header.manager-header');if(!header||header.querySelector('.cc-brand-badge'))return;
  const badge=document.createElement('div');badge.className='cc-brand-badge';badge.innerHTML='<div>JayC<small>FOOD STORES</small></div>';
  const store=document.createElement('div');store.className='cc-store-badge';store.innerHTML='<span aria-hidden="true" style="font-size:22px">▣</span><span><b>Odon, IN</b><small>Store Manager</small></span>';
  const help=$('gsmQuickHelp');header.insertBefore(badge,header.firstChild);header.insertBefore(store,help||null);
 }
 function snapshot(){
  const card=$('gsmDailySnapshotCard'),list=card?.querySelector('.gsm-daily-snapshot-list');if(!card||!list)return;
  let metrics=card.querySelector('.cc-snapshot-metrics');
  if(!metrics){metrics=document.createElement('div');metrics.className='cc-snapshot-metrics';card.querySelector('.row')?.insertAdjacentElement('afterend',metrics);}
  const scheduled=text('gsmDailyAssociatesStatus').match(/\d+/)?.[0]||'0';
  const check=text('gsmDailyChecklistStatus').match(/\d+\s*\/\s*\d+/)?.[0]||text('snapshotChecklistMetric')||'—';
  const open=text('snapshotTaskOpen')||text('snapshotOpenTasks')||'0',late=text('snapshotTaskOverdue')||text('snapshotOverdueTasks')||'0';
  const vals=[[''+scheduled,'Scheduled'],[check,'Checklists'],[open,'Open Tasks'],[late,'Overdue']];
  const sig=JSON.stringify(vals);if(metrics.dataset.sig!==sig){metrics.dataset.sig=sig;metrics.innerHTML=vals.map(([v,l])=>'<div class="cc-mini-metric"><strong>'+safe(v)+'</strong><span>'+l+'</span></div>').join('');}
  const buttons=[...list.querySelectorAll('button')];
  buttons.forEach(b=>{const label=b.innerText||'';const hide=/Yesterday's Sales|Sales vs Last Year|Labor Planning/i.test(label);b.classList.toggle('cc-hide-shortcut',hide);});
  // Preserve the existing sales values in the Sales Performance module and keep the snapshot focused on today's operations.
  const order=['Daily Checklists','Scheduled Associates','9 AM Conference Call'];
  const visible=order.map(label=>buttons.find(b=>(b.innerText||'').includes(label))).filter(Boolean);
  const hidden=buttons.filter(b=>b.classList.contains('cc-hide-shortcut'));
  const desired=[...visible,...hidden],current=[...list.children];
  if(desired.length===current.length&&desired.some((node,i)=>node!==current[i]))desired.forEach(node=>list.appendChild(node));
 }
 function sales(){
  const card=$('salesPerformance');if(!card)return;
  let kpis=card.querySelector('.cc-sales-kpis');
  if(!kpis){kpis=document.createElement('div');kpis.className='cc-sales-kpis';card.querySelector('.reference-section-title')?.insertAdjacentElement('afterend',kpis);}
  const value=moneyText(text('salesPerformanceValue'));
  const pct=moneyText(text('salesPerformancePct'));
  const goal=text('salesPerformanceGoalText');
  const ly=(goal.match(/\$[\d,.]+/)||[])[0]||'—';
  const change=pct==='—'?'—':pct;
  const vals=[['Yesterday’s Sales',value],['Last Year',ly],['% Change',change]];
  const sig=JSON.stringify(vals);if(kpis.dataset.sig!==sig){kpis.dataset.sig=sig;kpis.innerHTML=vals.map(([l,v])=>'<div class="cc-sales-kpi"><strong>'+safe(v)+'</strong><span>'+safe(l)+'</span></div>').join('');}
  const history=$('salesHistory');if(history){
   history.setAttribute('aria-label','Seven-day sales history');
   history.querySelectorAll('.sales-day').forEach(d=>{const bar=d.querySelector('span');if(bar&&!d.querySelector('b')){const val=bar.title||'';const b=document.createElement('b');const m=val.match(/\$[\d,.]+/);b.textContent=m?m[0]:'';d.appendChild(b);}});
   let shell=card.querySelector('.cc-sales-chart-shell');
   if(!shell){shell=document.createElement('div');shell.className='cc-sales-chart-shell';history.parentNode.insertBefore(shell,history);shell.appendChild(history);}
   let axis=shell.querySelector('.cc-sales-axis');if(!axis){axis=document.createElement('div');axis.className='cc-sales-axis';axis.setAttribute('aria-hidden','true');shell.insertBefore(axis,history);}
   const values=[...history.querySelectorAll('.sales-day span')].map(bar=>{const m=(bar.title||'').match(/\$([\d,]+(?:\.\d{1,2})?)/);return m?Number(m[1].replace(/,/g,'')):0;});
   const max=Math.max(0,...values),step=max>0?Math.ceil(max/3/1000)*1000:0,top=step*3;
   const fmt=n=>n>=1000?'$'+(n/1000).toFixed(n%1000===0?0:1)+'K':'$'+Math.round(n).toLocaleString();
   const axisSig=top+'|'+step;
   if(axis.dataset.sig!==axisSig){axis.dataset.sig=axisSig;axis.innerHTML=[top,step*2,step,0].map(n=>'<span>'+fmt(n)+'</span>').join('');}
   let legend=card.querySelector('.cc-sales-chart-legend');
   if(!legend){legend=document.createElement('div');legend.className='cc-sales-chart-legend';legend.innerHTML='<i aria-hidden="true"></i><span>Daily sales</span>';shell.insertAdjacentElement('afterend',legend);}
  }
 } function ring(node,pct,label){
  if(!node)return;let ring=node.querySelector('.cc-ring');if(!ring){ring=document.createElement('div');ring.className='cc-ring';node.prepend(ring);}
  const valid=Number.isFinite(pct),v=valid?Math.max(0,Math.min(100,pct)):0;
  const sig=(valid?Math.round(v):'—')+'|'+label;if(ring.dataset.sig!==sig){ring.dataset.sig=sig;ring.style.setProperty('--cc-pct',v+'%');ring.innerHTML='<div><strong>'+(valid?Math.round(v)+'%':'—')+'</strong><span>'+safe(label)+'</span></div>';}
 }
 function departments(){
  const card=$('gsmDepartmentHomeCard');if(!card)return;
  const expanded=$('gsmDeptHomeExpanded');if(expanded)expanded.hidden=false;
  const stats=card.querySelector('.gsm-dept-summary');
  const walk=text('gsmHomeWalkProgress'),m=walk.match(/(\d+)\s*\/\s*(\d+)/),pct=m&&Number(m[2])?100*Number(m[1])/Number(m[2]):null;
  if(stats){let viz=card.querySelector('.cc-dept-visual');if(!viz){viz=document.createElement('div');viz.className='cc-dept-visual';stats.insertAdjacentElement('beforebegin',viz);}ring(viz,pct,'Walk completion');
   let summary=viz.querySelector('.cc-dept-status-summary');if(!summary){summary=document.createElement('div');summary.className='cc-dept-status-summary';viz.appendChild(summary);}
   const done=m?Number(m[1]):0,total=m?Number(m[2]):0,remaining=Math.max(0,total-done),attention=num('gsmHomeOpenIssues')??0;
   const summarySig=[done,remaining,attention].join('|');
   if(summary.dataset.sig!==summarySig){summary.dataset.sig=summarySig;summary.innerHTML='<div><i>✓</i><span><b>'+done+'</b> Completed</span></div><div class="remaining"><i>●</i><span><b>'+remaining+'</b> Remaining</span></div><div class="attention"><i>!</i><span><b>'+attention+'</b> Need Attention</span></div>';}
  }
  let chips=card.querySelector('.cc-dept-statuses');if(!chips){chips=document.createElement('div');chips.className='cc-dept-statuses';const anchor=card.querySelector('#gsmDeptHomeExpanded');if(anchor)anchor.insertAdjacentElement('afterend',chips);else card.querySelector('button')?.insertAdjacentElement('beforebegin',chips);}
  const source=$('gsmDepartmentCards'),items=source?[...source.querySelectorAll('.gsm-dept-card')]:[];
  const rows=items.slice(0,5).map(el=>{const name=el.querySelector('h3,h2,strong,.gsm-dept-name')?.textContent?.trim()||'Department';const raw=(el.innerText||'').toLowerCase();const status=/critical|overdue|attention|issue/.test(raw)?'bad':/warning|pending|watch/.test(raw)?'warn':'ok';return {name,status};});
  const defaults=['Produce','Meat','Deli','Bakery','Grocery'];
  const final=rows.length?rows:defaults.map(name=>({name,status:'unknown'}));
  const sig=JSON.stringify(final);if(chips.dataset.sig!==sig){chips.dataset.sig=sig;chips.innerHTML=final.map(x=>'<div class="cc-dept-chip" data-status="'+x.status+'"><i></i>'+safe(x.name)+'</div>').join('');}
 }
 function labor(){
  const card=$('gsmLaborPulseCard');if(!card)return;
  let visual=card.querySelector('.cc-labor-visual');if(!visual){visual=document.createElement('div');visual.className='cc-labor-visual';card.querySelector('.gsm-labor-pulse-today')?.insertAdjacentElement('afterend',visual);}
  const scheduled=num('gsmLaborPulseScheduled'),forecast=num('gsmLaborPulseForecast'),variance=num('gsmLaborPulseVariance');
  const pct=scheduled!==null&&forecast!==null&&forecast>0?Math.min(100,scheduled/forecast*100):null;
  ring(visual,pct,'of forecast');
  let list=visual.querySelector('.cc-labor-dept-list');if(!list){list=document.createElement('div');list.className='cc-labor-dept-list';visual.appendChild(list);}
  const src=$('gsmLaborPulseDepartments');const rows=src?[...src.children].filter(x=>x.textContent.trim()).slice(0,4):[];
  const sig=rows.length?rows.map(x=>x.textContent.trim()).join('|'):'no-forecast-rows';if(list.dataset.sig!==sig){list.dataset.sig=sig;list.innerHTML=rows.length?rows.map(x=>'<div class="cc-labor-dept-row"><span>'+safe(x.querySelector('strong')?.textContent||x.firstElementChild?.textContent||'Department')+'</span><b>'+safe(x.lastElementChild?.textContent||x.textContent.trim())+'</b></div>').join(''):['Grocery','Deli','Produce'].map(name=>'<div class="cc-labor-dept-row"><span>'+name+'</span><b>Awaiting forecast</b></div>').join('');}
 }
 function staffing(){
  const card=$('gsm10Staffing');if(!card)return;
  const stats=card.querySelector('.gsm10-statgrid');if(!stats)return;
  let visual=card.querySelector('.cc-staffing-visual');if(!visual){visual=document.createElement('div');visual.className='cc-staffing-visual';stats.insertAdjacentElement('beforebegin',visual);}
  const first=stats.querySelector('.gsm10-stat strong')?.textContent||'',second=stats.querySelectorAll('.gsm10-stat strong')[1]?.textContent||'';
  const a=Number(first),b=Number(second),pct=Number.isFinite(a)&&Number.isFinite(b)&&a>0?Math.max(0,Math.min(100,b/a*100)):null;
  ring(visual,pct,'staffed');
 }
 function closeout(){
  const card=$('gsm10Closeout');if(!card)return;
  const checks=card.querySelector('.gsm10-checks');if(!checks)return;
  const inputs=[...checks.querySelectorAll('input[type=checkbox]')],done=inputs.filter(x=>x.checked).length,pct=inputs.length?Math.round(done/inputs.length*100):0;
  let meter=card.querySelector('.cc-closeout-meter');if(!meter){meter=document.createElement('div');meter.className='cc-closeout-meter';checks.insertAdjacentElement('beforebegin',meter);}
  const sig=done+'/'+inputs.length;if(meter.dataset.sig!==sig){meter.dataset.sig=sig;meter.innerHTML='<div class="cc-closeout-meter-head"><strong>'+pct+'%</strong><span>'+done+'/'+inputs.length+' Complete</span></div><div class="cc-closeout-meter-track"><i style="width:'+pct+'%"></i></div>';}
 }
 function addNotifications(){
  const header=document.querySelector('header.manager-header');if(!header||header.querySelector('.cc-notification-button'))return;
  const button=document.createElement('button');button.type='button';button.className='cc-notification-button';
  button.setAttribute('aria-label','Open priority alerts');button.title='Priority alerts';
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="cc-notification-count" aria-live="polite">0</span>';
  button.addEventListener('click',()=>{$('workspaceAlertCenter')?.scrollIntoView({behavior:'smooth',block:'center'});});
  header.insertBefore(button,header.querySelector('.cc-store-badge')||$('gsmQuickHelp')||null);
  const badge=button.querySelector('.cc-notification-count'),total=$('workspaceAlertTotal');
  const sync=()=>{const value=Number((text('workspaceAlertTotal').match(/\d+/)||[])[0]||0);badge.textContent=value>99?'99+':String(value);badge.hidden=value===0;button.setAttribute('aria-label',value+' priority alert'+(value===1?'':'s')+'. Open alerts');};
  sync();if(total)new MutationObserver(sync).observe(total,{childList:true,subtree:true,characterData:true});
 }
 function addQuickAccess(){
  const nav=$('storeSectionNav');if(!nav||nav.querySelector('.cc-quick-access'))return;
  const box=document.createElement('div');box.className='cc-quick-access';
  box.innerHTML='<div class="cc-quick-access-title">Quick Access</div>'+
   '<button type="button" data-tab="morningcall"><span aria-hidden="true">▣</span><span>Morning Conference Call</span></button>'+
   '<button type="button" data-tab="schedule" data-cc-labor="1"><span aria-hidden="true">◷</span><span>Labor Planning</span></button>'+
   '<button type="button" data-tab="departmentManagement"><span aria-hidden="true">☑</span><span>Open Walks</span></button>'+
   '<button type="button" data-tab="tasks"><span aria-hidden="true">☷</span><span>Task List</span></button>'+
   '<button type="button" data-tab="report"><span aria-hidden="true">▥</span><span>Reports</span></button>';
  box.addEventListener('click',event=>{
   const button=event.target.closest('button[data-tab]');if(!button)return;
   event.preventDefault();goTab(button.dataset.tab);
   if(button.hasAttribute('data-cc-labor'))setTimeout(()=>document.getElementById('gsmP3LaborPlanning')?.scrollIntoView({behavior:'smooth',block:'start'}),350);
  });
  nav.appendChild(box);
 }
 function run(){ensureNavLayer();addHeader();addNotifications();addQuickAccess();ensureNavScrollRegion();snapshot();sales();departments();labor();staffing();closeout();}
 let queued=false;const schedule=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;try{run()}catch(e){console.error('Command Center enhancement:',e)}})};
 run();
 const observer=new MutationObserver(schedule);observer.observe(home,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','checked','style']});
 document.addEventListener('change',e=>{if(e.target.matches('#gsm10Closeout input[type=checkbox]'))schedule();});
 setTimeout(run,600);setTimeout(run,1800);
})();