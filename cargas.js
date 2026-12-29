/* Control de cargas · Entrenamientos · módulo independiente */
(function(){
'use strict';
if(typeof S==='undefined'||typeof cp!=='function'||typeof save!=='function'){
  console.error('Control de cargas: no se ha podido conectar con la aplicación principal.');return;
}
S.loadActivities=Array.isArray(S.loadActivities)?S.loadActivities:[];
let LC_EDIT=null;
const LC_COLORS={azul:'#2878c7',verde:'#269653',amarillo:'#e0b323',naranja:'#e87924',rojo:'#d83b3b',gris:'#77808b'};
const lcEsc=v=>typeof esc==='function'?esc(v):String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lcDate=d=>{if(!d)return '';const x=new Date(d+'T12:00:00');return isNaN(x)?d:x.toLocaleDateString('es-ES')};
const lcToday=()=>new Date().toISOString().slice(0,10);
const lcDay=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};
const lcDays=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/86400000);
const lcNum=v=>{if(v==null||v==='')return null;const n=Number(String(v).replace(',','.'));return Number.isFinite(n)?n:null};
const lcPlayers=()=>cp().slice();
function lcGet(id){return S.loadActivities.find(x=>x.id===id)||null}
function lcEnsure(a){a.entries=Array.isArray(a.entries)?a.entries:[];const ids=new Set(a.entries.map(x=>x.playerId));lcPlayers().forEach(p=>{if(!ids.has(p.id))a.entries.push({playerId:p.id,participated:false,minutes:'',rpe:'',reason:''})});return a}
function lcNew(){const a={id:uid(),season:SEASON,date:lcToday(),type:'training',title:'Entrenamiento',sourceType:'',sourceId:'',entries:lcPlayers().map(p=>({playerId:p.id,participated:false,minutes:'',rpe:'',reason:''})),createdAt:new Date().toISOString()};S.loadActivities.push(a);LC_EDIT=a.id;save();render()}
function lcSourceOptions(){let h='<option value="">Sin vincular</option>';(S.sessions||[]).filter(s=>s&&s.id).slice().sort((a,b)=>(b.f?.fecha||'').localeCompare(a.f?.fecha||'')).forEach(s=>{h+='<option value="session:'+lcEsc(s.id)+'">Entrenamiento planificado · '+lcEsc(s.f?.fecha||'sin fecha')+'</option>'});try{const ms=CO().matches||[];ms.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).forEach(m=>{h+='<option value="match:'+lcEsc(m.id)+'">Partido · J'+lcEsc(m.round)+' · '+lcEsc(tnm(m.home))+' - '+lcEsc(tnm(m.away))+' · '+lcEsc(m.date||'sin fecha')+'</option>'})}catch(e){}return h}
function lcSourceChange(a,v){if(!v){a.sourceType='';a.sourceId='';return}const [type,id]=v.split(':');const duplicate=S.loadActivities.find(x=>x.id!==a.id&&x.sourceType===type&&x.sourceId===id);if(duplicate){alert('Esta actividad ya tiene un registro de cargas. Abriremos el registro existente para evitar duplicados.');LC_EDIT=duplicate.id;render();return}a.sourceType=type;a.sourceId=id;if(type==='session'){const s=(S.sessions||[]).find(x=>x.id===id);if(s){a.date=s.f?.fecha||a.date;a.type='training';a.title=a.title||'Entrenamiento planificado'}}else if(type==='match'){try{const m=(CO().matches||[]).find(x=>x.id===id);if(m){a.date=m.date||a.date;a.type='match';a.title='Partido · '+tnm(m.home)+' - '+tnm(m.away)}}catch(e){}}
}
function lcDaily(pid,end){const map={};S.loadActivities.forEach(a=>{if(!a.date||a.date>end)return;const e=(a.entries||[]).find(x=>x.playerId===pid);if(!e||!e.participated)return;const m=lcNum(e.minutes),r=lcNum(e.rpe);if(m==null||r==null||m<=0||r<0||r>10)return;map[a.date]=(map[a.date]||0)+m*r});return map}

function lcMetrics(pid,end=lcToday()){
 // Solo cuentan los registros con participación y carga válida.
 const valid=S.loadActivities.filter(a=>{
  if(!a.date||a.date>end)return false;
  const e=(a.entries||[]).find(x=>x.playerId===pid);
  if(!e||!e.participated)return false;
  const m=lcNum(e.minutes),r=lcNum(e.rpe);
  return m!=null&&m>0&&r!=null&&r>=0&&r<=10;
 });
 if(!valid.length)return{ready:false,days:0,sma:null,ewma:null,status:'gris',label:'Sin datos',acute:0,chronic:0};
 const first=valid.map(a=>a.date).sort()[0];
 const days=Math.min(28,Math.max(1,lcDays(first,end)+1));
 const daily=lcDaily(pid,end);
 let acute=0,total28=0,ewA=0,ewC=0;
 for(let d=0;d<28;d++){
  const v=daily[lcDay(end,-d)]||0;
  total28+=v;
  if(d<7){
   acute+=v;
   ewA+=.28*Math.pow(1-.28,d)*v;
  }
  ewC+=.10*Math.pow(1-.10,d)*v;
 }
 ewA/=1-Math.pow(1-.28,7);
 ewC/=1-Math.pow(1-.10,28);
 const chronic=total28/4;
 const sma=chronic>0?acute/chronic:null;
 const ewma=ewC>0?ewA/ewC:null;
 if(days<28)return{ready:false,days,sma,ewma,status:'gris',label:'Provisional · '+days+'/28 días',acute,chronic,ewA,ewC};
 if(chronic<=0||ewC<=0)return{ready:false,days,sma,ewma,status:'gris',label:'Sin carga reciente',acute,chronic,ewA,ewC};
 const vals=[sma,ewma].filter(x=>x!=null&&Number.isFinite(x));
 if(!vals.length)return{ready:false,days,sma,ewma,status:'gris',label:'Sin carga reciente',acute,chronic,ewA,ewC};
 const level=v=>v<.8?0:v<=1.3?1:v<=1.5?2:v<=2?3:4;
 const labels=[['azul','Bajo'],['verde','Óptimo'],['amarillo','Alerta'],['naranja','Peligro'],['rojo','Crítico']];
 const worst=Math.max(...vals.map(level)),[status,label]=labels[worst];
 return{ready:true,days,sma,ewma,status,label,acute,chronic,ewA,ewC};
}
function lcBadge(pid){const m=lcMetrics(pid);const color=LC_COLORS[m.status]||LC_COLORS.gris;const value=m.ready&&m.sma!=null&&m.ewma!=null?' · '+Math.max(m.sma,m.ewma).toFixed(2):'';return '<span class="lc-badge" style="background:'+color+'">'+lcEsc(m.label)+value+'</span>'}
function lcTableRows(){const ps=lcPlayers();if(!ps.length)return '<p>No hay jugadores en la plantilla de la temporada actual.</p>';return '<div class="wrap"><table class="lc-table"><thead><tr><th>Dorsal</th><th>Jugador</th><th>ACWR SMA</th><th>ACWR EWMA</th><th>Estado</th></tr></thead><tbody>'+ps.map(p=>{const m=lcMetrics(p.id);return '<tr><td>'+lcEsc(p.num||'–')+'</td><td>'+lcEsc(p.name)+'</td><td>'+(m.sma==null?'–':m.sma.toFixed(2))+'</td><td>'+(m.ewma==null?'–':m.ewma.toFixed(2))+'</td><td>'+lcBadge(p.id)+'</td></tr>'}).join('')+'</tbody></table></div>'}
function lcEditor(a){lcEnsure(a);const ps=lcPlayers();const entries=new Map(a.entries.map(e=>[e.playerId,e]));return '<div class="card"><div class="bar" style="justify-content:space-between"><b>'+(a.id===LC_EDIT?'Registro de actividad':'Actividad')+'</b><button class="btn s" data-act="lc-list">Volver al historial</button></div><div class="f2"><label class="f1">Tipo<select class="ci" data-lcmeta="type"><option value="training" '+(a.type==='training'?'selected':'')+'>Entrenamiento</option><option value="match" '+(a.type==='match'?'selected':'')+'>Partido</option></select></label><label class="f1">Fecha<input class="ci" type="date" data-lcmeta="date" value="'+lcEsc(a.date)+'"></label><label class="f1">Nombre / descripción<input class="ci" data-lcmeta="title" value="'+lcEsc(a.title||'')+'" placeholder="Ej.: Entrenamiento campo completo"></label><label class="f1">Vincular con planificación o calendario<select class="ci" data-lcsource><option value="">Sin vincular</option>'+lcSourceOptions().replace('<option value="">Sin vincular</option>','').replace('value="'+lcEsc((a.sourceType||'')+':'+(a.sourceId||''))+'"','value="'+lcEsc((a.sourceType||'')+':'+(a.sourceId||''))+'"')+'</select></label></div><small>La vinculación evita registrar dos veces la misma sesión o partido. Si no la vinculas, puedes registrar actividades manuales.</small></div>'+
 '<div class="card"><b>Participación y carga individual</b><p class="lc-help">Marca quién ha participado. Introduce los minutos reales y el RPE de cada jugador (0–10). La carga se calcula automáticamente: minutos × RPE.</p><div class="wrap"><table class="lc-table"><thead><tr><th>Jugador</th><th>Participa</th><th>Minutos</th><th>RPE</th><th>Carga (UA)</th><th>Si no participa</th></tr></thead><tbody>'+ps.map(p=>{const e=entries.get(p.id)||{participated:false,minutes:'',rpe:'',reason:''};const load=e.participated&&lcNum(e.minutes)!=null&&lcNum(e.rpe)!=null?lcNum(e.minutes)*lcNum(e.rpe):0;return '<tr><td><b>'+lcEsc(p.num||'–')+' · '+lcEsc(p.name)+'</b><div>'+lcBadge(p.id)+'</div></td><td><input type="checkbox" data-lcentry="'+p.id+'|participated" '+(e.participated?'checked':'')+'></td><td><input class="ci lc-small" type="number" min="0" max="300" step="1" data-lcentry="'+p.id+'|minutes" value="'+(e.minutes??'')+'" '+(!e.participated?'disabled':'')+'></td><td><input class="ci lc-small" type="number" min="0" max="10" step="0.5" data-lcentry="'+p.id+'|rpe" value="'+(e.rpe??'')+'" '+(!e.participated?'disabled':'')+'></td><td><b data-lcload="'+p.id+'">'+load.toFixed(0)+'</b></td><td><select class="ci" data-lcentry="'+p.id+'|reason" '+(e.participated?'disabled':'')+'><option value="">—</option>'+['No convocado','Lesionado / molestias','Descanso','Decisión técnica','Otro'].map(x=>'<option '+(e.reason===x?'selected':'')+'>'+x+'</option>').join('')+'</select></td></tr>'}).join('')+'</tbody></table></div><div class="bar"><button class="btn" data-act="lc-save">Guardar actividad</button><button class="btn d" data-act="lc-delete" data-id="'+lcEsc(a.id)+'">Eliminar actividad</button></div></div>'}
function renderLoads(){
 S.loadActivities=Array.isArray(S.loadActivities)?S.loadActivities:[];
 const a=LC_EDIT?lcGet(LC_EDIT):null;
 let html='<div class="bar"><button class="btn s" data-act="go" data-v="home">← Inicio</button><b>Control de cargas · '+lcEsc(SEASON)+'</b></div><h2>Control de cargas</h2>';

 if(a){
  html+=lcEditor(a);
 }else{
  const list=S.loadActivities.filter(x=>x.season===SEASON||!x.season).slice().sort((x,y)=>(y.date||'').localeCompare(x.date||''));
  const seen=new Set();

  html+='<div class="card"><div class="bar"><b>Registro de actividades</b><button class="btn" data-act="lc-new">+ Registrar actividad</button></div><p class="lc-help">Registra entrenamientos y partidos después de realizarlos. Puedes eliminar de una vez todas las cargas de una fecha.</p>';

  if(list.length){
   html+='<div class="wrap"><table class="lc-table"><thead><tr><th>Fecha</th><th>Actividad</th><th>Jugadores con carga</th><th>Acciones</th></tr></thead><tbody>';

   list.forEach(x=>{
    const first=!seen.has(x.date);
    seen.add(x.date);
    const count=S.loadActivities.filter(z=>z.date===x.date).length;

    html+='<tr><td>'+lcDate(x.date)+'</td><td><b>'+lcEsc(x.type==='match'?'Partido':'Entrenamiento')+'</b><br>'+lcEsc(x.title||'')+'</td><td>'+(x.entries||[]).filter(e=>e.participated&&lcNum(e.minutes)>0&&lcNum(e.rpe)!=null).length+'</td><td><button class="btn s" data-act="lc-edit" data-id="'+lcEsc(x.id)+'">Abrir</button> '+(first?'<button class="btn d" data-act="lc-delete-day" data-date="'+lcEsc(x.date)+'" data-count="'+count+'">Eliminar día completo</button>':'')+'</td></tr>';
   });

   html+='</tbody></table></div>';
  }else{
   html+='<p>Aún no hay actividades registradas.</p>';
  }

  html+='</div><div class="card"><b>Estado actual de la plantilla</b>'+lcTableRows()+'</div><div class="card"><b>Cómo se calcula</b><ul><li>Carga de sesión = minutos reales × RPE.</li><li>ACWR-SMA = carga aguda de 7 días / media de las cuatro cargas semanales de los últimos 28 días.</li><li>ACWR-EWMA = EWMA aguda (λ 0,28; 7 días) / EWMA crónica (λ 0,10; 28 días), con ponderaciones normalizadas.</li><li>El semáforo muestra el estado más desfavorable de ambos ratios.</li></ul><small>Azul: bajo (&lt;0,80) · Verde: óptimo (0,80–1,30) · Amarillo: alerta (&gt;1,30–1,50) · Naranja: peligro (&gt;1,50–2,00) · Rojo: crítico (&gt;2,00). Hasta disponer de 28 días, el resultado se muestra como provisional. Indicador orientativo: no diagnostica ni predice lesiones.</small></div>';
 }

 document.querySelector('#app').innerHTML=html;
 const src=document.querySelector('[data-lcsource]');
 if(src)src.value=a&&a.sourceType?a.sourceType+':'+a.sourceId:'';
}
function lcDecorate(){if(typeof view==='undefined')return;if(view==='pl'){const table=document.querySelector('#app table');if(table){const head=table.querySelector('tr');if(head&&!head.querySelector('.lc-head')){const th=document.createElement('th');th.className='lc-head';th.textContent='Control de cargas';head.appendChild(th)}const rows=table.querySelectorAll('tr');rows.forEach((tr,i)=>{if(i===0)return;const inp=tr.querySelector('[data-p]');const pid=inp&&inp.dataset.p;if(!pid)return;let td=tr.querySelector('.lc-cell');if(!td){td=document.createElement('td');td.className='lc-cell';tr.appendChild(td)}td.innerHTML=lcBadge(pid)})}}
 if(view==='pv'){document.querySelectorAll('.cvr').forEach(row=>{if(row.querySelector('.lc-badge'))return;const name=row.querySelector('input[data-cv$="|name"]');if(!name)return;const p=lcPlayers().find(x=>String(x.name||'').trim().toLowerCase()===String(name.value||'').trim().toLowerCase());if(!p)return;const b=document.createElement('span');b.innerHTML=lcBadge(p.id);b.className='lc-prev';row.appendChild(b);row.style.gridTemplateColumns='30px 42px minmax(90px,1fr) 108px 36px auto'})}}
const style=document.createElement('style');style.textContent='.lc-badge{display:inline-block;color:#fff;font-size:11px;font-weight:700;line-height:1.35;padding:3px 7px;border-radius:20px;white-space:nowrap;margin:2px 0}.lc-prev{grid-column:1/-1}.lc-help{font-size:13px;opacity:.8}.lc-table{min-width:680px}.lc-table th,.lc-table td{padding:7px 8px;text-align:left;border-bottom:1px solid var(--bd)}.lc-small{width:74px;min-width:64px}.lc-table input[type=checkbox]{width:20px;height:20px}.lc-cell{min-width:130px}';document.head.appendChild(style);
const oldRender=render;render=function(){if(view==='cg'){renderLoads();return}oldRender();lcDecorate()};
const oldSave=save;save=function(){oldSave();lcDecorate()};
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-act]');
  if(!t)return;
  const a=t.dataset.act;

  if(a==='lc-new'){
    lcNew();
  }else if(a==='lc-edit'){
    LC_EDIT=t.dataset.id;
    render();
  }else if(a==='lc-list'){
    LC_EDIT=null;
    render();
  }else if(a==='lc-save'){
    save();
    alert('Actividad guardada. Los indicadores se han actualizado.');
    LC_EDIT=null;
    render();
  }else if(a==='lc-delete'){
    const id=t.dataset.id;
    if(confirm('¿Eliminar este registro de cargas?')){
      S.loadActivities=S.loadActivities.filter(x=>x.id!==id);
      LC_EDIT=null;
      save();
      render();
    }
  }else if(a==='lc-delete-day'){
    const date=t.dataset.date;
    const matches=S.loadActivities.filter(x=>x.date===date);
    if(matches.length&&confirm('Vas a eliminar todas las actividades del '+lcDate(date)+'. Se eliminarán '+matches.length+' actividades y todos sus registros individuales. ¿Continuar?')){
      S.loadActivities=S.loadActivities.filter(x=>x.date!==date);
      save();
      render();
    }
  }
});
document.addEventListener('change',e=>{const t=e.target;if(view!=='cg')return;const a=LC_EDIT&&lcGet(LC_EDIT);if(!a)return;if(t.hasAttribute('data-lcsource')){lcSourceChange(a,t.value);save();render();return}if(t.dataset.lcmeta){a[t.dataset.lcmeta]=t.value;save();return}if(t.dataset.lcentry){const [pid,field]=t.dataset.lcentry.split('|');let en=a.entries.find(x=>x.playerId===pid);if(!en){en={playerId:pid,participated:false,minutes:'',rpe:'',reason:''};a.entries.push(en)}en[field]=field==='participated'?t.checked:t.value;if(field==='participated'&&!en.participated){en.minutes='';en.rpe=''}const row=t.closest('tr');if(row){row.querySelectorAll('[data-lcentry]').forEach(el=>{const f=el.dataset.lcentry.split('|')[1];if(f==='minutes'||f==='rpe')el.disabled=!en.participated;if(f==='reason')el.disabled=!!en.participated;if(f==='minutes'&&!en.participated)el.value='';if(f==='rpe'&&!en.participated)el.value=''})}const load=(en.participated&&lcNum(en.minutes)!=null&&lcNum(en.rpe)!=null)?lcNum(en.minutes)*lcNum(en.rpe):0;const out=document.querySelector('[data-lcload="'+pid+'"]');if(out)out.textContent=load.toFixed(0);const badge=row&&row.querySelector('.lc-badge');if(badge)badge.outerHTML=lcBadge(pid);save()}});
// Añade acceso al módulo y las insignias en plantilla/previa sin alterar los módulos existentes.
const homeRender=render;render=function(){homeRender();if(view==='home'){const h=document.querySelector('.home');if(h&&!h.querySelector('[data-v="cg"]')){const b=document.createElement('button');b.dataset.act='go';b.dataset.v='cg';b.textContent='13 · Control de cargas';h.appendChild(b)}}else lcDecorate()};
render();
})();
