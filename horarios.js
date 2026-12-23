'use strict';
// Gestión de turnos · aplicación local, sin servidor ni dependencias externas.
const INITIAL = window.TURNOS_INITIAL_DATA;
const STORE = 'smo-turnos-te-v1';
const clone = data => JSON.parse(JSON.stringify(data));
const $ = sel => document.querySelector(sel);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const statusList = ['Pendiente','Programado','Confirmado','Realizado','Rechazado','Cancelado','Dividido','No se trabaja'];
const types = ['Apoyo operativo','Falta de analista','Vacaciones','Incapacidad','Permiso','Falta / ausencia','Capacitación','Otra'];
const committed = ['Programado','Confirmado','Realizado'];
const SHIFT_HOURS_FROM = '2026-12-28';
const ROTATION_START = '2027-01-02', ROTATION_END='2027-12-31';
const shifts = {
  '1T':{class:'s1',label:'Primer turno'},
  '2T':{class:'s2',label:'Segundo turno'},
  '3T':{class:'s3',label:'Tercer turno'},
  D:{class:'dl',label:'Descanso normal'},
  DL:{class:'worked-rest',label:'Descanso laborado'},
  VAC:{class:'vac',label:'Vacaciones'},
  INC:{class:'absence-code',label:'Incapacidad'},
  PER:{class:'absence-code',label:'Permiso'},
  FAL:{class:'absence-code',label:'Falta / ausencia'},
  CAP:{class:'absence-code',label:'Capacitación'},
  AUS:{class:'absence-code',label:'Otra ausencia'},
  NT:{class:'unknown',label:'No se trabaja'},
  ND:{class:'unknown',label:'Sin horario'}
};
const BASE_SHIFT_CODES=['1T','2T','3T','D','VAC','ND'];
const TURN_CODES=['1T','2T','3T'];
const defaultRules={rest:12,weeklyLimit:0,preferExtension:true};
const CLOSED_SHIFTS={
  '2026-12-24':['3T'],
  '2026-12-25':['1T','2T'],
  '2026-12-31':['3T'],
  '2027-01-01':['1T','2T','3T']
};
const LEGACY_ALIASES={A8:'GP',A9:'GA',A10:'IC',B8:'JM',B9:'N1',B10:'CC',C8:'AB',C9:'JG',C10:'N2'};
function isClosedShift(date,code){return CLOSED_SHIFTS[date]?.length===3||(CLOSED_SHIFTS[date]||[]).includes(code)}
function closedOverlap(i){
  const r=interval(i);if(!r)return null;
  for(const [date,codes] of Object.entries(CLOSED_SHIFTS))for(const code of codes){
    const a=shiftRange(code,date);if(a&&overlaps(a,r))return {date,code,whole:r.start>=a.start&&r.end<=a.end};
  }
  return null
}
function applyClosures(data){
  for(const i of data.incidents||[]){
    const closed=closedOverlap(i);
    if(closed?.whole&&!['No se trabaja','Realizado','Cancelado','Dividido'].includes(i.status)){
      i.notes=(i.notes?i.notes+' · ':'')+'Turno sin operación ('+closed.code+'); estado previo: '+i.status+'.';
      i.status='No se trabaja'
    }
  }
}
function shiftSpec(code,date){
  const modern=date>=SHIFT_HOURS_FROM,secondEnd=modern?'22:00':'21:30';
  return code==='1T'?{...shifts[code],start:'06:00',end:'14:00'}:
    code==='2T'?{...shifts[code],start:'14:00',end:secondEnd}:
    code==='3T'?{...shifts[code],start:secondEnd,end:'06:00'}:shifts[code]||shifts.ND
}
function isNormalRest(code){return code==='D'}
function midnightTime(m){const n=((m%1440)+1440)%1440;return n<360}
function historicalForStaff(original,staff){
  const result={};for(const p of staff.filter(p=>!p.external)){
    const match=INITIAL.staff.find(q=>!q.external&&((p.alias&&p.alias===q.alias)||(p.id===q.id&&normalize(p.name)===normalize(q.name))));
    result[p.id]=match?original[match.id]||'ND':'ND';
  }
  return result
}
function migrateData(data){
  const x=clone(data);x.overrides??={};
  if((x.schemaVersion||1)<2){
    for(const map of Object.values(x.calendar||{}))for(const id of Object.keys(map))if(map[id]==='DL')map[id]='D';
    for(const map of Object.values(x.overrides||{}))for(const id of Object.keys(map))if(map[id]==='DL')map[id]='D';
    for(const i of x.incidents||[]){
      if(i.source==='Excel'&&i.date>=SHIFT_HOURS_FROM&&['Pendiente','Programado'].includes(i.status)&&!i.updated&&(i.start==='21:30'||i.end==='21:30')){
        if(i.start==='21:30')i.start='22:00';
        if(i.end==='21:30')i.end='22:00';
        i.notes=(i.notes?i.notes+' · ':'')+'Horario ajustado por cambio a 22:00 desde 28-dic.';
      }
    }
  }
  if((x.schemaVersion||1)<3){
    // Recover the two initial December dates from the source, without replacing user adjustments.
    if(x.source?.name==='TURNOS 2027 TE.xlsx'){
      for(const d of ['2026-12-24','2026-12-25'])if(!x.calendar[d]&&INITIAL.calendar[d])x.calendar[d]=clone(INITIAL.calendar[d]);
      x.source.first=Object.keys(x.calendar).sort()[0];
    }
    for(const p of x.staff)if(p.id==='EXT-FM'||normalize(p.name)==='FELIX MONTOYA')p.id='FM17';
    for(const i of x.incidents||[]){if(i.assigned==='EXT-FM')i.assigned='FM17';if(i.absent==='EXT-FM')i.absent='FM17'}
    for(const p of x.staff)if(LEGACY_ALIASES[p.id])p.alias??=LEGACY_ALIASES[p.id];
  }
  if((x.schemaVersion||1)<4){
    for(const [d,original] of Object.entries(INITIAL.calendar)){
      if(d>=SHIFT_HOURS_FROM)continue;
      if(!x.calendar[d])x.calendar[d]=historicalForStaff(original,x.staff);
      else if(x.source?.name==='TURNOS 2027 TE.xlsx'&&['2026-12-24','2026-12-25'].includes(d)){
        for(const p of x.staff)if(!p.external&&original[p.id]==='ND'&&x.calendar[d][p.id]==='D')x.calendar[d][p.id]='ND';
      }
    }
    x.source.historic=INITIAL.source.historic;x.source.first=Object.keys(x.calendar).sort()[0]
  }
  x.settings={...defaultRules,...x.settings,rest:Math.max(12,Number(x.settings?.rest)||12)};
  delete x.settings.maxContinuous;delete x.settings.allowThirdEntry;
  if(!x.staff.some(isFelix))x.staff.push({id:'FM17',name:'Félix Montoya',external:true,active:false});
  x.schemaVersion=4;applyClosures(x);return x
}

const iconPaths = {
  dashboard:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  clipboard:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 9h6M9 13h6M9 17h4"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  settings:'<path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7Z"/><path d="M3 13.5v-3l2.1-.6.7-1.6-1.1-1.9 2.1-2.1 1.9 1.1 1.6-.7.6-2.1h3l.6 2.1 1.6.7 1.9-1.1 2.1 2.1-1.1 1.9.7 1.6 2.1.6v3l-2.1.6-.7 1.6 1.1 1.9-2.1 2.1-1.9-1.1-1.6.7-.6 2.1h-3l-.6-2.1-1.6-.7-1.9 1.1-2.1-2.1 1.1-1.9-.7-1.6Z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  chevron:'<path d="m9 18 6-6-6-6"/>',
  left:'<path d="m15 18-6-6 6-6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  alert:'<path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 9v4m0 3h.01"/>',
  users:'<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  chart:'<path d="M4 19h16M6 16v-4m6 4V8m6 8V5"/>',
  upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',
  download:'<path d="M12 4v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  edit:'<path d="m16 4 4 4L9 19l-5 1 1-5L16 4Z"/><path d="m13 7 4 4"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  split:'<path d="M5 5h6a5 5 0 0 1 5 5v9m-4-4 4 4 4-4M5 19h2a5 5 0 0 0 5-5V5m-4 4 4-4 4 4"/>',
  shield:'<path d="m12 3 8 3v6c0 4-3 7-8 9-5-2-8-5-8-9V6l8-3Z"/><path d="m9 12 2 2 4-4"/>',
  refresh:'<path d="M20 11a8 8 0 1 0-2 6m2-12v6h-6"/>',
  file:'<path d="M6 3h8l4 4v14H6V3Zm8 0v5h4M9 13h6m-6 4h6"/>',
  arrow:'<path d="M5 12h14m-5-5 5 5-5 5"/>'
};
function icon(name,size=17){return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(iconPaths[name]||'')+'</svg>'}
const navItems=[['schedule','Rol','calendar'],['incidents','Incidencias','clipboard']];
let state=loadState();
let view='schedule', scheduleMode='day', daySelected=currentOperationalDay(), month=daySelected.slice(0,7), rolePersonId='', onlyActive=false, selectedId=null;
let toastTimer=null, menuOpen=false;
let incidentFilters=Object.create(null), incidentSort=null, filterMenu=null;
const nfmt=new Intl.NumberFormat('es-MX',{maximumFractionDigits:1});
function hours(n){return nfmt.format(Number(n)||0)}
function normalize(s){return String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim()}
function loadState(){
  if(!validState(window.TURNOS_CURRENT_DATA))throw Error('Datos remotos inválidos');
  return migrateData(window.TURNOS_CURRENT_DATA);
}

function validState(x){
  return x && Array.isArray(x.staff) && x.staff.length && x.staff.every(p=>typeof p.id==='string'&&typeof p.name==='string') &&
    x.calendar && typeof x.calendar==='object' && Array.isArray(x.incidents) && x.incidents.every(i=>i&&Number.isFinite(+i.id)&&typeof i.date==='string'&&typeof i.start==='string'&&typeof i.end==='string') &&
    x.settings && Number.isFinite(+x.settings.rest) && x.source && typeof x.source.name==='string' && typeof x.source.sheet==='string' && typeof x.source.first==='string' && typeof x.source.last==='string' && Number.isFinite(+x.nextId)
}
let pendingSnapshot=null, saving=false, revision=window.TURNOS_REVISION, saveFailed=false;
function syncStatus(message){const el=document.getElementById('syncStatus');el.textContent=message;el.dataset.state=saveFailed?'error':saving&&message==='Guardando…'?'busy':'ok';document.getElementById('retrySync').hidden=!saveFailed;}
function persist(){resetStaffing();syncVacancy();const released=releaseConflictingCoverage();if(released)toast(released+' cobertura(s) liberadas por ausencia.',true);pendingSnapshot=clone(state);saveFailed=false;flushSave();}
async function flushSave(){
  if(saving||!pendingSnapshot)return;
  saving=true;syncStatus('Guardando…');
  const snapshot=pendingSnapshot;pendingSnapshot=null;
  try{
    const {data,error}=await PortalAuth.analyticsClient().from('smo_turnos_admin').update({payload:snapshot,revision:revision+1}).eq('id','current').eq('revision',revision).select('revision').single();
    if(error||!data)throw Error(error?.message||'Conflicto de versión');
    revision=data.revision;saveFailed=false;syncStatus('Guardado en Supabase');
  }catch(e){pendingSnapshot=pendingSnapshot||snapshot;saveFailed=true;syncStatus('Sin guardar · reintentar o exportar respaldo');console.error(e);}
  finally{saving=false;if(pendingSnapshot&&!saveFailed)flushSave();}
}
document.getElementById('retrySync').addEventListener('click',()=>{saveFailed=false;flushSave();});
window.addEventListener('beforeunload',e=>{if(saving||pendingSnapshot){e.preventDefault();e.returnValue='';}});
function person(id){return state.staff.find(p=>p.id===id)}
function personName(id){return person(id)?.name || '—'}
function staffList(){return state.staff.filter(p=>!p.external)}
function activeStaff(){return staffList().filter(p=>p.active && !/^NUEVO\b/i.test(p.name)&&!vacancyName(p.name))}
function isFelix(p){
  return !!p&&(['FM17','EXT-FM'].includes(p.id)||normalize(p.name).replace(/\s+/g,' ')==='FELIX MONTOYA')
}
function weekendFirst(i){
  const date=operationDate(i);
  if(!validDate(date)||![0,6].includes(new Date(date+'T00:00:00Z').getUTCDay()))return false;
  const r=interval(i),t=shiftRange('1T',date);
  return !!r&&r.start===t.start&&r.end===t.end
}
function activeForRecommendation(p){if(isFelix(p))return p.weekendSupport!==false;return p && p.active&&!p.external&&!/^NUEVO\b/i.test(p.name)&&!vacancyName(p.name)}
function iso(d){return new Date(d*86400000).toISOString().slice(0,10)}
function dayNum(d){return Date.parse(d+'T00:00:00Z')/86400000}
function validDate(d){return /^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(dayNum(d))&&iso(dayNum(d))===d}
function plusDate(d,delta){return iso(dayNum(d)+delta)}
function timeMin(t){if(!/^\d{2}:\d{2}$/.test(t))return NaN;const [h,m]=t.split(':').map(Number);return h<24&&m<60?h*60+m:NaN}
function fmtTime(m){m=((m%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
function fromMinute(m){const d=Math.floor(m/1440);return {date:iso(d),time:fmtTime(m)}}
function interval(i){
  if(!validDate(i.date))return null;
  const a=timeMin(i.start),b=timeMin(i.end);
  if(!Number.isFinite(a)||!Number.isFinite(b)||a===b)return null;
  return {start:dayNum(i.date)*1440+a,end:dayNum(i.date)*1440+b+(b<a?1440:0)}
}
function duration(i){const r=interval(i);return r?(r.end-r.start)/60:0}
function overlaps(a,b){return a.start<b.end&&a.end>b.start}
function standardShift(i){
  const a=timeMin(i.start);
  if(!Number.isFinite(a))return 'ND';
  const secondEnd=timeMin(shiftSpec('2T',i.date).end);
  if(a>=360&&a<840)return '1T';
  if(a>=840&&a<secondEnd)return '2T';
  return '3T'
}
function operationDate(i){return validDate(i.date)&&timeMin(i.start)<360?plusDate(i.date,-1):i.date}
function plantClock(now=new Date()){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Matamoros',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);
  const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));
  return {date:p.year+'-'+p.month+'-'+p.day,minutes:Number(p.hour)*60+Number(p.minute)}
}
function currentOperationalDay(){
  const c=plantClock();return c.minutes<360?plusDate(c.date,-1):c.date
}
function initialMonth(){return currentOperationalDay().slice(0,7)}



function dayAbsences(date,id){
  const window={start:dayNum(date)*1440+360,end:dayNum(date)*1440+1800};
  return state.incidents.filter(i=>i.absent===id&&!['Cancelado','Rechazado','Dividido','No se trabaja'].includes(i.status)&&interval(i)&&overlaps(interval(i),window)&&!closedOverlap(i)?.whole);
}
function absenceText(i){return (i.reason||i.type||'Ausencia')+' · '+i.start+'–'+i.end}
function absenceCode(i){
  const codes={'VACACIONES':'VAC','INCAPACIDAD':'INC','PERMISO':'PER','FALTA / AUSENCIA':'FAL','FALTA DE ANALISTA':'FAL','CAPACITACION':'CAP'};
  return codes[normalize(i.reason)]||codes[normalize(i.type)]||'AUS';
}
function fullAbsenceCode(date,id){
  const base=effective(date,id),t=shiftRange(base,date);
  if(isClosedShift(date,base))return null;
  const abs=dayAbsences(date,id);
  if(base==='VAC')return 'VAC';
  if(!t)return null;
  const full=abs.find(i=>{const r=interval(i);return r.start<=t.start&&r.end>=t.end});
  if(full)return absenceCode(full);
  let cursor=t.start;
  for(const part of abs.map(interval).sort((a,b)=>a.start-b.start)){
    if(part.start>cursor)break;
    cursor=Math.max(cursor,part.end)
  }
  return cursor>=t.end&&abs.length?absenceCode(abs[0]):null;
}
function roleDayCode(date,id){
  const raw=effective(date,id);
  if(CLOSED_SHIFTS[date]?.length===3)return 'NT';
  if(vacancyName(personName(id)))return raw;
  const absence=fullAbsenceCode(date,id);if(absence)return absence;
  if(raw==='D' && state.incidents.some(i=>i.assigned===id&&committed.includes(i.status)&&!closedOverlap(i)?.whole&&operationDate(i)===date&&assignmentKind(person(id),i)==='DL'))return 'DL';
  return raw
}
function dayExtra(date,id){
  return state.incidents.filter(i=>i.assigned===id&&committed.includes(i.status)&&!closedOverlap(i)?.whole&&operationDate(i)===date).sort((a,b)=>timeMin(a.start)-timeMin(b.start))
}
function shiftRange(code,date){let x=shiftSpec(code,date);return x.start?interval({date,start:x.start,end:x.end}):null}

function dateLabel(d,withYear=false){
  if(!validDate(d))return '—';
  return new Intl.DateTimeFormat('es-MX',{day:'2-digit',month:'short',...(withYear?{year:'numeric'}:{}),timeZone:'UTC'}).format(new Date(d+'T00:00:00Z')).replaceAll('.','')
}
function longDate(d){
  if(!validDate(d))return '—';
  const v=new Intl.DateTimeFormat('es-MX',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
  return v[0].toUpperCase()+v.slice(1)
}
function monthLabel(m){
  if(!/^\d{4}-\d{2}$/.test(m))return '';
  const v=new Intl.DateTimeFormat('es-MX',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01T00:00:00Z'));return v[0].toUpperCase()+v.slice(1)
}
function initials(name){return String(name).split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase()}
function manualDecember(date){return date>='2026-12-01'&&date<='2026-12-31'}
function effective(date,id){
  const manual=state.overrides?.[date]?.[id];
  if(manual!=null)return manual;
  if(manualDecember(date))return null;
  return state.calendar?.[date]?.[id]??null
}
function dateKnown(date){return manualDecember(date)||Boolean(state.calendar?.[date])}
function weekStart(date){const n=dayNum(date);return iso(n-((new Date(n*86400000).getUTCDay()+6)%7))}
function regularIntervals(p,startDay,endDay){
  const list=[];
  for(let d=startDay;d<=endDay;d++){
    const date=iso(d),sh=effective(date,p.id),spec=shiftSpec(sh,date);
    if(spec?.start&&!isClosedShift(date,sh)){const r=interval({date,start:spec.start,end:spec.end});list.push({...r,kind:'Rol',shift:sh,date})}
  }
  return list
}

function workload(id,date,exclude=null){
  const m=date.slice(0,7),w=weekStart(date),wEnd=plusDate(w,7);
  let monthHours=0,weekHours=0,planned=0,confirmed=0,count=0;
  for(const i of state.incidents){
    if(i.id===exclude||i.assigned!==id||!committed.includes(i.status)||closedOverlap(i)?.whole)continue;
    const h=duration(i),od=operationDate(i);
    if(od.startsWith(m)){monthHours+=h;count++;if(i.status==='Programado')planned+=h;else confirmed+=h}
    if(od>=w&&od<wEnd)weekHours+=h
  }
  return {monthHours,weekHours,planned,confirmed,count}
}

function mergedIntervals(list){
  const sorted=list.slice().sort((a,b)=>a.start-b.start||a.end-b.end),out=[];
  for(const r of sorted){let prev=out.at(-1);if(prev && r.start<=prev.end)prev.end=Math.max(prev.end,r.end);else out.push({start:r.start,end:r.end})}
  return out
}
function validateRole(i){
  const range=interval(i);
  if(!range)return 'Captura fecha y horas válidas.';
  const closed=closedOverlap(i);if(closed)return 'No se trabaja en '+closed.code+' del '+dateLabel(closed.date,true)+'.';
  const margin=Math.max(1,Math.ceil(Number(state.settings.rest)/24));
  const from=Math.floor(range.start/1440)-margin,to=Math.floor((range.end-1)/1440)+margin;
  for(let d=from;d<=to;d++)if(!dateKnown(iso(d)))return 'El rol no contiene todos los días necesarios para comprobar el descanso.';
  return ''
}
// Motor de sugerencias: las reglas se aplican al intervalo real, incluyendo el cruce de medianoche.
function evaluate(p,i,additional=[]){
  const r=interval(i),op=operationDate(i),load=validDate(i.date)?workload(p.id,op,i.id):{monthHours:0,weekHours:0,planned:0,confirmed:0,count:0};
  let result={person:p,ok:false,reason:'',coverage:'—',rest:null,continuous:null,load,base:[null,null,null]};
  if(validDate(op))result.base=[effective(plusDate(op,-1),p.id),effective(op,p.id),effective(plusDate(op,1),p.id)];
  const fail=reason=>({...result,reason});
  if(!activeForRecommendation(p))return fail(p.external?'Personal externo al rol':'No habilitado');
  if(!r)return fail('Horario de incidencia incompleto');
  if(i.status==='No se trabaja'||closedOverlap(i))return fail('Turno sin operación: no se trabaja');
  const support=isFelix(p);
  if(support&&!weekendFirst(i))return fail('Solo primer turno completo de sábado o domingo');
  if(validateRole(i))return fail('Fecha fuera del rol evaluable');
  const startDay=Math.floor(r.start/1440),endDay=Math.floor((r.end-1)/1440);
  const minimumRest=Math.max(12,Number(state.settings.rest)||12);
  const margin=Math.max(1,Math.ceil(minimumRest/24)),horizon=Math.max(2,margin+1);
  if(!support)for(let d=startDay-margin;d<=endDay+margin;d++)if(CLOSED_SHIFTS[iso(d)]?.length!==3&&(!effective(iso(d),p.id)||effective(iso(d),p.id)==='ND'))return fail('Horario sin validar');
  if(i.absent===p.id)return fail('Es la persona ausente');
  if(absenceConflict(p.id,i))return fail('Vacaciones o ausencia incompatible con la cobertura');
  for(let d=startDay;d<=endDay;d++)if(effective(iso(d),p.id)==='VAC')return fail('Vacaciones');
  const absences=state.incidents.filter(x=>x.id!==i.id&&x.absent===p.id&&!['Cancelado','Rechazado','Dividido','No se trabaja'].includes(x.status));
  if(absences.some(x=>{let a=interval(x);return a&&overlaps(a,r)}))return fail('Tiene otra incidencia de ausencia');
  const regular=regularIntervals(p,startDay-horizon,endDay+horizon);
  if(regular.some(x=>overlaps(x,r)))return fail('Cruce con su turno habitual');
  const bookings=state.incidents.concat(additional).filter(x=>x.id!==i.id&&x.assigned===p.id&&committed.includes(x.status)&&!closedOverlap(x)?.whole).map(x=>({...interval(x),kind:'TE',id:x.id,date:x.date})).filter(x=>Number.isFinite(x.start)&&Number.isFinite(x.end));
  if(bookings.some(x=>overlaps(x,r)))return fail('Ya tiene tiempo extra en ese horario');
  const prevShift=regular.find(x=>x.end===r.start),nextShift=regular.find(x=>x.start===r.end);
  const h=duration(i);
  if(prevShift&&nextShift)return fail('No se permite unir dos turnos con tiempo extra');
  let maxContinuous;
  if(support){
    result.coverage='Apoyo de fin de semana';
    maxContinuous=h;
  }else if(prevShift){
    result.coverage='Salida';
    if(prevShift.shift==='2T')return fail('2T: no puede salir después de su turno');
    if(h!==4)return fail('Salida: cubrir exactamente 4 horas (1T hasta 18:00 o 3T hasta 10:00)');
    if(midnightTime(r.end))return fail('La salida sería de madrugada');
    maxContinuous=(prevShift.end-prevShift.start)/60+4;
  }else if(nextShift){
    result.coverage='Entrada';
    if(nextShift.shift==='1T')return fail('1T: no puede entrar antes de su turno');
    if(h!==4)return fail('Entrada: cubrir el bloque de 4 horas previo al turno');
    if(midnightTime(r.start))return fail('La entrada sería de madrugada');
    maxContinuous=(nextShift.end-nextShift.start)/60+4;
  }else if(isNormalRest(effective(op,p.id))){
    result.coverage='DL · Descanso laborado';
    const target=shiftRange(standardShift(i),op);
    if(!target||r.start!==target.start||r.end!==target.end)return fail('DL: debe cubrir el turno completo, no solo 4 horas');
    maxContinuous=(target.end-target.start)/60;
  }else{
    return fail('Debe ser una entrada/salida contigua al turno o un descanso laborado completo');
  }
  const localBookings=bookings.filter(x=>x.end>=r.start-horizon*1440&&x.start<=r.end+horizon*1440);
  const merged=mergedIntervals([...regular,...localBookings,{...r,kind:'Solicitud'}]);
  const idx=merged.findIndex(x=>x.start<=r.start&&x.end>=r.end);
  if(idx<0)return fail('No se pudo calcular el intervalo');
  const group=merged[idx],prev=merged[idx-1],next=merged[idx+1];
  if(prevShift&&group.start<prevShift.start)return fail('Ya tiene TE de entrada: no puede hacer también salida');
  if(nextShift&&group.end>nextShift.end)return fail('Ya tiene TE de salida: no puede hacer también entrada');
  const span=(group.end-group.start)/60;
  const rest=Math.min(prev?(group.start-prev.end)/60:Infinity,next?(next.start-group.end)/60:Infinity);
  result.continuous=span;result.rest=Number.isFinite(rest)?rest:null;
  if(span>maxContinuous+1e-8)return fail('Excede la jornada permitida; no se pueden unir ambos TE');
  if(rest<minimumRest-1e-8){
    if(prev&&fmtTime(prev.end)==='06:00'&&fmtTime(group.start)==='14:00')return fail('Sale a las 06:00: no puede regresar a las 14:00');
    if(prev&&fmtTime(prev.end)==='10:00'&&['14:00','18:00'].includes(fmtTime(group.start)))return fail('Sale a las 10:00: no puede regresar a las 14:00 ni a las 18:00');
    return fail('Debe haber al menos '+hours(minimumRest)+' h de descanso entre jornadas')
  }
  const inThisWeek=additional.filter(x=>x.assigned===p.id&&committed.includes(x.status)&&weekStart(operationDate(x))===weekStart(op)&&x.id!==i.id).reduce((s,x)=>s+duration(x),0);
  if(Number(state.settings.weeklyLimit)>0&&load.weekHours+h+inThisWeek>Number(state.settings.weeklyLimit)+1e-8)return fail('Excede el límite semanal de TE');
  return {...result,ok:true,reason:'Cumple las reglas de cobertura'}
}

function recommendations(i,additional=[]){
  return state.staff.filter(p=>isFelix(p)?weekendFirst(i):!p.external).map(p=>evaluate(p,i,additional)).sort((a,b)=>{
    if(a.ok!==b.ok)return a.ok?-1:1;
    if(!a.ok)return a.person.active!==b.person.active?(a.person.active?-1:1):a.person.name.localeCompare(b.person.name,'es');
    const delta=a.load.monthHours-b.load.monthHours;if(Math.abs(delta)>1e-7)return delta;
    if(state.settings.preferExtension){const ext=x=>['Entrada','Salida','Entre turnos'].includes(x.coverage)?0:1;const e=ext(a)-ext(b);if(e)return e}
    const w=a.load.weekHours-b.load.weekHours;if(w)return w;
    return a.person.name.localeCompare(b.person.name,'es')
  })
}
function assignmentKind(p,i){
  if(!p)return 'TE';
  if(isFelix(p)&&weekendFirst(i))return 'Apoyo';
  const r=interval(i),date=operationDate(i);if(!r)return 'TE';
  const basic=effective(date,p.id),regular=regularIntervals(p,Math.floor(r.start/1440)-1,Math.floor((r.end-1)/1440)+1);
  if(regular.some(x=>x.end===r.start))return 'Salida';
  if(regular.some(x=>x.start===r.end))return 'Entrada';
  const full=shiftRange(standardShift(i),date);
  if((basic==='D'||(p.external&&/\bDL\b/i.test(i.notes||'')))&&full&&r.start===full.start&&r.end===full.end)return 'DL';
  return basic==='D'?'TE por revisar':'TE'
}

function pending(i){return ['Pendiente','Rechazado'].includes(i.status)}
function suggestSplit(i){
  const r=interval(i);if(!r||duration(i)<6||!pending(i))return null;
  const op=operationDate(i),sh=standardShift(i),spec=shiftSpec(sh,op);
  if(sh==='3T')return null; // no entrega del turno de madrugada
  let cut=Math.round((r.start+r.end)/2/30)*30;
  if(i.start===spec.start&&i.end===spec.end)cut=r.start+240;
  if(cut<=r.start||cut>=r.end||midnightTime(cut))return null;
  let at=fromMinute(cut);
  const a={...i,id:-i.id*2,start:i.start,end:at.time,assigned:'',status:'Pendiente'};
  const b={...i,id:-i.id*2-1,date:at.date,start:at.time,end:i.end,assigned:'',status:'Pendiente'};
  const one=recommendations(a).find(x=>x.ok);
  const two=recommendations(b).find(x=>x.ok);
  const best=one||two?{first:a,second:b,one,two}:null;
  return best
}

function badge(status){
  const classes={Pendiente:'pending',Programado:'programmed',Confirmado:'confirmed',Realizado:'done',Rechazado:'rejected',Cancelado:'cancelled',Dividido:'split','No se trabaja':'blocked'};
  return '<span class="badge '+(classes[status]||'neutral')+'">'+esc(status)+'</span>'
}
function shiftBadge(code){let x=shifts[code]||shifts.ND;return '<span class="shift '+x.class+'" title="'+esc(x.label)+'">'+esc(code||'—')+'</span>'}
function displayHours(i){return esc(i.start)+'–'+esc(i.end)}
function button(label,action,ic,cls='btn',attrs=''){return '<button type="button" class="'+cls+'" data-action="'+action+'" '+attrs+'>'+ (ic?icon(ic,16):'')+esc(label)+'</button>'}
function monthControl(){return '<label class="control" title="Mes a consultar">'+icon('calendar',16)+'<input type="month" id="monthInput" value="'+esc(month)+'" aria-label="Mes a consultar"></label>'}
function navRender(){
  $('#nav').innerHTML=navItems.map(([id,label,ic])=>'<button class="nav-btn '+(view===id?'active':'')+'" type="button" data-nav="'+id+'" '+(view===id?'aria-current="page"':'')+'>'+icon(ic,17)+'<span>'+label+'</span></button>').join('');
  document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon,16));
}
function pageHead(title,sub,actions=''){return '<div class="page-heading"><div><h1>'+esc(title)+'</h1>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div><div class="header-actions">'+actions+'</div></div>'}
let incidentFrom='',incidentTo='';
function incidentFolio(i){return i.parentId??i.id}
function groupIncidents(rows){
  const groups=new Map();
  for(const i of rows){
    const key=String(incidentFolio(i));
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(i)
  }
  return Array.from(groups.values(),parts=>parts.sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start)));
}
function monthly(){
  const parents=new Set(state.incidents.filter(i=>i.parentId!=null).map(i=>String(i.parentId)));
  return state.incidents.filter(i=>{
    if(parents.has(String(i.id)))return false;
    const d=operationDate(i);
    return incidentFrom||incidentTo?(!incidentFrom||d>=incidentFrom)&&(!incidentTo||d<=incidentTo):d.startsWith(month)
  })
}
function vacancyName(name){return /^(?:SIN[\s_-]*ANALISTA|NUEVO)[\s_-]*0*1$/.test(normalize(name))}
function vacancyIncident(i){
  return i.source==='Vacante automática'||/^SIN ANALISTA\s*1$/.test(normalize(i.reason))||
    (vacancyName(personName(i.absent))&&normalize(i.type)==='FALTA DE ANALISTA')
}
function syncVacancy(today=currentOperationalDay()){
  const vacancies=staffList().filter(p=>vacancyName(p.name));
  const expected=new Map();
  for(const p of vacancies)for(const date of Object.keys(state.calendar).sort()){
    if(date<ROTATION_START||date>ROTATION_END)continue;
    const code=effective(date,p.id);
    if(!TURN_CODES.includes(code)||isClosedShift(date,code))continue;
    const {start,end}=shiftSpec(code,date);
    expected.set(p.id+'|'+date,{date,start,end,absent:p.id});
  }
  const retired=new Set(),existing=new Set();
  for(const i of state.incidents){
    if(i.parentId!=null||!vacancyIncident(i)||i.status==='No se trabaja')continue;
    const date=operationDate(i),key=i.absent+'|'+date;
    const wanted=expected.get(key);
    if(!wanted||wanted.start!==i.start||wanted.end!==i.end){
      if(date>=today&&date<=ROTATION_END&&i.status!=='Realizado')retired.add(i.id);
      continue
    }
    if(!['Cancelado','Rechazado'].includes(i.status))existing.add(key)
  }
  if(retired.size)state.incidents=state.incidents.filter(i=>!retired.has(i.id)&&!retired.has(i.parentId));
  for(const [key,slot] of expected){
    if(existing.has(key))continue;
    state.incidents.push({...slot,id:state.nextId++,type:'Falta de analista',reason:'Sin analista 1',assigned:'',status:'Pendiente',source:'Vacante automática',notes:''});
  }
}
function changeStaffName(p,name,day=currentOperationalDay()){
  const filling=vacancyName(p.name)&&!vacancyName(name);
  if(filling){
    const ids=new Set(state.incidents.filter(i=>i.absent===p.id&&vacancyIncident(i)&&operationDate(i)>=day&&i.status!=='Realizado'&&i.status!=='No se trabaja').map(i=>i.id));
    state.incidents=state.incidents.filter(i=>!ids.has(i.id)&&!ids.has(i.parentId));
    p.filledFrom=day;
  }
  p.name=name;
  if(vacancyName(name))delete p.filledFrom;
  return filling
}
function hasManualAbsence(date,id){
  return dayAbsences(date,id).some(x=>!vacancyName(personName(id))||!vacancyIncident(x))
}
function absenceConflict(id,i){
 const r=interval(i);if(!r)return false;
 for(let d=dayNum(operationDate(i));d<=Math.floor((r.end-1)/1440);d++)if(effective(iso(d),id)==='VAC')return true;
 return state.incidents.some(x=>x.id!==i.id&&x.absent===id&&!['Cancelado','Rechazado','Dividido','No se trabaja'].includes(x.status)&&interval(x)&&(overlaps(interval(x),r)||(absenceCode(x)==='VAC'&&operationDate(x)===operationDate(i))));
}
function releaseConflictingCoverage(){
 const released=[];for(const i of state.incidents)if(i.assigned&&['Programado','Confirmado'].includes(i.status)&&absenceConflict(i.assigned,i)){
   i.assigned='';i.status='Pendiente';i.updated=new Date().toISOString();released.push(i.parentId);
 }
 for(const id of new Set(released))reuniteShift(id);
 return released.length;
}
const roleAbsenceTypes={VAC:'Vacaciones',INC:'Incapacidad',PER:'Permiso',FAL:'Falta / ausencia',CAP:'Capacitación',AUS:'Otra'};
function incidentNavigation(){return '<div class="role-toolbar incident-navigation"><div class="role-toolbar-left">'+button('','prev-month','left','icon-btn','aria-label="Mes anterior"')+monthControl()+button('','next-month','chevron','icon-btn','aria-label="Mes siguiente"')+button('Hoy','incident-today','','btn small')+button('Todas','incident-all','','btn small')+'</div><div class="incident-query"><label>Desde<input type="date" id="incidentFrom" value="'+esc(incidentFrom)+'"></label><label>Hasta<input type="date" id="incidentTo" value="'+esc(incidentTo)+'"></label>'+quickFilter('absent','incidentPerson')+quickFilter('reason','incidentReason')+button('Restablecer','incident-reset','refresh','btn small')+'</div></div>'}


let schedulePerson="", rangeStart="", rangeEnd="";
function monthlyCalendar(){
  const ym=month.split('-').map(Number),last=new Date(Date.UTC(ym[0],ym[1],0)).getUTCDate();
  const dates=scheduleMode==='range'?Array.from({length:Math.round((Date.parse(rangeEnd)-Date.parse(rangeStart))/86400000)+1},(_,i)=>plusDate(rangeStart,i)):Array.from({length:last},(_,i)=>month+'-'+String(i+1).padStart(2,'0'));
  const staff=staffList().filter(p=>(!onlyActive||p.active)&&(!schedulePerson||p.id===schedulePerson));
  const header=dates.map(d=>{let dt=new Date(d+'T00:00:00Z'),weekend=[0,6].includes(dt.getUTCDay()),wd='D L M M J V S'.split(' ')[dt.getUTCDay()];const closed=CLOSED_SHIFTS[d];return '<th class="'+(weekend?'weekend ':'')+(closed?'has-closure':'')+'"'+(closed?' title="No se trabaja: '+closed.join(', ')+'"':'')+'><button class="date-cell-button" data-action="calendar-day" data-date="'+d+'" type="button" aria-label="Ver '+dateLabel(d,true)+'">'+wd+'<span>'+(scheduleMode==='range'?d.slice(8)+'/'+d.slice(5,7):dt.getUTCDate())+'</span>'+(closed?'<small class="nt-header">NT</small>':'')+'</button></th>'}).join('');
  const body=staff.map(p=>'<tr><td class="person">'+esc(p.name)+'<small>'+esc(p.id)+(p.active?'':' · No habilitado')+'</small></td>'+dates.map(d=>{
    const code=roleDayCode(d,p.id),sp=shifts[code]||shifts.ND,over=state.overrides?.[d]?.[p.id]!=null,te=dayExtra(d,p.id),closed=isClosedShift(d,effective(d,p.id)),abs=dayAbsences(d,p.id);
    return '<td><button type="button" class="cal-btn shift '+sp.class+(over?' override':'')+(te.length?' has-extra':'')+(closed?' closed-shift':'')+(abs.length&&!fullAbsenceCode(d,p.id)?' has-absence':'')+'" title="'+esc(p.name+' · '+dateLabel(d,true)+' · '+sp.label+(closed?' · NO SE TRABAJA (turno programado)':'')+(te.length?' · TE '+te.map(i=>i.start+'–'+i.end).join(', '):'')+(abs.length?' · '+abs.map(absenceText).join(', '):'')+(over?' (ajuste manual)':''))+'" '+(dateKnown(d)&&code!=='NT'?'data-action="edit-shift" data-id="'+esc(p.id)+'" data-date="'+d+'"':'disabled')+'>'+esc(code||'—')+(closed?'<span class="nt-dot" aria-label="No se trabaja"></span>':'')+'</button></td>'
  }).join('')+'</tr>').join('');
  const totals=schedulePerson?'':TURN_CODES.map(code=>'<tr><td class="person">'+esc(shifts[code].label)+' · en turno</td>'+dates.map(d=>'<td>'+(isClosedShift(d,code)?'<span class="nt-total" title="No se trabaja">NT</span>':dateKnown(d)?activeStaff().filter(p=>effective(d,p.id)===code&&!fullAbsenceCode(d,p.id)).length:'—')+'</td>').join('')+'</tr>').join('');
  return '<section class="card calendar-card"><div class="compact-calendar-legend"><div class="legend">'+['1T','2T','3T','D','DL','VAC','ND'].map(k=>shiftBadge(k)+' '+esc(shifts[k].label)).join(' &nbsp;')+' <strong class="nt-total">NT</strong> No se trabaja</div><label class="preference"><input type="checkbox" id="onlyActive" '+(onlyActive?'checked':'')+'>Solo habilitados</label></div><div class="calendar-wrap"><table class="cal-table"><thead><tr><th class="person-head">Colaborador</th>'+header+'</tr></thead><tbody>'+body+'</tbody><tfoot>'+totals+'</tfoot></table></div><div class="card-foot">Celda roja: TE · Borde azul: ajuste · Borde inferior rojo: incidencia parcial · VAC: vacaciones · INC: incapacidad · PER: permiso · FAL: falta · CAP: capacitación · AUS: otra ausencia</div></section>'

}

function dateControl(){
  return '<label class="control day-date" title="Fecha">'+icon('calendar',18)+'<input type="date" id="dayInput" value="'+esc(daySelected)+'" aria-label="Fecha del rol"></label>'
}
function selectDay(date){if(!validDate(date))return;daySelected=date;month=date.slice(0,7);render()}
function dateWithRole(m){
  const dates=Object.keys(state.calendar).sort().filter(d=>d.startsWith(m));
  return dates.includes(daySelected)?daySelected:dates[0]||m+'-01'
}
function scheduleSwitcher(){
  return '<div class="schedule-switch" aria-label="Vista del rol">'+button('Día','mode-day','calendar','seg '+(scheduleMode==='day'?'selected':''))+button('Mes','mode-month','dashboard','seg '+(scheduleMode==='month'?'selected':''))+button('Rango','mode-range','','seg '+(scheduleMode==='range'?'selected':''))+'</div>'
}
function dailyModel(date){
  const validStatus=x=>!['Cancelado','Dividido','No se trabaja'].includes(x.status);
  const staff=staffList().filter(p=>!schedulePerson||p.id===schedulePerson),known=dateKnown(date),all=[];
  for(const code of TURN_CODES){
    const range=shiftRange(code,date),spec=shiftSpec(code,date),closed=isClosedShift(date,code);
    const incidences=state.incidents.filter(i=>validStatus(i)&&interval(i)&&overlaps(interval(i),range));
    const base=staff.filter(p=>effective(date,p.id)===code).map(p=>{
      const absent=incidences.filter(i=>i.absent===p.id&&i.status!=='Rechazado');
      return {p,absent,placeholder:/^NUEVO\b/i.test(p.name)}
    });
    const extra=closed?[]:incidences.filter(i=>i.assigned&&(!schedulePerson||i.assigned===schedulePerson)&&committed.includes(i.status)&&!closedOverlap(i)?.whole).map(i=>{
      const p=person(i.assigned),r=interval(i);
      const start=fmtTime(Math.max(r.start,range.start)),end=fmtTime(Math.min(r.end,range.end));
      return {i,p,start,end,kind:p&&assignmentKind(p,i)==='DL'?'DL':'TE'}
    });
    const pending=closed?[]:incidences.filter(i=>['Pendiente','Rechazado'].includes(i.status)&&(!schedulePerson||i.absent===schedulePerson));
    all.push({code,range,spec,closed,base,extra,pending});
  }
  return {known,all,rest:staff.filter(p=>roleDayCode(date,p.id)==='D'),vac:staff.filter(p=>effective(date,p.id)==='VAC'),unknown:staff.filter(p=>!effective(date,p.id)||effective(date,p.id)==='ND')}
}
function dailyHtml(){
  const date=daySelected,data=dailyModel(date),today=currentOperationalDay();
  const next=Object.keys(state.calendar).sort().find(d=>d>=date)||Object.keys(state.calendar).sort()[0];
  const cards=data.all.map(item=>{
    const {code,spec,closed,base,extra,pending}=item;
    const shiftNames={'1T':'Primer turno','2T':'Segundo turno','3T':'Tercer turno'};
    const clock=plantClock(),nowReal=dayNum(clock.date)*1440+clock.minutes;
    const current=data.known&&date===today&&nowReal>=item.range.start&&nowReal<item.range.end&&!closed;
    const regular=base.map(({p,absent,placeholder})=>{
      const related=extra.filter(x=>x.p?.id===p.id);
      const lines=closed?'':(absent.length?'<span class="day-person-status absent">Ausencia '+absent.map(i=>displayHours(i)).join(', ')+'</span>':placeholder?'<span class="day-person-status vacant">Vacante</span>':'')+related.map(x=>'<button type="button" class="day-coverage-tag" data-action="open-incident" data-id="'+x.i.id+'">'+x.kind+' '+esc(x.start+'–'+x.end)+'</button>').join('');
      return '<div class="day-person '+(closed?'off':absent.length?'absent-row':'')+'">'+(closed?'<span class="day-person-name">'+esc(p.name)+'</span>':'<button type="button" class="name-edit day-person-name" title="Ajustar turno" data-action="edit-shift" data-id="'+esc(p.id)+'" data-date="'+date+'">'+esc(p.name)+'</button>')+'<div class="day-person-meta">'+lines+'</div></div>' 
    }).join('');
    const coverage=extra.filter(x=>!base.some(b=>b.p.id===x.p?.id)).map(x=>'<button type="button" class="day-person coverage-row" data-action="open-incident" data-id="'+x.i.id+'"><span class="day-person-name">'+esc(x.p?.name||personName(x.i.assigned))+'<small>'+esc(x.i.status)+'</small></span><span class="day-coverage-tag">'+x.kind+' · '+x.start+'–'+x.end+'</span></button>').join('');
    const requests=pending.map(i=>'<button type="button" class="day-request" data-action="open-incident" data-id="'+i.id+'"><span>'+esc(i.reason||i.type)+'</span><strong>'+displayHours(i)+'</strong></button>').join('');
    return '<section class="day-shift '+spec.class+(closed?' day-closed':'')+'"><div class="day-shift-head">'+shiftBadge(code)+'<div><h2>'+shiftNames[code]+'</h2><strong>'+spec.start+' – '+spec.end+'</strong></div>'+(closed?'<span class="closed-pill">No se trabaja</span>':current?'<span class="current-pill">En curso</span>':'')+'</div><div class="day-shift-body">'+
      (regular||'<p class="day-empty">'+(data.known?'Sin personal en el rol':'Sin rol cargado')+'</p>')+
      (coverage?'<div class="day-section-label">Cobertura adicional</div>'+coverage:'')+
      (requests?'<div class="day-section-label pending-label">Por cubrir</div>'+requests:'')+
      '</div></section>'
  }).join('');
  function group(label,people,cls){
    people=people.filter(p=>!/^NUEVO\b/i.test(p.name)&&!vacancyName(p.name));
    if(!people.length)return '';
    return '<div class="day-status-line '+cls+'"><strong>'+esc(label)+'</strong><span>'+people.map(p=>esc(p.name)).join(' · ')+'</span></div>'
  }
  const other=data.known?group('Descanso',data.rest,'rest')+group('Vacaciones',data.vac,'vacation')+group('Sin horario',data.unknown,'unknown'):'';
  return (!data.known?'<div class="day-missing"><span>'+icon('alert',16)+' No hay rol base para esta fecha.</span>'+(next&&next!==date?button('Ver '+dateLabel(next),'first-day','arrow','btn small','data-date="'+next+'"'):'')+'</div>':'')+
    '<div class="day-shifts">'+cards+'</div>'+(other?'<div class="day-status-strip">'+other+'</div>':'')
}
function schedule(){
  const isDay=scheduleMode==='day',isRange=scheduleMode==='range',today=currentOperationalDay();
  const ctl=isDay?dateControl():monthControl();
  const nav=isRange?'<div class="date-nav"><label class="control">Desde <input type="date" id="rangeStart" value="'+rangeStart+'"></label><label class="control">Hasta <input type="date" id="rangeEnd" value="'+rangeEnd+'"></label></div>':'<div class="date-nav">'+button('',isDay?'prev-day':'prev-month','left','icon-btn','aria-label="Anterior"')+ctl+button('',isDay?'next-day':'next-month','chevron','icon-btn','aria-label="Siguiente"')+'</div>';
  const filter='<label class="control"><select id="schedulePerson" aria-label="Analista">'+selectOptions([{value:'',label:'Todos los analistas'},...realStaff().map(p=>({value:p.id,label:p.name}))],schedulePerson)+'</select></label>';
  return '<div class="smo-page-title"><h1>Rol de turnos</h1><div class="header-actions">'+button('Compartir rol','role-individual','download','btn')+button('Nueva incidencia','new-incident','plus','btn btn-primary')+'</div></div><div class="role-toolbar"><div class="role-toolbar-left">'+scheduleSwitcher()+nav+filter+button('Hoy','today','','btn small')+'</div></div>'+ '<h1 class="work-date">'+esc(isRange?dateLabel(rangeStart,true)+' — '+dateLabel(rangeEnd,true):isDay?longDate(daySelected):monthLabel(month))+'</h1>'+(schedulePerson?individualSchedule():isDay?dailyHtml():monthlyCalendar())
}
function individualSchedule(){
  const start=scheduleMode==='range'?rangeStart:scheduleMode==='day'?daySelected:month+'-01';
  const end=scheduleMode==='range'?rangeEnd:scheduleMode==='day'?daySelected:month+'-31';
  const sheets=[];
  for(let m=start.slice(0,7);m<=end.slice(0,7);m=addMonths(m,1)){
    const model=roleModel(schedulePerson,m);
    model.cells=model.cells.map(c=>c&&c.date>=start&&c.date<=end?c:null);
    sheets.push(individualHtml(model,true));
  }
  return '<div class="individual-preview" style="display:grid;gap:16px">'+sheets.join('')+'</div>';
}
// Filtros por columna: se guardan únicamente durante la consulta, no en Supabase.
// La dotación se calcula con el rol completo, independientemente de los filtros.
let staffingCache=new Map(), staffingDays=null;
function resetStaffing(){staffingCache.clear();staffingDays=null}
function plannedStaff(i){
  if(staffingCache.has(i))return staffingCache.get(i);
  const result=staffingForRange(i);
  staffingCache.set(i,result);
  return result
}
function staffingForRange(i){
  const range=interval(i),day=operationDate(i);
  const neutral=label=>({label,detail:'',periods:[]});
  if(i.status==='No se trabaja'||closedOverlap(i)?.whole)return neutral('No se trabaja');
  if(i.status==='Cancelado')return neutral('Cancelado');
  if(!range||!dateKnown(day))return neutral('Sin rol');
  if(!staffingDays){
    staffingDays=new Map();
    const parents=new Set(state.incidents.map(x=>x.parentId).filter(x=>x!=null).map(String));
    for(const x of state.incidents){
      if(['Cancelado','Dividido','No se trabaja','Rechazado'].includes(x.status)||parents.has(String(x.id)))continue;
      const r=interval(x);if(!r)continue;
      for(let n=Math.floor((r.start-360)/1440);n<=Math.floor((r.end-361)/1440);n++){
        const key=iso(n);
        if(!staffingDays.has(key))staffingDays.set(key,[]);
        staffingDays.get(key).push({x,r});
      }
    }
  }
  const people=state.staff.filter(p=>(!p.filledFrom||day>=p.filledFrom)&&p.name.trim()&&!/^(?:NUEVO(?:\b|\d|_)|SIN[\s_-]*ANALISTA|VACANTE(?:\b|\d|_))/i.test(normalize(p.name)));
  const cuts=new Set([range.start,range.end]),work=[],away=[];
  function add(list,id,r){
    if(!r||!overlaps(r,range))return;
    const start=Math.max(range.start,r.start),end=Math.min(range.end,r.end);
    cuts.add(start);cuts.add(end);list.push({id,start,end})
  }
  for(const p of people){
    const code=effective(day,p.id);
    if(!p.external&&TURN_CODES.includes(code)&&!isClosedShift(day,code))add(work,p.id,shiftRange(code,day));
  }
  for(const {x,r} of staffingDays.get(day)||[]){
    if(x.absent)add(away,x.absent,r);
    if(x.assigned&&committed.includes(x.status)&&effective(day,x.assigned)!=='VAC'&&!closedOverlap(x)?.whole)add(work,x.assigned,r);
  }
  const times=[...cuts].sort((a,b)=>a-b),periods=[];
  for(let k=1;k<times.length;k++){
    const start=times[k-1],end=times[k];
    const onDuty=row=>row.start<=start&&start<row.end;
    const ids=new Set(work.filter(onDuty).map(row=>row.id));
    for(const row of away)if(onDuty(row))ids.delete(row.id);
    const names=people.filter(p=>ids.has(p.id)).map(p=>p.name);
    const last=periods.at(-1);
    if(last&&JSON.stringify(last.names)===JSON.stringify(names))last.end=end;
    else periods.push({start,end,names});
  }
  const counts=periods.map(p=>p.names.length),min=Math.min(...counts),max=Math.max(...counts);
  const gaps=periods.filter(p=>!p.names.length);
  const label=!max?'Sin personal':!min?'Tramo sin personal':min===max?min+' en turno':min+'–'+max+' en turno';
  const detail=gaps.length?(max?gaps.map(staffHours).join(', '):''):periods.length===1?periods[0].names.join(', '):'Ver horarios';
  return {label,detail,periods}
}
function staffHours(p){return fmtTime(p.start)+'–'+fmtTime(p.end)}
function staffNames(i){
  const {periods,label}=plannedStaff(i);
  if(!periods.length)return '<span class="muted">'+esc(label)+'</span>';
  return periods.map(p=>{
    const hours=periods.length>1?'<time>'+staffHours(p)+'</time>':'';
    const names=p.names.map(name=>'<span class="duty-name">'+esc(name)+'</span>').join('');
    return '<div class="duty">'+hours+(names||'<span aria-label="Sin personal">—</span>')+'</div>'
  }).join('')
}
function staffDetails(i){
  return '<div class="item wide"><label>Personal previsto en turno</label>'+staffNames(i)+'</div>'
}
function onDutyNames(i){
  const {periods,label}=plannedStaff(i);
  if(!periods.length)return [label];
  return [...new Set(periods.flatMap(p=>p.names.length?p.names:['Sin personal']))];
}
const incidentColumns=[
  {key:'folio',label:'Folio',value:i=>String(incidentFolio(i)),display:v=>'#'+v,numeric:true},
  {key:'date',label:'Fecha',value:operationDate,display:v=>dateLabel(v,true)},
  {key:'shift',label:'Turno',value:standardShift,display:v=>v},
  {key:'hours',label:'Horario',value:displayHours,display:v=>v},
  {key:'duty',label:'En turno',values:onDutyNames,value:i=>onDutyNames(i).join(', '),display:v=>v},
  {key:'reason',label:'Motivo',value:i=>i.reason||i.type||'',display:v=>v||'(Sin motivo)'},
  {key:'absent',label:'Ausente',value:i=>i.absent||'',display:v=>v?personName(v):'Sin ausencia'},
  {key:'status',label:'Estado',value:i=>i.status||'',display:v=>v||'(Sin estado)'},
  {key:'assigned',label:'Asignado',value:i=>i.assigned||'',display:v=>v?personName(v):'Sin asignar'}
];
function valuesFor(col,i){return col.values?col.values(i):[col.value(i)]}
function matchesFilters(i,except){
  return incidentColumns.every(c=>c.key===except||!incidentFilters[c.key]||valuesFor(c,i).some(v=>incidentFilters[c.key].has(v)))
}
function filterOptions(col){
  const values=new Set(incidentFilters[col.key]||[]);
  for(const row of monthly())if(matchesFilters(row,col.key))for(const v of valuesFor(col,row))values.add(v);
  return [...values].sort((a,b)=>compareIncidentValue(col,a,b))
}
function quickFilter(key,id){
  const col=incidentColumns.find(c=>c.key===key),selected=incidentFilters[key];
  const items=filterOptions(col).map(v=>({value:'='+v,label:col.display(v)}));
  if(selected?.size>1)items.unshift({value:'multiple',label:selected.size+' seleccionados'});
  const value=!selected?'':selected.size>1?'multiple':'='+[...selected][0];
  return '<label>'+col.label+'<select id="'+id+'">'+selectOptions(items,value,'Todos')+'</select></label>'
}
function setQuickFilter(key,value){
  if(value==='multiple')return;
  if(value)incidentFilters[key]=new Set([value.slice(1)]);else delete incidentFilters[key]
}
const incidentCollator=new Intl.Collator('es-MX',{numeric:true,sensitivity:'base'});
const filterIcon='<svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18l-7 8v5l-4 2v-7z"/></svg>';
const sortIcon='<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 19V5m-4 4 4-4 4 4M16 5v14m-4-4 4 4 4-4"/></svg>';
function resetIncidentFilters(){incidentFilters=Object.create(null);incidentSort=null;closeIncidentFilter(false)}
function compareIncidentValue(col,a,b){
  if(col.numeric)return Number(a)-Number(b);
  if(col.key==='date'||col.key==='shift')return incidentCollator.compare(a,b);
  return incidentCollator.compare(col.display(a),col.display(b));
}
function filteredIncidents(){
  const col=incidentColumns.find(c=>c.key===incidentSort?.key);
  return monthly().filter(i=>matchesFilters(i))
    .sort((a,b)=>(col?compareIncidentValue(col,col.value(a),col.value(b))*(incidentSort.dir==='desc'?-1:1):0)||a.date.localeCompare(b.date)||a.start.localeCompare(b.start)||a.id-b.id);
}
function incidentHeader(col){
  const active=!!incidentFilters[col.key],sorted=incidentSort?.key===col.key;
  return '<th scope="col" '+(sorted?'aria-sort="'+(incidentSort.dir==='asc'?'ascending':'descending')+'"':'')+'><button type="button" class="incident-filter-trigger'+(active?' is-filtered':'')+'" data-filter-column="'+col.key+'" aria-label="Filtrar '+esc(col.label)+'" title="Filtrar y ordenar '+esc(col.label)+'" aria-haspopup="dialog" aria-expanded="false">'+esc(col.label)+'<span class="incident-filter-glyph">'+(sorted?'<span class="incident-sort-arrow">'+(incidentSort.dir==='asc'?'↑':'↓')+'</span>':'')+(active?filterIcon:icon('down',12))+'</span></button></th>';
}
function closeIncidentFilter(restore=true){
  if(!filterMenu)return;
  const trigger=filterMenu.trigger;
  filterMenu.el.remove();filterMenu=null;
  trigger.setAttribute('aria-expanded','false');
  if(restore&&trigger.isConnected)trigger.focus({preventScroll:true});
}
function positionIncidentFilter(){
  if(!filterMenu)return;
  const {trigger,el}=filterMenu,r=trigger.getBoundingClientRect(),edge=8;
  if(r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth){closeIncidentFilter(false);return;}
  el.style.left=Math.max(edge,Math.min(r.left,innerWidth-el.offsetWidth-edge))+'px';
  const below=innerHeight-r.bottom-edge,above=r.top-edge;
  const top=below>=el.offsetHeight||below>=above?r.bottom+4:r.top-el.offsetHeight-4;
  el.style.top=Math.max(edge,Math.min(top,innerHeight-el.offsetHeight-edge))+'px';
}
function updateIncidentFilterList(){
  if(!filterMenu)return;
  const m=filterMenu,col=m.col,q=normalize(m.el.querySelector('[data-filter-search]').value);
  m.visible=m.options.filter(v=>!q||normalize(col.display(v)).includes(q));
  const list=m.el.querySelector('.incident-filter-values');
  list.innerHTML=m.visible.map(v=>'<label class="incident-filter-option"><input type="checkbox" data-filter-option="'+m.options.indexOf(v)+'" '+(m.selected.has(v)?'checked':'')+'><span>'+esc(col.display(v))+'</span></label>').join('')||'<div class="incident-filter-empty">Sin resultados</div>';
  const all=m.el.querySelector('[data-filter-all]'),count=m.visible.filter(v=>m.selected.has(v)).length;
  all.checked=m.visible.length>0&&count===m.visible.length;all.indeterminate=count>0&&count<m.visible.length;all.disabled=!m.visible.length;
  m.el.querySelector('[data-filter-only]').hidden=!q||!m.visible.length;
  m.el.querySelector('[data-filter-apply]').disabled=!count;
  m.el.querySelector('.incident-filter-count').textContent=m.visible.filter(v=>m.selected.has(v)).length+' de '+m.visible.length+' seleccionados';
  positionIncidentFilter();
}
function openIncidentFilter(trigger){
  const key=trigger.dataset.filterColumn;
  if(filterMenu?.trigger===trigger){closeIncidentFilter();return;}
  closeIncidentFilter(false);
  const col=incidentColumns.find(c=>c.key===key);if(!col)return;
  const options=filterOptions(col);
  const el=document.createElement('div');
  el.className='incident-filter-menu';el.setAttribute('role','dialog');el.setAttribute('aria-label','Filtrar '+col.label);
  const sortAsc=col.key==='date'?'Más antiguo primero':col.numeric?'Menor a mayor':col.key==='shift'?'Turno ascendente':'Ordenar A–Z';
  const sortDesc=col.key==='date'?'Más reciente primero':col.numeric?'Mayor a menor':col.key==='shift'?'Turno descendente':'Ordenar Z–A';
  el.innerHTML='<div class="incident-filter-heading"><strong>'+esc(col.label)+'</strong><button type="button" data-filter-cancel aria-label="Cerrar filtro">×</button></div><div class="incident-filter-actions"><button type="button" data-filter-sort="asc">'+sortIcon+esc(sortAsc)+'</button><button type="button" data-filter-sort="desc">'+sortIcon+esc(sortDesc)+'</button><button type="button" data-filter-clear '+(!incidentFilters[key]&&incidentSort?.key!==key?'disabled':'')+'>'+filterIcon+'Quitar filtro de '+esc(col.label)+'</button></div><div class="incident-filter-search">'+icon('search',15)+'<input type="search" data-filter-search placeholder="'+('Buscar en '+esc(col.label))+'" aria-label="Buscar valores de '+esc(col.label)+'"></div><label class="incident-filter-option incident-filter-all"><input type="checkbox" data-filter-all><span>Seleccionar todo</span></label><button type="button" class="incident-filter-only" data-filter-only hidden>Seleccionar solo resultados</button><div class="incident-filter-values"></div><div class="incident-filter-bottom"><span class="incident-filter-count"></span><div><button type="button" class="btn small" data-filter-cancel>Cancelar</button><button type="button" class="btn btn-primary small" data-filter-apply>Aplicar</button></div></div>';
  filterMenu={col,trigger,el,options,visible:[],selected:new Set(incidentFilters[key]||options)};
  document.getElementById('protectedContent').append(el);trigger.setAttribute('aria-expanded','true');
  el.addEventListener('input',e=>{if(e.target.matches('[data-filter-search]'))updateIncidentFilterList()});
  el.addEventListener('change',e=>{
    if(!filterMenu)return;
    const m=filterMenu,t=e.target;
    if(t.matches('[data-filter-all]')){for(const v of m.visible)t.checked?m.selected.add(v):m.selected.delete(v)}
    else if(t.matches('[data-filter-option]')){const v=m.options[Number(t.dataset.filterOption)];t.checked?m.selected.add(v):m.selected.delete(v)}
    else return;
    const all=m.el.querySelector('[data-filter-all]'),n=m.visible.filter(v=>m.selected.has(v)).length;
    all.checked=m.visible.length>0&&n===m.visible.length;all.indeterminate=n>0&&n<m.visible.length;
    for(const box of m.el.querySelectorAll('[data-filter-option]'))box.checked=m.selected.has(m.options[Number(box.dataset.filterOption)]);
    m.el.querySelector('[data-filter-apply]').disabled=!n;
    m.el.querySelector('.incident-filter-count').textContent=m.visible.filter(v=>m.selected.has(v)).length+' de '+m.visible.length+' seleccionados';
  });
  el.addEventListener('click',e=>{
    const t=e.target.closest('button');if(!t||!filterMenu)return;
    const m=filterMenu,k=m.col.key;
    if(t.hasAttribute('data-filter-cancel')){closeIncidentFilter();return}
    if(t.hasAttribute('data-filter-only')){m.selected=new Set(m.visible);updateIncidentFilterList();return}
    if(t.hasAttribute('data-filter-apply')){
      const chosen=m.visible.filter(v=>m.selected.has(v));if(!chosen.length)return;
      if(chosen.length===m.options.length&&!m.el.querySelector('[data-filter-search]').value.trim())delete incidentFilters[k];else incidentFilters[k]=new Set(chosen);
    }else if(t.hasAttribute('data-filter-clear')){
      delete incidentFilters[k];if(incidentSort?.key===k)incidentSort=null;
    }else if(t.hasAttribute('data-filter-sort'))incidentSort={key:k,dir:t.dataset.filterSort};
    else return;
    render();document.querySelector('[data-filter-column="'+k+'"]')?.focus({preventScroll:true});
  });
  updateIncidentFilterList();el.querySelector('[data-filter-search]').focus({preventScroll:true});
}
function staffingClass(i){
  const {periods}=plannedStaff(i);
  if(!periods.length)return 'duty-neutral';
  const minimum=Math.min(...periods.map(p=>p.names.length));
  return minimum===0?'duty-empty':minimum===1?'duty-one':'duty-many'
}
function incidentRow(parts){
  const target=parts.find(pending)||parts[0];
  const reason=x=>'<strong>'+esc(x.reason||x.type)+'</strong>';
  const absent=x=>esc(x.absent?personName(x.absent):'—');
  const sameAbsent=parts.every(x=>x.absent===parts[0].absent);
  const sameDate=parts.every(x=>operationDate(x)===operationDate(parts[0]));
  const sameReason=parts.every(x=>reason(x)===reason(parts[0]));
  return parts.map((x,k)=>{
    const shared=(cls,content)=>k?'':'<td class="'+cls+'" rowspan="'+parts.length+'" data-action="open-incident" data-id="'+target.id+'">'+content+'</td>';
    return '<tr class="clickable '+(k?'folio-part':'folio-start')+' '+staffingClass(x)+'" data-action="open-incident" data-id="'+x.id+'" tabindex="0">'+
      shared('strong','#'+esc(incidentFolio(x)))+
      (sameDate?shared('',dateLabel(operationDate(x),true)):'<td>'+dateLabel(operationDate(x),true)+'</td>')+
      '<td>'+shiftBadge(standardShift(x))+'</td><td class="duty-hours"><span class="strong">'+displayHours(x)+'</span></td>'+
      '<td class="duty-cell">'+staffNames(x)+'</td>'+
      (sameReason?shared('td-incident',reason(x)):'<td class="td-incident">'+reason(x)+'</td>')+
      (sameAbsent?shared('absent-name',absent(x)):'<td>'+absent(x)+'</td>')+
      '<td>'+badge(x.status)+'</td><td>'+esc(x.assigned?personName(x.assigned):'Sin asignar')+'</td>'+
      '<td class="row-chevron">'+icon('chevron',14)+'</td></tr>'
  }).join('')
}
function incidents(){
  const list=groupIncidents(filteredIncidents()),total=groupIncidents(monthly()).length,active=Object.keys(incidentFilters).length;
  const trs=list.map(incidentRow).join('');
  return pageHead('Incidencias','',(active||incidentSort?button('Limpiar filtros','clear-incident-filters','refresh','btn'):'')+button('Exportar','export-incidents','download','btn')+button('Nueva incidencia','new-incident','plus','btn btn-primary'))+incidentNavigation()+
    '<section class="card incident-table-card"><div class="table-wrap"><table class="data-table"><thead><tr>'+incidentColumns.map(incidentHeader).join('')+'<th></th></tr></thead><tbody>'+trs+'</tbody></table></div>'+
    (!list.length?'<div class="empty"><strong>Sin registros para estos filtros</strong>'+(active?'Limpia o modifica los filtros de columna.':'Selecciona otro mes o crea una incidencia.')+'</div>':'')+
    '<div class="card-foot incident-table-foot">'+list.length+' de '+total+' registros'+(active?' · '+active+' filtro'+(active===1?'':'s')+' activo'+(active===1?'':'s'):'')+'</div></section>';
}
function settingsContent(open=''){
  const details=(key,title,summary,content)=>'<details class="setting-group" '+(key===open?'open':'')+'><summary><strong>'+esc(title)+'</strong><span>'+esc(summary)+'</span>'+icon('down',16)+'</summary><div class="setting-content">'+content+'</div></details>';
  const active=realStaff().filter(p=>p.active).length;
  const rules='<div class="compact-rules"><table class="compact-rule-table"><thead><tr><th>Turno</th><th>Horario hasta 27 dic.</th><th>Desde 28 dic.</th><th>TE permitido</th></tr></thead><tbody>'+
  '<tr><td>'+shiftBadge('1T')+'</td><td>06–14</td><td>06–14</td><td>Salida 14–18</td></tr>'+
  '<tr><td>'+shiftBadge('2T')+'</td><td>14–21:30</td><td>14–22</td><td>Entrada 10–14</td></tr>'+
  '<tr><td>'+shiftBadge('3T')+'</td><td>21:30–06</td><td>22–06</td><td>Entrada 17:30–21:30 / 18–22<br>o salida 06–10</td></tr></tbody></table></div>'+
  '<ul class="rule-bullets"><li>TE de 4 h contiguas; en 3T, entrada o salida, nunca ambas.</li><li>DL: turno completo, no 4 h sueltas.</li><li>Sin cruces, vacaciones, ausencias, entradas/salidas de madrugada ni descanso insuficiente.</li></ul>'+
  '<form id="settingsForm"><div class="compact-fields"><div class="field"><label for="rest">Descanso mínimo (h)</label><input id="rest" type="number" min="12" max="48" step=".5" value="'+esc(state.settings.rest)+'" required></div><div class="field"><label for="weeklyLimit">Límite semanal TE (h)</label><input id="weeklyLimit" type="number" min="0" max="168" step=".5" value="'+esc(state.settings.weeklyLimit)+'" required><small>0 = sin límite adicional</small></div></div><label class="preference"><input id="preferExtension" type="checkbox" '+(state.settings.preferExtension?'checked':'')+'>En empate, priorizar TE sobre DL</label><div class="compact-form-actions"><button class="btn btn-primary small" type="submit">Guardar reglas</button></div></form>';
  const dates=Object.entries(CLOSED_SHIFTS).map(([d,t])=>'<div class="off-date"><strong>'+dateLabel(d,true)+'</strong><span>'+t.map(k=>shiftBadge(k)).join(' ')+'</span></div>').join('');
  const people=state.staff.map(p=>'<button type="button" class="compact-person" data-action="edit-person" data-id="'+esc(p.id)+'"><span><strong>'+esc(p.name)+'</strong><small>'+esc(p.id)+'</small></span><span class="person-state '+(activeForRecommendation(p)?'enabled':'')+'">'+(isFelix(p)?(activeForRecommendation(p)?'1T · Sáb y dom':'No habilitado'):p.external?'Externo':p.active?'Habilitado':'No habilitado')+'</span>'+icon('chevron',15)+'</button>').join('');
  const data='<div class="settings-source"><strong>'+esc(state.source.name)+'</strong><span>'+dateLabel(state.source.first,true)+' — '+dateLabel(state.source.last,true)+'</span></div>'+
    '<div class="compact-data-actions">'+button('Importar Excel','import-excel','upload','btn small')+button('Guardar respaldo','export-backup','download','btn small')+button('Restaurar','import-backup','refresh','btn small')+'</div>';
  return '<div class="settings-compact">'+details('rules','Reglas de cobertura',state.settings.rest+' h de descanso',rules)+details('closures','Turnos sin operación',Object.keys(CLOSED_SHIFTS).length+' fechas',dates)+details('people','Personal',active+' habilitados',people)+details('data','Datos y respaldo','Excel / JSON',data)+'</div>'
}
function openSettings(open=''){
  showModal('Configuración',settingsContent(open));$('#modal').classList.add('settings-modal')
}

function render(){
  resetStaffing();
  closeIncidentFilter(false);
  navRender();
  $('#main').innerHTML=({schedule,incidents}[view]||schedule)();
  if(selectedId!==null && !$('#drawer').hidden)renderDrawer();
}
function navigate(v){
  if(v==='settings'){openSettings();return}
  if(v==='individual'){openIndividual();return}
  if(!navItems.some(n=>n[0]===v))v='schedule';
  if(v!==view){const next=daySelected.slice(0,7);if(next!==month)resetIncidentFilters();month=next;}
  view=v;if(!$('#drawer').hidden)closeDrawer();render();window.scrollTo({top:0,behavior:'instant'})
}
function moveMonth(delta){if(view==='incidents'){resetIncidentFilters();incidentFrom=incidentTo='';}month=addMonths(month,delta);if(view==='schedule')daySelected=dateWithRole(month);render()}
function toast(msg,error=false){const t=$('#toast');t.textContent=msg;t.className='show'+(error?' error':'');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.className='',3400)}
// Confirmaciones del portal: nunca se usan alertas/confirmaciones genéricas del navegador.
function requestNotice({title,message,action='Continuar',danger=false,year=null}){
  const dialog=$('#smoNotice'),form=$('#smoNoticeForm'),input=$('#smoNoticeYear');
  const isYear=year!==null;
  if(dialog.open)return Promise.resolve(isYear?null:false);
  closeIncidentFilter(false);
  $('#smoNoticeTitle').textContent=title;
  $('#smoNoticeMessage').textContent=message;
  dialog.dataset.tone=danger?'danger':'normal';
  $('#smoNoticeIcon').innerHTML=icon(danger?'trash':isYear?'calendar':'alert',22);
  $('#smoNoticeField').hidden=!isYear;
  input.disabled=!isYear;input.required=isYear;input.value=isYear?String(year):'';
  const accept=$('#smoNoticeAccept');
  accept.textContent=action;accept.className='btn '+(danger?'smo-notice-destructive':'btn-primary');
  dialog.returnValue='';
  return new Promise(resolve=>{
    const cancelButton=$('#smoNoticeCancel');
    const onSubmit=e=>{e.preventDefault();if(isYear&&!input.reportValidity())return;dialog.close('accept')};
    const onCancel=e=>{e.preventDefault();dialog.close('cancel')};
    const onCancelClick=()=>dialog.close('cancel');
    const onClose=()=>{
      form.removeEventListener('submit',onSubmit);
      dialog.removeEventListener('cancel',onCancel);
      cancelButton.removeEventListener('click',onCancelClick);
      const accepted=dialog.returnValue==='accept';
      resolve(isYear?(accepted?input.value:null):accepted);
    };
    form.addEventListener('submit',onSubmit);
    dialog.addEventListener('cancel',onCancel);
    cancelButton.addEventListener('click',onCancelClick);
    dialog.addEventListener('close',onClose,{once:true});
    dialog.showModal();
    if(isYear){input.focus();input.select()}else cancelButton.focus();
  });
}
function incident(id){return state.incidents.find(i=>i.id===Number(id))}
function reuniteShift(parentId,legacy=false){
  if(parentId==null)return null;
  const parent=incident(parentId);
  if(!parent||parent.status!=='Dividido'||parent.assigned)return null;
  const parts=state.incidents.filter(x=>String(x.parentId)===String(parentId));
  if(parts.length!==2||parts.some(x=>x.assigned||x.status!=='Pendiente'||!interval(x)))return null;
  if(legacy&&(parent.manualSplit||!parts.some(x=>Date.parse(x.updated)>Date.parse(parent.updated)+1000)))return null;
  if(parts.some(x=>['absent','reason','type'].some(key=>(x[key]||'')!==(parent[key]||''))))return null;
  parts.sort((x,y)=>interval(x).start-interval(y).start);
  const [a,b]=parts,full=interval(parent),first=interval(a),last=interval(b);
  if(!full||first.start!==full.start||first.end!==last.start||last.end!==full.end)return null;
  const link='Tramos '+a.id+' y '+b.id;
  const notes=parent.notes||'';
  parent.notes=notes===link?'':notes.endsWith(' · '+link)?notes.slice(0,-link.length-3):notes;
  for(const part of parts){
    if(part.notes&&part.notes!==parent.notes&&!parent.notes.includes(part.notes))
      parent.notes+=(parent.notes?' · ':'')+displayHours(part)+' '+part.notes;
  }
  parent.status='Pendiente';parent.assigned='';parent.updated=new Date().toISOString();
  delete parent.manualSplit;
  state.incidents=state.incidents.filter(x=>!parts.includes(x));
  if(parts.some(x=>x.id===selectedId))selectedId=parent.id;
  return parent
}
function restoreReleasedShifts(){
  for(const x of state.incidents)if(x.status==='Dividido')reuniteShift(x.id,true)
}
async function unassignPlanned(id){
  const i=incident(id);
  if(!i||i.status!=='Programado'||!i.assigned)return;
  const assigned=i.assigned;
  const ok=await requestNotice({title:'Desasignar cobertura',message:'Se quitará a '+personName(assigned)+' del '+dateLabel(i.date,true)+' de '+displayHours(i)+'. Este horario volverá a quedar pendiente.',action:'Desasignar'});
  if(!ok||incident(id)!==i||i.status!=='Programado'||i.assigned!==assigned)return;
  i.assigned='';i.status='Pendiente';i.updated=new Date().toISOString();
  const restored=reuniteShift(i.parentId);
  persist();render();toast(restored?'Turno completo pendiente · '+displayHours(restored):'Cobertura pendiente. Se liberó el tiempo extra.')
}
function openDrawer(id){const i=incident(id);if(!i)return;selectedId=i.id;$('#drawer').hidden=false;$('#overlay').hidden=false;document.body.style.overflow='hidden';renderDrawer();$('#drawer').querySelector('button')?.focus()}
function markIncidentRow(id){
  document.querySelectorAll('.incident-table-card tr[data-id]').forEach(row=>{
    row.classList.toggle('editing-part',id!=null&&row.dataset.id===String(id))
  })
}
function closeDrawer(){selectedId=null;markIncidentRow(null);$('#drawer').hidden=true;$('#overlay').hidden=true;if($('#modal').hidden)document.body.style.overflow=''}
function renderDrawer(){
  markIncidentRow(selectedId);
  const i=incident(selectedId);if(!i){closeDrawer();return}
  const candidates=recommendations(i),eligible=candidates.filter(x=>x.ok),bad=candidates.filter(x=>!x.ok);
  const invalid=validateRole(i),assignedCheck=i.assigned&&person(i.assigned)&&committed.includes(i.status)&&!invalid?evaluate(person(i.assigned),i):null, canAssign=!['Realizado','Cancelado','Dividido','No se trabaja'].includes(i.status)&&!closedOverlap(i);
  const sp=suggestSplit(i),shift=standardShift(i);
  function cRow(c,rank){
    const p=c.person;
    const explanation=c.ok?(c.coverage+' · '+(c.continuous!==null?hours(c.continuous)+' h continuas':'')+(c.rest!==null?' · '+hours(c.rest)+' h descanso mínimo observado':'')):c.reason;
    return '<div class="candidate '+(c.ok?(rank===1?'top':''):'no')+'"><span class="agent-avatar">'+esc(initials(p.name))+'</span><div class="candidate-main"><strong>'+esc(p.name)+(rank===1?'<span class="assignment-tag">Mejor opción</span>':'')+'</strong><p class="'+(!c.ok?'reason':'')+'">'+esc(explanation)+'</p><div class="candidate-meta"><span>'+esc(p.id)+'</span><span title="Rol del colaborador">Ayer '+shiftBadge(c.base[0])+' Hoy '+shiftBadge(c.base[1])+' Mañana '+shiftBadge(c.base[2])+'</span><span>'+hours(c.load.weekHours)+' h TE semana</span></div></div><div class="candidate-right"><strong>'+hours(c.load.monthHours)+' h</strong><small>TE del mes</small>'+(c.ok&&canAssign?button('Asignar','assign-candidate','check','btn btn-secondary small','data-id="'+i.id+'" data-person="'+esc(p.id)+'"'):'')+'</div></div>'
  }
  let suggestion=assignedCheck&&!assignedCheck.ok?'<div class="note-bar warning" style="margin-bottom:9px">'+icon('alert',17)+'<span>La cobertura registrada requiere revisión: '+esc(assignedCheck.reason)+'.</span></div>':'';
  suggestion+=invalid?'<div class="note-bar warning">'+icon('alert',17)+'<span>'+esc(invalid)+'</span></div>':'';
  if(!sp&&!invalid&&!eligible.length)suggestion+='<div class="note-bar warning">'+icon('alert',17)+'<span>No hay candidatos que cumplan las reglas. Revisa los motivos de descarte o considera el turno completo.</span></div>';
  const split=sp&&!invalid?'<section class="card"><div class="card-head"><h2>Cobertura por tramos</h2></div>'+splitOptions(sp,i.id)+'</section>':'';
  $('#drawer').innerHTML='<div class="drawer-header"><div><span class="badge neutral">Folio #'+i.id+'</span><h2>'+esc(i.reason||i.type)+'</h2><p class="sub">'+longDate(i.date)+' · '+displayHours(i)+'</p></div><div class="actions">'+button('Editar','edit-incident','edit','btn small','data-id="'+i.id+'"')+'<button class="icon-btn" data-action="close-drawer" aria-label="Cerrar detalle">'+icon('close',18)+'</button></div></div>'+
    '<div class="drawer-content"><section class="card"><div class="card-head"><h2>Datos de cobertura</h2>'+badge(i.status)+'</div><div class="card-body detail-summary">'+staffDetails(i)+'<div class="item"><label>Turno</label><strong>'+shiftBadge(shift)+' '+esc(shifts[shift]?.label||'Sin turno')+'</strong></div><div class="item"><label>Tiempo extra solicitado</label><strong>'+hours(duration(i))+' h</strong></div><div class="item"><label>Persona ausente</label><strong>'+esc(i.absent?personName(i.absent):'No especificada')+'</strong></div><div class="item"><label>Persona asignada</label><strong>'+esc(i.assigned?personName(i.assigned):'Sin asignar')+'</strong>'+(i.status==='Programado'&&i.assigned?button('Desasignar','unassign-planned','','btn small release-assignment','data-id="'+i.id+'"'):'')+'</div><div class="item"><label>Tipo de incidencia</label><strong>'+esc(i.type)+'</strong></div><div class="item"><label>Origen</label><strong>'+esc(i.source||'Captura manual')+'</strong></div>'+(i.notes?'<div class="item wide"><label>Observaciones</label><strong style="font-weight:500">'+esc(i.notes)+'</strong></div>':'')+'</div></section>'+
    split+'<section class="card"><div class="card-head"><div><h2>Sugerencias automáticas</h2><p class="sub">Menor TE mensual entre quienes cumplen las reglas de cobertura y descanso.</p></div><span class="badge '+(eligible.length?'available':'blocked')+'">'+eligible.length+' candidato'+(eligible.length===1?'':'s')+'</span></div>'+'<div class="suggestion-rules"><span>TE de 4 h contiguas · DL turno completo · 3T entrada o salida, nunca ambas · '+hours(state.settings.rest)+' h descanso.</span>'+button('Ver reglas','go-settings','settings','btn small')+'</div>'+(suggestion?'<div class="card-body">'+suggestion+'</div>':'')+
    (!invalid?eligible.map((x,k)=>cRow(x,k+1)).join(''):'')+
    (!invalid&&bad.length?'<div class="card-head" style="background:#f8fafc"><h3>Descartados o no habilitados</h3><span class="muted" style="font-size:12px">'+bad.length+'</span></div>'+bad.map(x=>cRow(x,0)).join(''):'')+'</section>'+
    '</div><div class="drawer-actions">'+button('Eliminar registro','delete-incident','trash','btn btn-danger small','data-id="'+i.id+'"')+button('Cerrar','close-drawer','close','btn')+'</div>'
}
function showModal(title,body){
  $('#modal').classList.remove('role-modal','quick-modal','settings-modal','share-modal');$('#modal').setAttribute('aria-label',title);$('#modal').innerHTML='<div class="modal-head"><h2>'+esc(title)+'</h2><button class="icon-btn" data-action="close-modal" aria-label="Cerrar formulario">'+icon('close',18)+'</button></div><div class="modal-body">'+body+'</div>';
  $('#modalOverlay').hidden=false;$('#modal').hidden=false;document.body.style.overflow='hidden';$('#modal').querySelector('input,select,button')?.focus();
}
function closeModal(){$('#modal').classList.remove('role-modal','quick-modal','settings-modal','share-modal');$('#modal').hidden=true;$('#modalOverlay').hidden=true;if($('#drawer').hidden)document.body.style.overflow=''}
function selectOptions(items,selected='',blank=''){return (blank?'<option value="">'+esc(blank)+'</option>':'')+items.map(x=>typeof x==='string'?'<option value="'+esc(x)+'" '+(x===selected?'selected':'')+'>'+esc(x)+'</option>':'<option value="'+esc(x.value)+'" '+(x.value===selected?'selected':'')+'>'+esc(x.label)+'</option>').join('')}
function staffOptions(selected,blank){return selectOptions(state.staff.map(p=>({value:p.id,label:p.name+' · '+p.id+(p.external?' (externo)':'')})),selected,blank)}
// Captura rápida: con el rol seleccionado se calculan las horas y los candidatos antes de guardar.
let incidentChoice=null,incidentOriginal=null,incidentOrigin='schedule';
function shiftAtPresent(date){
  if(date!==currentOperationalDay())return '1T';
  const m=plantClock().minutes;
  if(m>=360&&m<840)return '1T';
  if(m>=840&&m<timeMin(shiftSpec('2T',date).end))return '2T';
  return '3T'
}
function shiftOptions(date,selected){
  return selectOptions(TURN_CODES.map(k=>{const x=shiftSpec(k,date);return {value:k,label:k+' · '+x.start+'–'+x.end+(isClosedShift(date,k)?' · NT':'')}}),selected)
}
function blockOptions(date,sh){
  const x=shiftSpec(sh,date),opts=[{value:'full',label:'Completo · '+x.start+'–'+x.end,start:x.start,end:x.end}];
  if(sh!=='3T'){
    const firstEnd=fmtTime(timeMin(x.start)+240),lastStart=fmtTime(timeMin(x.end)-240);
    opts.push({value:'first',label:x.start+'–'+firstEnd,start:x.start,end:firstEnd},{value:'second',label:lastStart+'–'+x.end,start:lastStart,end:x.end});
  }
  opts.push({value:'custom',label:'Personalizado'});
  return opts
}
function incidentAnalysts(date,sh){
  const r=shiftRange(sh,date),base=staffList().filter(p=>!/^NUEVO\b/i.test(p.name)&&!vacancyName(p.name)&&effective(date,p.id)===sh).map(p=>({value:p.id,label:p.name}));
  if(!r||isClosedShift(date,sh))return base;
  for(const i of state.incidents){
    if(!committed.includes(i.status)||!i.assigned||!interval(i)||!overlaps(r,interval(i)))continue;
    const p=person(i.assigned);if(!p||p.external||!activeForRecommendation(p)||base.some(x=>x.value===p.id))continue;
    base.push({value:p.id,label:p.name+' (cobertura)'});
  }
  return base
}
function incidentAnalystOptions(date,sh,selected,existing=null){
  const list=incidentAnalysts(date,sh);
  if(existing&&selected&&!list.some(p=>p.value===selected))list.push({value:selected,label:personName(selected)+' (registro anterior)'});
  return '<option value=""'+(selected?'':' selected')+'>Apoyo adicional / sin ausencia</option>'+selectOptions(list,selected)
}
function newIncident(existing=null,prefill=null){
  incidentOriginal=existing||null;incidentOrigin=view;
  const defDate=prefill?.date||(view==='schedule'?daySelected:month===currentOperationalDay().slice(0,7)?currentOperationalDay():Object.keys(state.calendar).sort().find(d=>d.startsWith(month))||month+'-01');
  const selectedShift=schedulePerson&&view==='schedule'?effective(defDate,schedulePerson):null;const sh=existing?standardShift(existing):prefill?.shift||(TURN_CODES.includes(selectedShift)?selectedShift:shiftAtPresent(defDate));
  const date=existing?operationDate(existing):defDate,spec=shiftSpec(sh,date);
  const i=existing||{date,start:spec.start,end:spec.end,type:'Apoyo operativo',reason:'Apoyo operativo',absent:schedulePerson&&view==='schedule'&&incidentAnalysts(date,sh).some(p=>p.value===schedulePerson)?schedulePerson:'',assigned:'',status:'Pendiente',notes:''};
  const blocks=blockOptions(date,sh),block=blocks.find(b=>b.start===i.start&&b.end===i.end)?.value||'custom';
  const reason=i.reason||i.type||'Falta de analista';
  const reasons=[...types];if(!reasons.includes(reason))reasons.push(reason);
  incidentChoice=i.assigned?{kind:'existing',person:i.assigned,status:i.status}:null;
  showModal(existing?'Editar incidencia #'+existing.id:'Nueva incidencia','<form id="incidentForm" class="quick-incident" data-id="'+(existing?existing.id:'')+'">'+
    '<div class="quick-fields"><div class="field"><label for="incDate">Fecha</label><input id="incDate" type="date" value="'+esc(date)+'" required></div>'+
    '<div class="field"><label for="incShift">Turno</label><select id="incShift">'+shiftOptions(date,sh)+'</select></div>'+
    '<div class="field"><label for="incAbsent">Analista a cubrir</label><select id="incAbsent">'+incidentAnalystOptions(date,sh,i.absent,existing)+'</select></div>'+
    '<div class="field"><label for="incReason">Motivo</label><select id="incReason">'+selectOptions(reasons,reason)+'</select></div>'+
    '<div class="field wide" id="incOtherWrap" '+(reason==='Otra'?'':'hidden')+'><label for="incOther">Especificar motivo</label><input id="incOther" maxlength="150" placeholder="Motivo de la incidencia"></div>'+
    '<div class="field wide"><label for="incBlock">Cobertura</label><select id="incBlock">'+selectOptions(blocks,block)+'</select></div>'+
    '<div class="quick-hours wide" id="incCustomHours" '+(block==='custom'?'':'hidden')+'><div class="field"><label for="incStart">Inicio</label><input id="incStart" type="time" value="'+esc(i.start)+'"></div><div class="field"><label for="incEnd">Fin</label><input id="incEnd" type="time" value="'+esc(i.end)+'"></div></div></div>'+
    '<div id="incidentSuggestions" aria-live="polite"></div>'+
    '<details class="quick-advanced" '+(existing&&['Confirmado','Realizado','Cancelado','Rechazado','Dividido','No se trabaja'].includes(i.status)?'open':'')+'><summary>Opciones adicionales</summary><div class="quick-fields"><div class="field"><label for="incStatus">Estado</label><select id="incStatus">'+selectOptions(statusList,i.status)+'</select></div><div class="field"><label for="incNotes">Observaciones</label><textarea id="incNotes" rows="2" maxlength="800">'+esc(i.notes||'')+'</textarea></div></div></details>'+
    '<div class="quick-actions"><button type="button" class="btn" data-action="close-modal">Cancelar</button><button type="submit" id="incSave" class="btn btn-primary">'+icon('check',16)+'Guardar incidencia</button></div></form>');
  $('#modal').classList.add('quick-modal');
  updateIncidentSuggestions()
}
function draftIncident(){
  const old=incidentOriginal,reason=$('#incReason')?.value||'',other=$('#incOther')?.value?.trim()||'';
  const selectedDate=$('#incDate')?.value||'',start=$('#incStart')?.value||'',sh=$('#incShift')?.value;
  const date=validDate(selectedDate)&&sh==='3T'&&timeMin(start)<360?plusDate(selectedDate,1):selectedDate;
  const type=types.includes(reason)?reason:(old&&reason===old.reason?old.type:'Otra');
  return {...(old||{}),id:old?.id??state.nextId,date,start,end:$('#incEnd')?.value||'',type,reason:reason==='Otra'?(other||'Otra'):reason,absent:$('#incAbsent')?.value||'',assigned:'',status:$('#incStatus')?.value||'Pendiente',notes:$('#incNotes')?.value||'',source:old?.source||'Captura manual'};
}
function draftIssue(i){
  const range=interval(i),date=$('#incDate')?.value,shift=$('#incShift')?.value;
  const target=validDate(date)?shiftRange(shift,date):null;
  if(!range||!target)return 'Selecciona una fecha y turno válidos.';
  if(range.start<target.start||range.end>target.end)return 'El horario debe estar dentro del turno seleccionado.';
  return validateRole(i)
}
function changeQuickRole(resetCustom=false){
  const date=$('#incDate').value,sh=$('#incShift').value;if(!validDate(date)||!TURN_CODES.includes(sh)){updateIncidentSuggestions();return}
  const oldAbsent=$('#incAbsent').value,oldBlock=$('#incBlock').value;
  $('#incShift').innerHTML=shiftOptions(date,sh);
  const analysts=incidentAnalysts(date,sh);
  const selected=analysts.some(p=>p.value===oldAbsent)?oldAbsent:'';
  $('#incAbsent').innerHTML=incidentAnalystOptions(date,sh,selected);
  if(['Falta de analista','Apoyo operativo'].includes($('#incReason').value))$('#incReason').value=selected?'Falta de analista':'Apoyo operativo';
  const options=blockOptions(date,sh),block=(!resetCustom&&options.some(b=>b.value===oldBlock))?oldBlock:'full';
  $('#incBlock').innerHTML=selectOptions(options,block);
  incidentChoice=null;$('#incStatus').value='Pendiente';changeQuickBlock()
}
function changeQuickBlock(){
  const date=$('#incDate').value,sh=$('#incShift').value,block=$('#incBlock').value;
  const option=blockOptions(date,sh).find(b=>b.value===block);
  $('#incCustomHours').hidden=block!=='custom';
  if(option&&option.start){$('#incStart').value=option.start;$('#incEnd').value=option.end}
  if(incidentChoice?.kind!=='existing')incidentChoice=null;
  updateIncidentSuggestions()
}
function updateIncidentSuggestions(){
  const el=$('#incidentSuggestions');if(!el)return;
  const i=draftIncident(),valid=interval(i),locked=['Cancelado','Dividido','Realizado','No se trabaja'].includes(i.status);
  const issue=draftIssue(i);
  const chosen=incidentChoice;
  let body='';
  if(chosen?.kind==='existing'&&chosen.person){
    body+='<div class="quick-current"><div><span>Asignación actual</span><strong>'+esc(personName(chosen.person))+'</strong></div><button type="button" class="btn small" data-action="clear-quick-choice">Quitar</button></div>'
  }
  if(issue){body+='<div class="quick-warning">'+icon('alert',15)+esc(issue)+'</div>'}
  else if(locked){body+='<div class="quick-warning">Estado '+esc(i.status)+': sin nueva cobertura.</div>'}
  else{
    const request={...i,status:'Pendiente'},all=recommendations(request),valid=all.filter(c=>c.ok),split=suggestSplit(request);
    if(!valid.length&&!split){body+='<div class="quick-warning">'+icon('info',15)+'No hay cobertura que cumpla las reglas. Puedes guardar pendiente.</div>'}
    const rows=valid.map(c=>{
      const selected=(chosen?.kind==='single'||chosen?.kind==='existing')&&chosen.person===c.person.id;
      const kind=c.coverage.startsWith('DL')?'DL':c.coverage;
      return '<button type="button" class="quick-candidate '+(selected?'chosen':'')+'" data-action="select-quick-candidate" data-person="'+esc(c.person.id)+'"><span class="quick-radio">'+(selected?icon('check',13):'')+'</span><span class="quick-name"><strong>'+esc(c.person.name)+'</strong><small>'+esc(kind)+' · '+hours(duration(i))+' h</small></span><span class="quick-load">'+hours(c.load.monthHours)+' h TE mes</span></button>'
    }).join('');
    if(rows)body+='<div class="quick-candidate-list">'+rows+'</div>';
    if(split)body+=splitOptions(split,null,chosen);
    if((rows||split)&&!chosen)body+='<div class="quick-hint">Selecciona una sugerencia para programar; si no, guarda pendiente.</div>';
    const bad=all.filter(c=>!c.ok&&activeForRecommendation(c.person));
    if(bad.length)body+='<details class="quick-discarded"><summary>'+bad.length+' descartado'+(bad.length===1?'':'s')+'</summary>'+bad.map(c=>'<div><strong>'+esc(c.person.name)+'</strong><span>'+esc(c.reason)+'</span></div>').join('')+'</details>'
  }
  el.innerHTML='<section class="quick-suggestions"><div class="quick-title"><h3>Sugerencias de cobertura</h3><span>'+esc(i.start)+'–'+esc(i.end)+' · '+hours(duration(i))+' h</span></div>'+body+'</section>';
  const save=$('#incSave');if(save)save.innerHTML=icon('check',16)+(chosen?.kind==='single'||chosen?.kind==='pair'?'Programar cobertura':incidentOriginal?'Guardar cambios':'Guardar pendiente');
}
function selectQuickCandidate(id){
  const i=draftIncident(),p=person(id);
  if(!p)return;
  if(draftIssue(i)){toast(draftIssue(i),true);return}
  const a=evaluate(p,{...i,status:'Pendiente'});
  if(!a.ok){toast(a.reason,true);return}
  incidentChoice={kind:'single',person:id};$('#incStatus').value='Programado';updateIncidentSuggestions()
}
function splitOptions(sp,id,chosen){
  const quick=id===null;
  const option=(mode,label)=>{
    const active=quick&&chosen?.kind==='pair'&&chosen.mode===mode;
    const attrs=quick?'aria-pressed="'+!!active+'"':'data-id="'+id+'"';
    return button(label,quick?'select-part':'assign-part',active?'check':'',active?'btn btn-primary small':'btn small',attrs+' data-mode="'+mode+'"');
  };
  const lines=[['one',sp.first,sp.one],['two',sp.second,sp.two]].map(([mode,part,c])=>
    '<div class="split-part"><div><strong>'+esc(displayHours(part))+'</strong><br>'+esc(c?.person.name||'Sin candidato disponible')+'</div>'+
    (c?option(mode,'Solo este tramo'):'')+'</div>').join('');
  return '<div class="split-block"><p class="sub">Si eliges un tramo, el otro quedará pendiente de cobertura.</p>'+lines+
    '<div class="form-actions">'+(quick?(chosen?.kind==='pair'?button('Quitar selección','clear-quick-choice','','btn small'):''):option('none','Dividir sin asignar'))+
    (sp.one&&sp.two?option('both','Programar ambos'):'')+'</div></div>';
}
function splitChoice(sp,mode){
  if(!sp||!['one','two','both','none'].includes(mode))return null;
  const one=['one','both'].includes(mode),two=['two','both'].includes(mode);
  if((one&&!sp.one)||(two&&!sp.two))return null;
  if(one&&two&&sp.one.person.id===sp.two.person.id)return null;
  return {kind:'pair',mode,one:one?sp.one.person.id:'',two:two?sp.two.person.id:''};
}
function selectPart(mode){
  const i=draftIncident();if(draftIssue(i))return;
  const choice=splitChoice(suggestSplit({...i,status:'Pendiente'}),mode);
  if(!choice)return;
  incidentChoice=choice;$('#incStatus').value='Programado';updateIncidentSuggestions()
}
function storeParts(i,sp,choice){
  const make=(part,assigned)=>({...part,id:state.nextId++,parentId:i.id,assigned,status:assigned?'Programado':'Pendiente',source:'División de folio '+i.id,updated:new Date().toISOString()});
  const a=make(sp.first,choice.one),b=make(sp.second,choice.two);
  i.status='Dividido';i.assigned='';i.updated=a.updated;i.manualSplit=choice.mode==='none';
  i.notes=(i.notes?i.notes+' · ':'')+'Tramos '+a.id+' y '+b.id;
  state.incidents.push(a,b);
  return {a,b,message:[a,b].map(x=>displayHours(x)+' · '+(x.assigned?personName(x.assigned):'Pendiente')).join(' / ')};
}
function clearQuickChoice(){
  incidentChoice=null;$('#incStatus').value='Pendiente';updateIncidentSuggestions()
}
async function submitQuickIncident(){
  const old=incidentOriginal,i={...draftIncident(),updated:new Date().toISOString()};
  if(!interval(i)||!i.reason){toast('Verifica fecha, horas y motivo.',true);return}
  const baseDate=$('#incDate').value,baseShift=$('#incShift').value,range=interval(i),target=shiftRange(baseShift,baseDate);
  if((!target||range.start<target.start||range.end>target.end)&&!(old&&old.date===i.date&&old.start===i.start&&old.end===i.end)){toast('El horario debe estar dentro del turno seleccionado.',true);return}
  if(i.reason==='Otra'&&!$('#incOther').value.trim()){toast('Especifica el motivo.',true);return}
  const allowed=incidentAnalysts(operationDate(i),standardShift(i)).some(p=>p.value===i.absent);
  if(i.absent&&!allowed&&!(old&&old.absent===i.absent&&old.date===i.date&&old.start===i.start&&old.end===i.end)){toast('Selecciona un analista del turno.',true);return}
  const closure=closedOverlap(i),choice=incidentChoice;
  if(closure&&!closure.whole){toast('El tramo cruza un turno sin operación.',true);return}
  if(closure?.whole){i.status='No se trabaja';i.assigned=old?.assigned||'';}
  else if(choice?.kind==='pair'){
    if(i.status!=='Programado'){toast('Quita la selección de tramos para cambiar el estado.',true);return}
    const sp=suggestSplit({...i,status:'Pendiente'}),now=splitChoice(sp,choice.mode);
    if(!now||now.one!==choice.one||now.two!==choice.two){clearQuickChoice();toast('Revisa la disponibilidad de los tramos.',true);return}
    if(old&&!pending(old)&&!await requestNotice({title:'Sustituir cobertura',message:'La asignación anterior se sustituirá por los tramos seleccionados. Los demás quedarán pendientes.',action:'Sustituir cobertura'}))return;
    if(old)state.incidents[state.incidents.findIndex(x=>x.id===old.id)]=i;
    else{state.nextId++;state.incidents.push(i)}
    const result=storeParts(i,sp,choice);
    finishQuickIncident(i,result.message);return
  }else if(choice?.person){
    i.assigned=choice.person;
    if(i.assigned===i.absent){toast('No puede cubrirse a sí mismo.',true);return}
    if(i.status==='Pendiente')i.status='Programado';
    if(committed.includes(i.status)){
      const p=person(i.assigned),a=p?evaluate(p,i):null;
      if(!a?.ok){
        if(isFelix(p)){toast(a.reason,true);return}
        if(absenceConflict(i.assigned,i)){toast('No se permite tiempo extra durante vacaciones o ausencia.',true);return;}
        const same=old&&old.assigned===i.assigned&&old.date===i.date&&old.start===i.start&&old.end===i.end&&committed.includes(old.status)&&choice.kind==='existing';
        if(!same){toast((a?.reason||'Sin rol validado')+'. No se puede programar.',true);return}
        if(!await requestNotice({title:'Conservar cobertura histórica',message:'Esta cobertura no cumple la regla actual. ¿Deseas conservar la asignación histórica?',action:'Conservar cobertura'}))return
      }
    }
  }else if(committed.includes(i.status)){toast('Selecciona una sugerencia para programar.',true);return}
  if(old)state.incidents[state.incidents.findIndex(x=>x.id===old.id)]=i;else{state.incidents.push(i);state.nextId++}
  const restored=old?.assigned&&!i.assigned&&reuniteShift(i.parentId);
  if(restored){finishQuickIncident(restored,'Turno completo pendiente · '+displayHours(restored));return}
  finishQuickIncident(i,old?'Incidencia actualizada.':'Incidencia guardada.')
}
function finishQuickIncident(i,message){
  const origin=incidentOrigin,wasEdit=!!incidentOriginal;
  persist();closeModal();
  if(origin==='schedule'){
    if(selectedId!==null)closeDrawer();
    view='schedule';daySelected=operationDate(i);month=daySelected.slice(0,7);if(scheduleMode==='range'&&(daySelected<rangeStart||daySelected>rangeEnd)){rangeStart=month+'-01';rangeEnd=plusDate(addMonths(month,1)+'-01',-1);}
  }else{
    const next=operationDate(i).slice(0,7);if(next!==month)resetIncidentFilters();month=next;view='incidents';
  }
  render();toast(message)
}

function editShift(id,date){
  const p=person(id), cur=effective(date,id);
  showModal('Ajustar turno','<form id="shiftForm" data-id="'+esc(id)+'" data-date="'+esc(date)+'"><p style="margin-bottom:15px"><strong>'+esc(p.name)+'</strong> · '+longDate(date)+'</p>'+(isClosedShift(date,cur)?'<div class="note-bar warning"><strong>No se trabaja en este turno.</strong></div>':'')+'<div class="field"><label for="shiftCode">Horario</label><select id="shiftCode">'+selectOptions([...new Set([...BASE_SHIFT_CODES,...Object.keys(roleAbsenceTypes)])].map(k=>{let x=shiftSpec(k,date);return {value:k,label:k+' · '+x.label+(x.start?' ('+x.start+'–'+x.end+')':'')}}),(vacancyName(p.name)?cur:fullAbsenceCode(date,id)||cur)||'ND')+'</select><small>Las ausencias generan una incidencia pendiente de cobertura. DL se calcula desde TE.</small></div><div class="form-actions">'+button('Restaurar original','reset-shift','refresh','btn','data-id="'+esc(id)+'" data-date="'+esc(date)+'"')+'<button type="submit" class="btn btn-primary">Guardar ajuste</button></div></form>')
}
function editPerson(id){
  const p=person(id);if(!p)return;
  showModal('Editar colaborador','<form id="personForm" data-id="'+esc(id)+'"><div class="form-grid"><div class="field"><label>Clave</label><input value="'+esc(p.id)+'" disabled></div><div class="field"><label for="personName">Nombre</label><input id="personName" required maxlength="80" value="'+esc(p.name)+'"></div></div><label class="preference"><input id="personActive" type="checkbox" '+(activeForRecommendation(p)?'checked':'')+(p.external&&!isFelix(p)?' disabled':'')+'>'+(isFelix(p)?'Habilitar apoyo en primer turno de sábado y domingo':'Habilitar para sugerencias automáticas')+'</label><div class="form-actions">'+button('Cancelar','close-modal','','btn')+'<button class="btn btn-primary" type="submit">Guardar</button></div></form>')
}
// Roles individuales: vista mensual, impresión y descarga PNG, generadas en el dispositivo.
let individualStart=month,individualMonth=month,individualCount=1;
function roleModel(id,m){
  const p=person(id),[y,mo]=m.split('-').map(Number);
  const count=new Date(Date.UTC(y,mo,0)).getUTCDate(),offset=(new Date(Date.UTC(y,mo-1,1)).getUTCDay()+6)%7;
  const cells=Array.from({length:Math.ceil((offset+count)/7)*7},(_,idx)=>{
    const day=idx-offset+1;
    if(day<1||day>count)return null;
    const date=m+'-'+String(day).padStart(2,'0'),base=effective(date,id),code=roleDayCode(date,id);
    const spec=shiftSpec(base,date),extra=dayExtra(date,id),absences=dayAbsences(date,id);
    const missing=code!=='NT'&&(!dateKnown(date)||!base||base==='ND');
    return {day,date,absences,code:missing?'ND':code,base,closed:isClosedShift(date,base),shift:!missing&&spec.start?spec.start+'–'+spec.end:'',extras:extra.map(i=>({text:i.start+'–'+i.end,status:i.status,kind:assignmentKind(p,i),overnight:timeMin(i.end)<timeMin(i.start)})),missing}
  });
  return {p,m,cells,period:monthLabel(m),count}
}
function individualHtml(model,editable=false){
  const weekdays=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
  let body=model.cells.map(c=>{
    if(!c)return '<div class="role-cell role-empty"></div>';
    const sp=shifts[c.code]||shifts.ND;
    let te=c.extras.map(x=>'<span class="role-extra">'+(c.code==='DL'?'':esc(x.kind)+' ')+esc(x.text)+(x.status==='Programado'?' (P)':'')+'</span>').join('');
    const text=c.missing?'Sin rol':c.code==='D'?'Descanso':c.code==='VAC'?'Vacaciones':c.code==='DL'?'Desc. laborado':(['INC','PER','FAL','CAP','AUS'].includes(c.code)?shifts[c.code].label:c.shift);
    const edit=editable&&dateKnown(c.date)&&c.code!=='NT'?button('','edit-shift','edit','role-edit','data-id="'+esc(model.p.id)+'" data-date="'+c.date+'" title="Editar horario" aria-label="Editar horario del '+c.date+'"'):' '; 
    const absence=c.absences.map(i=>editable?button(absenceText(i),'open-incident','','role-absence','data-id="'+i.id+'"'):'<span class="role-absence">'+esc(absenceText(i))+'</span>').join('');
    return '<div class="role-cell '+sp.class+(c.closed?' closed-role':'')+(c.extras.length?' role-has-extra':'')+'"><div class="role-day"><b>'+c.day+'</b>'+shiftBadge(c.code)+edit+'</div><span class="role-time">'+esc(text)+'</span>'+(c.closed?'<span class="role-closed-label">NO SE TRABAJA</span>':te)+absence+'</div>' 
  }).join('');
  return '<div class="role-sheet"><div class="role-sheet-head"><div><span>ROL DE TURNOS</span><h2>'+esc(model.p.name)+'</h2><p>'+esc(model.period)+' · Clave '+esc(model.p.id)+'</p></div><div class="role-sheet-mark">QA</div></div>'+
    '<div class="role-week">'+weekdays.map(x=>'<div>'+x+'</div>').join('')+'</div><div class="role-grid">'+body+'</div>'+
    '<div class="role-sheet-legend"><span>'+shiftBadge('1T')+' / '+shiftBadge('2T')+' / '+shiftBadge('3T')+' Turnos</span><span>'+shiftBadge('D')+' Descanso normal</span><span>'+shiftBadge('DL')+' Descanso laborado</span><span>'+shiftBadge('VAC')+' Vacaciones</span><span><b class="nt-total">NT / rojo:</b> no se trabaja.</span><span>P = TE programado</span></div><div class="role-sheet-note">3T finaliza al día siguiente.</div></div>'
}
function addMonths(m,delta){
  const [y,mo]=m.split('-').map(Number);
  return new Date(Date.UTC(y,mo-1+delta,1)).toISOString().slice(0,7)
}
function realStaff(){return staffList().filter(p=>!/^NUEVO\b/i.test(p.name)&&!vacancyName(p.name))}
function roleMonths(){return Array.from({length:individualCount},(_,i)=>addMonths(individualStart,i))}
function rolePeriod(){const ms=roleMonths();return ms.length===1?monthLabel(ms[0]):monthLabel(ms[0])+' — '+monthLabel(ms.at(-1))}
let roleFormat='pdf',sharePreview=false;
const TEAM='__team__';
function shareContent(){
  const people=realStaff(),team=rolePersonId===TEAM;
  if(!people.length)return '<p class="empty">No hay colaboradores en el rol.</p>';
  if(!team&&!people.some(p=>p.id===rolePersonId))rolePersonId=people[0].id;
  const months=roleMonths(),last=months.at(-1);
  if(!months.includes(individualMonth))individualMonth=individualStart;
  if(!team&&roleFormat==='png'&&individualCount!==1)roleFormat='pdf';
  const available=Object.keys(state.calendar).filter(d=>d.slice(0,7)>=individualStart&&d.slice(0,7)<=last).length;
  const days=months.reduce((n,m)=>{const [y,k]=m.split('-').map(Number);return n+new Date(Date.UTC(y,k,0)).getUTCDate()},0);
  return '<div class="share-form"><div class="field"><label for="rolePerson">Colaborador</label><select id="rolePerson">'+selectOptions([{value:TEAM,label:'Todo el equipo'},...people.map(p=>({value:p.id,label:p.name}))],rolePersonId)+'</select></div>'+
    '<div class="compact-fields"><div class="field"><label for="roleStart">Desde</label><input id="roleStart" type="month" value="'+individualStart+'" required></div><div class="field"><label for="roleCount">Periodo</label><select id="roleCount">'+selectOptions([1,3,6,12].map(n=>({value:String(n),label:n===1?'1 mes':n+' meses'})),String(individualCount))+'</select></div></div>'+
    (team?'':'<div class="field"><label for="roleFormat">Formato</label><select id="roleFormat">'+selectOptions([{value:'pdf',label:'PDF'},...(individualCount===1?[{value:'png',label:'Imagen (PNG)'}]:[]),{value:'print',label:'Imprimir'}],roleFormat)+'</select></div>')+
    '<div class="share-range"><strong>'+esc(rolePeriod())+'</strong>'+(available<days?'<small>'+available+' de '+days+' días con rol</small>':'')+'</div>'+
    '<div class="compact-form-actions"><button type="button" data-action="generate-role" class="btn btn-primary" '+(exporting?'disabled':'')+'>'+icon(roleFormat==='print'&&!team?'file':'download',16)+(team?'Descargar ZIP':roleFormat==='print'?'Imprimir':'Descargar '+roleFormat.toUpperCase())+'</button></div>'+
    (!team?'<details id="sharePreview" class="share-preview" '+(sharePreview?'open':'')+'><summary>Vista previa</summary><div class="share-preview-bar"><select id="sharePreviewMonth" aria-label="Vista previa del mes">'+selectOptions(months.map(m=>({value:m,label:monthLabel(m)})),individualMonth)+'</select></div><div id="rolePreview">'+individualHtml(roleModel(rolePersonId,individualMonth))+'</div></details>':'')+'</div>'
}
function openIndividual(){
  if(schedulePerson)rolePersonId=schedulePerson;
  individualStart=scheduleMode==='range'?rangeStart.slice(0,7):month;individualMonth=individualStart;individualCount=1;roleFormat='pdf';sharePreview=true;
  showModal('Compartir rol',shareContent());$('#modal').classList.add('share-modal')
}
function refreshIndividual(){
  sharePreview=Boolean($('#sharePreview')?.open);
  const body=$('#modal').querySelector('.modal-body');if(body)body.innerHTML=shareContent()
}
function generateRole(){
  if(exporting)return;
  if(rolePersonId===TEAM){exportRole(true);return}
  if(roleFormat==='print'){printIndividual();return}
  if(roleFormat==='png'){individualMonth=individualStart;downloadIndividual();return}
  exportRole(false)
}

function printIndividual(){
  if(!person(rolePersonId))return;
  let target=$('#printRole');if(!target){target=document.createElement('div');target.id='printRole';document.body.append(target)}
  target.innerHTML=roleMonths().map(m=>individualHtml(roleModel(rolePersonId,m))).join('');
  window.print()
}
function safeFile(p){return normalize(p.name).replace(/[^A-Z0-9]+/g,'_').replace(/^_|_$/g,'')+'_'+p.id}
function rangeFile(ms){return ms[0]+(ms.length===1?'':'_a_'+ms.at(-1))}
function saveBlob(filename,blob){
  const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)
}
function canvasBlob(canvas,type,quality){
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('No se pudo generar el rol.')),type,quality))
}
async function downloadIndividual(){
  if(!person(rolePersonId))return;
  try{const model=roleModel(rolePersonId,individualMonth),canvas=renderRoleCanvas(model),blob=await canvasBlob(canvas,'image/png');saveBlob('Rol_'+model.m+'_'+safeFile(model.p)+'.png',blob);toast('Imagen descargada.')}
  catch(e){toast(e.message,true)}
}
// PDF local: una página A4 horizontal por mes. Sin bibliotecas ni conexión.
async function rolePdf(id,months){
  const enc=new TextEncoder(),chunks=[],offsets=[0];let position=0;
  function push(v){const a=typeof v==='string'?enc.encode(v):v;chunks.push(a);position+=a.byteLength}
  function obj(n,parts){offsets[n]=position;push(n+' 0 obj\n');for(const p of parts)push(p);push('\nendobj\n')}
  push('%PDF-1.4\n');push(new Uint8Array([37,226,227,207,211,10]));
  const refs=months.map((_,i)=>3+i*3);
  obj(1,['<< /Type /Catalog /Pages 2 0 R >>']);
  obj(2,['<< /Type /Pages /Count '+months.length+' /Kids ['+refs.map(n=>n+' 0 R').join(' ')+'] >>']);
  for(let i=0;i<months.length;i++){
    const cv=renderRoleCanvas(roleModel(id,months[i])),w=cv.width,h=cv.height;
    const jpg=new Uint8Array(await (await canvasBlob(cv,'image/jpeg',.90)).arrayBuffer());
    const page=refs[i],img=page+1,cont=page+2,W=841.89,H=595.28,pad=20,scale=Math.min((W-2*pad)/w,(H-2*pad)/h);
    const iw=(w*scale).toFixed(3),ih=(h*scale).toFixed(3),x=((W-Number(iw))/2).toFixed(3),y=((H-Number(ih))/2).toFixed(3);
    obj(page,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /XObject << /Im'+i+' '+img+' 0 R >> >> /Contents '+cont+' 0 R >>']);
    obj(img,['<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpg.byteLength+' >>\nstream\n',jpg,'\nendstream']);
    const content='q\n'+iw+' 0 0 '+ih+' '+x+' '+y+' cm\n/Im'+i+' Do\nQ\n';
    obj(cont,['<< /Length '+enc.encode(content).length+' >>\nstream\n',content,'endstream']);
    cv.width=1;cv.height=1;
  }
  const xref=position;
  push('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
  for(let i=1;i<offsets.length;i++)push(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
  push('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
  return new Blob(chunks,{type:'application/pdf'})
}
// ZIP sin compresión: los PDF ya contienen imágenes comprimidas.
function createZip(files){
  const enc=new TextEncoder(),chunks=[],directory=[];let offset=0,dirSize=0;
  const table=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let i=0;i<8;i++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0});
  const crc32=data=>{let c=0xffffffff;for(const b of data)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0};
  const hdr=(n)=>{const a=new Uint8Array(n),v=new DataView(a.buffer);return {a,u16:(i,x)=>v.setUint16(i,x,true),u32:(i,x)=>v.setUint32(i,x,true)}};
  for(const f of files){
    const name=enc.encode(f.name),size=f.data.byteLength,crc=crc32(f.data),local=hdr(30),central=hdr(46);
    local.u32(0,0x04034b50);local.u16(4,20);local.u16(6,0x800);local.u16(12,33);local.u32(14,crc);local.u32(18,size);local.u32(22,size);local.u16(26,name.length);
    central.u32(0,0x02014b50);central.u16(4,20);central.u16(6,20);central.u16(8,0x800);central.u16(14,33);central.u32(16,crc);central.u32(20,size);central.u32(24,size);central.u16(28,name.length);central.u32(42,offset);
    chunks.push(local.a,name,f.data);directory.push(central.a,name);
    offset+=30+name.length+size;dirSize+=46+name.length;
  }
  const end=hdr(22);end.u32(0,0x06054b50);end.u16(8,files.length);end.u16(10,files.length);end.u32(12,dirSize);end.u32(16,offset);
  return new Blob([...chunks,...directory,end.a],{type:'application/zip'})
}
let exporting=false;
function exportBusy(active){
  exporting=active;document.querySelectorAll('[data-action="generate-role"]').forEach(b=>{b.disabled=active});
}
async function exportRole(team=false){
  if(exporting)return;
  const ms=roleMonths(),people=team?realStaff():[person(rolePersonId)].filter(Boolean);
  if(!people.length)return;
  exportBusy(true);
  try{
    const files=[];
    for(let i=0;i<people.length;i++){
      const p=people[i];toast(team?'Generando '+(i+1)+' de '+people.length+'…':'Generando PDF…');
      const blob=await rolePdf(p.id,ms),name='Rol_'+safeFile(p)+'_'+rangeFile(ms)+'.pdf';
      if(!team){saveBlob(name,blob);toast('PDF descargado.');return}
      files.push({name,data:new Uint8Array(await blob.arrayBuffer())});
    }
    saveBlob('Roles_equipo_'+rangeFile(ms)+'.zip',createZip(files));toast(people.length+' roles descargados.')
  }catch(e){console.error(e);toast('No se pudo generar la descarga: '+e.message,true)}finally{exportBusy(false)}
}

function renderRoleCanvas(model){
  const rows=model.cells.length/7;
  const gap=7,pad=42,width=1540,head=162,weekH=44,cellW=(width-pad*2-gap*6)/7,cellH=Math.max(143,92+23*Math.max(0,...model.cells.filter(Boolean).map(c=>c.extras.length+c.absences.length))),height=head+weekH+rows*(cellH+gap)+116;
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const g=canvas.getContext('2d');
  const paints={'1T':['#e4effd','#1956a4'],'2T':['#e1f4ee','#146d53'],'3T':['#f0e9fb','#6748a5'],D:['#f0f3f6','#53657a'],DL:['#fcecc8','#98580d'],VAC:['#ffe5d7','#9c4d09'],ND:['#f7f8fa','#8a96a4']};
  const txt=(str,x,y,sz,color='#1d3651',weight='500',max=null)=>{
    g.font=(Number(weight)>=600?'bold':'normal')+' '+sz+'px Arial, sans-serif';g.fillStyle=color;
    let val=String(str??'');if(max&&g.measureText(val).width>max){while(val.length&&g.measureText(val+'…').width>max)val=val.slice(0,-1);val+='…'}
    g.fillText(val,x,y)
  };
  const round=(x,y,w,h,r,fill)=>{g.fillStyle=fill;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()};
  g.fillStyle='#ffffff';g.fillRect(0,0,width,height);
  g.fillStyle='#173653';g.fillRect(0,0,width,head-18);
  txt('ROL DE TURNOS',pad,45,20,'#c5d9f0','650');
  txt(model.p.name,pad,92,42,'#fff','700',width-230);
  txt(model.period+'  ·  Clave '+model.p.id,pad,126,24,'#d8e7f8','500');
  round(width-126,30,84,84,13,'#2d77c7');txt('QA',width-106,83,31,'#fff','700');
  ['LUN','MAR','MIÉ','JUE','VIE','SÁB','DOM'].forEach((name,i)=>txt(name,pad+i*(cellW+gap)+12,head+28,19,'#546a81','650'));
  model.cells.forEach((c,i)=>{
    const x=pad+(i%7)*(cellW+gap),y=head+weekH+Math.floor(i/7)*(cellH+gap);
    if(!c){round(x,y,cellW,cellH,10,'#f8fafc');return}
    const [light,ink]=paints[c.code]||paints.ND;round(x,y,cellW,cellH,10,c.closed?'#fee8e7':light);
    if(c.closed){g.strokeStyle='#b42318';g.lineWidth=3;g.beginPath();g.roundRect(x+1.5,y+1.5,cellW-3,cellH-3,9);g.stroke()}
    txt(c.day,x+13,y+32,27,'#20384f','700');
    txt(c.code,x+cellW-54,y+31,21,ink,'700',50);
    const desc=c.missing?'Sin rol':c.code==='D'?'Descanso':c.code==='VAC'?'Vacaciones':c.code==='DL'?'Desc. laborado':(['INC','PER','FAL','CAP','AUS'].includes(c.code)?shifts[c.code].label:c.shift);
    txt(desc,x+13,y+66,desc.length>15?16:19,ink,'650',cellW-24);
    if(c.closed){txt('NO SE TRABAJA',x+13,y+96,16,'#b42318','700',cellW-22);return}
    c.extras.forEach((e,k)=>txt((c.code==='DL'?'':e.kind+' ')+e.text+(e.status==='Programado'?' P':''),x+13,y+91+k*23,15,'#b42318','700',cellW-22));
    c.absences.forEach((a,k)=>txt(absenceText(a),x+13,y+91+(c.extras.length+k)*23,15,'#b42318','600',cellW-22));
  });
  const fy=head+weekH+rows*(cellH+gap)+25;
  txt('D: descanso normal     DL: descanso laborado     VAC: vacaciones     P: TE programado',pad,fy,20,'#52667a','550');
  txt('Rojo: no se trabaja.  3T finaliza al día siguiente.',pad,fy+35,18,'#63778e','500',width-pad*2);
  return canvas
}

// Importación de Excel en el navegador: lectura de ZIP/Open XML sin enviar archivos a un servidor.
function nodes(doc,name){return [...doc.getElementsByTagNameNS('*',name)]}
function xmlDoc(text){const doc=new DOMParser().parseFromString(text,'application/xml');if(nodes(doc,'parsererror').length)throw Error('El XML del archivo está dañado.');return doc}
function zipEntries(buffer){
  const dv=new DataView(buffer),bytes=new Uint8Array(buffer);
  let end=-1;for(let i=buffer.byteLength-22;i>=Math.max(0,buffer.byteLength-65557);i--)if(dv.getUint32(i,true)===0x06054b50){end=i;break}
  if(end<0)throw Error('No se reconoce la estructura .xlsx.');
  const count=dv.getUint16(end+10,true),offset=dv.getUint32(end+16,true),dec=new TextDecoder(),entries=new Map();
  let pos=offset;
  for(let n=0;n<count;n++){
    if(dv.getUint32(pos,true)!==0x02014b50)throw Error('El archivo ZIP está incompleto.');
    const method=dv.getUint16(pos+10,true),size=dv.getUint32(pos+20,true),uncompressed=dv.getUint32(pos+24,true),nl=dv.getUint16(pos+28,true),el=dv.getUint16(pos+30,true),cl=dv.getUint16(pos+32,true),local=dv.getUint32(pos+42,true);
    const name=dec.decode(bytes.slice(pos+46,pos+46+nl));
    if(uncompressed>20_000_000)throw Error('Una parte del Excel es demasiado grande para esta importación.');
    if(dv.getUint32(local,true)!==0x04034b50)throw Error('Una parte del archivo está dañada.');
    const start=local+30+dv.getUint16(local+26,true)+dv.getUint16(local+28,true);
    entries.set(name,{method,start,size});pos+=46+nl+el+cl;
  }
  return async name=>{
    const e=entries.get(name);if(!e)return null;
    let data=bytes.slice(e.start,e.start+e.size);
    if(e.method===8){if(typeof DecompressionStream!=='function')throw Error('Actualiza el navegador para importar archivos .xlsx.');data=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}
    else if(e.method!==0)throw Error('Compresión de Excel no compatible.');
    return dec.decode(data)
  }
}
function colIndex(address){let col=(address.match(/^[A-Z]+/i)||[''])[0].toUpperCase(),n=0;for(let c of col)n=n*26+c.charCodeAt(0)-64;return n}
function colName(n){let s='';while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26)}return s}
function parseCells(doc,ss){
  let map=new Map();
  for(const c of nodes(doc,'c')){
    const addr=c.getAttribute('r');if(!addr)continue;
    const type=c.getAttribute('t'),v=nodes(c,'v')[0]?.textContent??'';
    if(type==='s')map.set(addr,ss[Number(v)]??'');
    else if(type==='inlineStr')map.set(addr,nodes(c,'t').map(x=>x.textContent).join(''));
    else map.set(addr,v)
  }
  return map
}
function toTitle(s){return String(s).trim().split(/\s+/).map(w=>w.charAt(0).toUpperCase()+w.slice(1).toLowerCase()).join(' ')}
async function parseExcel(file){
  if(file.size>20_000_000)throw Error('El archivo supera 20 MB.');
  const get=zipEntries(await file.arrayBuffer());
  const work=await get('xl/workbook.xml');if(!work)throw Error('No se encontró el libro de Excel.');
  const workbook=xmlDoc(work),sheets=nodes(workbook,'sheet');
  const sheet=sheets.find(x=>/ROL\s*8/i.test(normalize(x.getAttribute('name'))));
  if(!sheet)throw Error('No se encontró una hoja con el nombre Rol 8 personas.');
  const id=sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')||sheet.getAttribute('r:id');
  const rel=xmlDoc(await get('xl/_rels/workbook.xml.rels'));
  const target=nodes(rel,'Relationship').find(x=>x.getAttribute('Id')===id)?.getAttribute('Target');
  if(!target)throw Error('No se pudo localizar la hoja del rol.');
  const path=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'');
  const str=await get('xl/sharedStrings.xml'),ss=str?nodes(xmlDoc(str),'si').map(si=>nodes(si,'t').map(t=>t.textContent).join('')):[];
  const content=await get(path);if(!content)throw Error('No se pudo leer la hoja del rol.');
  const map=parseCells(xmlDoc(content),ss);
  let fresh=[];
  for(let row=28;row<=100;row++){
    const key=(map.get('A'+row)||'').trim().toUpperCase(),name=(map.get('F'+row)||'').trim();
    if(/^[A-Z]\d+$/.test(key)&&name&&!fresh.some(p=>p.id===key)){
      const previous=person(key),title=toTitle(name);
      fresh.push({id:key,alias:String(map.get('L'+row)||'').trim().toUpperCase(),name:title,active:previous&&normalize(previous.name)===normalize(title)?previous.active:!/^NUEVO\b/i.test(title),external:false})
    }
  }
  if(fresh.length<3)throw Error('No se pudo reconocer el catálogo de personal a partir de la fila 28.');
  const months=['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];
  let headers=[];
  for(const [address,val] of map){if(/^[A-Z]+1$/.test(address)&&months.includes(normalize(val)))headers.push({col:colIndex(address),m:months.indexOf(normalize(val))+1})}
  headers.sort((a,b)=>a.col-b.col);
  let yearMatch=[...file.name.matchAll(/20\d{2}/g)].at(-1),baseYear=yearMatch?+yearMatch[0]:null;
  if(!baseYear){const answer=await requestNotice({title:'Año del nuevo rol',message:'El nombre del archivo no incluye el año. Indica a qué año corresponde el rol que vas a importar.',action:'Continuar',year:month.slice(0,4)});if(answer===null)throw Error('Importación cancelada.');baseYear=Number(answer)}
  if(!Number.isInteger(baseYear)||baseYear<2000||baseYear>2100)throw Error('El año del rol no es válido.');
  let firstYear=baseYear;
  if(headers[0]?.m===12&&headers.some(h=>h.m===1))firstYear=baseYear-1;
  let yr=firstYear,prev=0;
  for(const h of headers){if(prev&&h.m<prev)yr++;h.year=yr;prev=h.m}
  let columns=[...map].filter(([a,v])=>/^[A-Z]+2$/.test(a)&&String(v).trim()!==''&&Number.isFinite(Number(v))).map(([a,v])=>({col:colIndex(a),value:Number(v)})).sort((a,b)=>a.col-b.col);
  let calendar={},issues=[];
  for(const col of columns){
    let day;
    if(col.value>30000){day=iso(Math.floor(col.value)-25569)}
    else{
      const first=headers[0],firstDate=columns.find(x=>x.col>=first?.col);
      const h=headers.filter(x=>x.col<=col.col).at(-1)||(first?.m===12&&firstDate&&col.value<firstDate.value?first:null);
      if(!h)continue; // Solo recuperar días iniciales de diciembre anteriores al encabezado del mismo mes.
      if(!Number.isInteger(col.value)||col.value<1||col.value>31)continue;
      day=String(h.year)+'-'+String(h.m).padStart(2,'0')+'-'+String(col.value).padStart(2,'0');
    }
    if(!validDate(day))continue;
    if(calendar[day]){issues.push(day+' duplicado');continue}
    const roles=Object.fromEntries(fresh.map(p=>[p.id,'D'])),seen=new Set(), letter=colName(col.col);
    for(const [shift,rows] of [['1T',[4,5,6]],['2T',[8,9,10]],['3T',[12,13,14]]]){
      for(const r of rows){
        const code=String(map.get(letter+r)||'').trim().toUpperCase();if(!code)continue;
        const vacation=code.startsWith('V'),raw=vacation?code.slice(1):code;
        const key=fresh.find(p=>p.id===raw||p.alias===raw)?.id||raw;
        if(!(key in roles)){issues.push(day+' · '+code);continue}
        if(seen.has(key)){issues.push(day+' · '+key+' duplicado');continue}
        seen.add(key);roles[key]=vacation?'VAC':shift;
      }
    }
    // Un día totalmente en blanco no constituye un rol confirmado.
    if(seen.size)calendar[day]=roles;
  }
  if(issues.length)throw Error('El rol tiene claves no reconocidas o duplicadas: '+issues.slice(0,5).join(', ')+(issues.length>5?'…':'')+'. Corrige el Excel antes de importarlo.');
  const dates=Object.keys(calendar).sort();if(dates.length<3)throw Error('El calendario del rol no contiene suficientes fechas válidas.');
  for(const old of state.staff)if(!fresh.some(p=>p.id===old.id))fresh.push({...old,active:false,external:true});
  return {staff:fresh,calendar,source:{name:file.name,sheet:sheet.getAttribute('name'),first:dates[0],last:dates.at(-1),imported:new Date().toLocaleDateString('es-MX')}}
}
function download(filename,data,type){
  const blob=new Blob([data],{type}),url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)
}
function csvCell(x){let s=String(x??'');if(/^[=+@\-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
function csv(rows){return '\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')}
function exportIncidents(){
  const rows=[['Folio','Folio de tramo','Fecha operativa','Fecha de inicio','Turno','Inicio','Fin','En turno','Tipo','Motivo','Persona ausente','Persona asignada','Estado','Horas TE','Observaciones','Origen'],...filteredIncidents().map(i=>[incidentFolio(i),i.parentId!=null?i.id:"",operationDate(i),i.date,standardShift(i),i.start,i.end,onDutyNames(i).join(", "),i.type,i.reason,i.absent?personName(i.absent):'',i.assigned?personName(i.assigned):'',i.status,duration(i),i.notes,i.source])];
  download('Incidencias_'+month+'.csv',csv(rows),'text/csv;charset=utf-8');toast('Exportación de incidencias lista.')
}
function exportBackup(){download('Respaldo_turnos_'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify({version:1,created:new Date().toISOString(),data:state},null,2),'application/json');toast('Respaldo descargado.')}
async function applySplit(i,mode){
  const sp=suggestSplit(i),choice=splitChoice(sp,mode);
  if(!choice){toast('Revisa la disponibilidad de los tramos.',true);return}
  const line=(part,id)=>displayHours(part)+' · '+(id?personName(id):'Pendiente de cobertura');
  if(!await requestNotice({title:'Dividir incidencia #'+i.id,message:line(sp.first,choice.one)+' / '+line(sp.second,choice.two),action:'Guardar tramos'}))return;
  const {a,b,message}=storeParts(i,sp,choice);
  selectedId=choice.one&&!choice.two?b.id:a.id;
  persist();render();toast(message)
}
// Interacciones y persistencia de la aplicación.
document.addEventListener('click',async event=>{
  const filterTrigger=event.target.closest('[data-filter-column]');if(filterTrigger){openIncidentFilter(filterTrigger);return}
  if(filterMenu&&!filterMenu.el.contains(event.target))closeIncidentFilter(false);
  const nav=event.target.closest('[data-nav]');if(nav){navigate(nav.dataset.nav);return}
  const target=event.target.closest('[data-action]');if(!target)return;
  const action=target.dataset.action,id=target.dataset.id;
  if(action==='incident-today'||action==='incident-all'||action==='incident-reset'){
    resetIncidentFilters();incidentFrom=incidentTo='';month=currentOperationalDay().slice(0,7);
    if(action==='incident-all'){const dates=state.incidents.map(operationDate).sort();incidentFrom=dates[0]||'';incidentTo=dates.at(-1)||'';}
    if(action==='incident-today')incidentFrom=incidentTo=currentOperationalDay();render();return;
  }
  if(action==='role-individual'){openIndividual();return}
  if(action==='generate-role'){generateRole();return}
  if(action==='mode-range'){rangeStart=month+'-01';rangeEnd=plusDate(addMonths(month,1)+'-01',-1);scheduleMode='range';render();return}
  if(action==='mode-day'||action==='mode-month'){scheduleMode=action==='mode-day'?'day':'month';if(scheduleMode==='day'&&!daySelected.startsWith(month))daySelected=dateWithRole(month);render();return}
  if(action==='calendar-day'){scheduleMode='day';selectDay(target.dataset.date);return}
  if(action==='prev-day'||action==='next-day'){selectDay(plusDate(daySelected,action==='prev-day'?-1:1));return}
  if(action==='today'){scheduleMode='day';selectDay(currentOperationalDay());return}
  if(action==='first-day'){selectDay(target.dataset.date);return}
  if(action==='download-individual'){downloadIndividual();return}
  if(action==='download-pdf'||action==='download-team'){exportRole(action==='download-team');return}
  if(action==='print-individual'){printIndividual();return}
  if(action==='go-schedule'){navigate('schedule');return}
  if(action==='go-incidents'){resetIncidentFilters();navigate('incidents');return}
  if(action==='clear-incident-filters'){resetIncidentFilters();render();return}
  if(action==='go-settings'){openSettings();return}
  if(action==='prev-month'||action==='next-month'){moveMonth(action==='prev-month'?-1:1);return}
  if(action==='new-incident'){newIncident(null,{date:target.dataset.date,shift:target.dataset.shift});return}
  if(action==='select-quick-candidate'){selectQuickCandidate(target.dataset.person);return}
  if(action==='select-part'){selectPart(target.dataset.mode);return}
  if(action==='clear-quick-choice'){clearQuickChoice();return}
  
  
  if(action==='open-incident'){openDrawer(id);return}
  if(action==='close-drawer'){closeDrawer();return}
  if(action==='close-modal'){closeModal();return}
  if(action==='edit-incident'){const i=incident(id);if(i.status==='Dividido'){toast('Edita los tramos por separado.',true);return}newIncident(i);return}
  if(action==='edit-shift'){editShift(id,target.dataset.date);return}
  if(action==='edit-person'){editPerson(id);return}
  if(action==='reset-shift'){
    const date=target.dataset.date;
    if(hasManualAbsence(date,id)){toast('Cancela o elimina primero la incidencia asociada.',true);return}
    if(state.overrides?.[date]){delete state.overrides[date][id];if(!Object.keys(state.overrides[date]).length)delete state.overrides[date]}
    persist();closeModal();render();toast('Horario original restaurado.');return
  }
  if(action==='unassign-planned'){await unassignPlanned(id);return}
  if(action==='assign-candidate'){
    const i=incident(id),p=person(target.dataset.person);if(!i||!p)return;
    if(['Cancelado','Dividido','Realizado','No se trabaja'].includes(i.status)||closedOverlap(i)){toast('Este registro ya no admite cobertura.',true);return}
    const assessment=evaluate(p,i);if(!assessment.ok){toast(assessment.reason,true);renderDrawer();return}
    if(i.assigned&&i.assigned!==p.id&&!await requestNotice({title:'Cambiar analista asignado',message:'La asignación de '+personName(i.assigned)+' será sustituida por '+p.name+'.',action:'Cambiar asignación'}))return;
    i.assigned=p.id;i.status='Programado';i.updated=new Date().toISOString();persist();render();toast(p.name+' quedó programado.');return
  }
  if(action==='delete-incident'){
    const i=incident(id);if(!i||!await requestNotice({title:'Eliminar incidencia #'+i.id,message:'Se eliminará definitivamente el registro y se liberará el tiempo extra reservado. Esta acción no se puede deshacer.',action:'Eliminar incidencia',danger:true}))return;
    state.incidents=state.incidents.filter(x=>x.id!==i.id);persist();closeDrawer();render();toast('Registro eliminado.');return
  }
  if(action==='assign-part'){const i=incident(id);if(i)await applySplit(i,target.dataset.mode);return}
  if(action==='export-incidents'){exportIncidents();return}
  if(action==='export-backup'){exportBackup();return}
  if(action==='import-excel'){$('#excelFile').click();return}
  if(action==='import-backup'){$('#backupFile').click();return}
});
$('#overlay').addEventListener('click',closeDrawer);
$('#modalOverlay').addEventListener('click',closeModal);
document.addEventListener('keydown',e=>{
  if($('#smoNotice').open)return;
  if(e.key==='Escape'){if(filterMenu){e.preventDefault();closeIncidentFilter();return}if(!$('#modal').hidden)closeModal();else if(!$('#drawer').hidden)closeDrawer();}
  if(e.key==='Enter'&&e.target.matches('tr.clickable')){openDrawer(e.target.dataset.id)}
});
document.addEventListener('change',event=>{
  const t=event.target;
  if(t.id==='schedulePerson'){schedulePerson=t.value;if(schedulePerson&&scheduleMode==='day')scheduleMode='month';render()}
  else if(t.id==='rangeStart'||t.id==='rangeEnd'){if(!validDate(t.value))return;const a=t.id==='rangeStart'?t.value:rangeStart,b=t.id==='rangeEnd'?t.value:rangeEnd;if(a>b||Date.parse(b)-Date.parse(a)>366*86400000){toast('Selecciona un rango válido de hasta 367 días.',true);render();return}rangeStart=a;rangeEnd=b;render()}
  else if(t.id==='rolePerson'){rolePersonId=t.value;refreshIndividual()}
  else if(t.id==='roleCount'){individualCount=Number(t.value);individualMonth=individualStart;refreshIndividual()}
  else if(t.id==='roleFormat'){roleFormat=t.value;refreshIndividual()}
  else if(t.id==='sharePreviewMonth'){individualMonth=t.value;refreshIndividual()}
  else if(t.id==='roleStart'){if(/^\d{4}-\d{2}$/.test(t.value)){individualStart=t.value;individualMonth=t.value;refreshIndividual()}}
  
  else if(t.id==='dayInput'){if(t.value)selectDay(t.value)}
  else if(t.id==='incidentPerson'||t.id==='incidentReason'){
    setQuickFilter(t.id==='incidentPerson'?'absent':'reason',t.value);render()
  }else if(t.id==='incidentFrom'||t.id==='incidentTo'){
    if(t.id==='incidentFrom')incidentFrom=t.value;else incidentTo=t.value;
    if(incidentFrom&&incidentTo&&incidentFrom>incidentTo){if(t.id==='incidentFrom')incidentTo=incidentFrom;else incidentFrom=incidentTo}
    render()
  }
  else if(t.id==='monthInput'){if(t.value){if(view==='incidents'){resetIncidentFilters();incidentFrom=incidentTo='';}month=t.value;if(view==='schedule')daySelected=dateWithRole(month);render()}}
  else if(t.id==='onlyActive'){onlyActive=t.checked;render()}
  else if(t.id==='incDate'||t.id==='incShift'){changeQuickRole(true)}
  else if(t.id==='incBlock'){incidentChoice=null;$('#incStatus').value='Pendiente';changeQuickBlock()}
  else if(t.id==='incAbsent'){incidentChoice=null;$('#incStatus').value='Pendiente';if(['Falta de analista','Apoyo operativo'].includes($('#incReason').value))$('#incReason').value=t.value?'Falta de analista':'Apoyo operativo';updateIncidentSuggestions()}
  else if(t.id==='incStatus'){if(['Cancelado','Dividido','Realizado','No se trabaja'].includes(t.value)&&incidentChoice?.kind!=='existing')incidentChoice=null;updateIncidentSuggestions()}
  else if(t.id==='incReason'){$('#incOtherWrap').hidden=t.value!=='Otra';updateIncidentSuggestions()}
  else if(['incStart','incEnd'].includes(t.id)){incidentChoice=null;$('#incStatus').value='Pendiente';updateIncidentSuggestions()}

});
window.addEventListener('resize',()=>positionIncidentFilter());
document.addEventListener('scroll',e=>{if(filterMenu&&!filterMenu.el.contains(e.target))positionIncidentFilter()},true);
document.addEventListener('submit',async event=>{
  const form=event.target;
  if(!['settingsForm','incidentForm','shiftForm','personForm'].includes(form.id))return;
  event.preventDefault();
  if(form.id==='settingsForm'){
    state.settings={rest:Math.max(12,Number($('#rest').value)),weeklyLimit:Number($('#weeklyLimit').value),preferExtension:$('#preferExtension').checked};
    persist();render();openSettings('rules');toast('Reglas actualizadas; consulta el estado de guardado.');return
  }
  if(form.id==='personForm'){
    const p=person(form.dataset.id);if(!p)return;
    const name=$('#personName').value.trim();if(!name){toast('Captura el nombre.',true);return}
    if(isFelix(p))p.weekendSupport=$('#personActive').checked;
    const filled=changeStaffName(p,name);
    p.active=!p.external&&(filled||$('#personActive').checked)&&!vacancyName(name);
    persist();render();openSettings('people');toast('Colaborador actualizado.');return
  }
  if(form.id==='shiftForm'){
    const date=form.dataset.date,id=form.dataset.id,code=$('#shiftCode').value;
    if(roleAbsenceTypes[code]){
      if(vacancyName(personName(id))){toast('Asigna un turno o descanso a la vacante.',true);return}
      const base=effective(date,id),spec=shiftSpec(base,date);
      if(!TURN_CODES.includes(base)||isClosedShift(date,base)){toast('Selecciona primero un turno operativo para generar la cobertura.',true);return}
      const existing=dayAbsences(date,id).find(i=>{const r=interval(i),t=shiftRange(base,date);return r.start===t.start&&r.end===t.end});
      if(existing){if(absenceCode(existing)===code){closeModal();return}newIncident(existing);return}
      const reason=roleAbsenceTypes[code];
      state.incidents.push({id:state.nextId++,date,start:spec.start,end:spec.end,type:reason,reason,absent:id,assigned:'',status:'Pendiente',notes:'',source:'Rol',updated:new Date().toISOString()});
      persist();closeModal();render();toast('Incidencia creada · pendiente de cobertura.');return;
    }
    if(hasManualAbsence(date,id)){toast('Edita o cancela primero la incidencia asociada para cambiar el turno.',true);return}
    state.overrides??={};state.overrides[date]??={};
    state.overrides[date][id]=code;persist();closeModal();render();toast('Horario ajustado.');return
  }
  if(form.id==='incidentForm'){await submitQuickIncident();return}
});
$('#excelFile').addEventListener('change',async event=>{
  const file=event.target.files?.[0];if(!file)return;
  try{
    toast('Leyendo el rol de Excel…');
    const imported=await parseExcel(file);
    const overrideCount=Object.values(state.overrides||{}).reduce((s,x)=>s+Object.keys(x).length,0);
    if(!await requestNotice({title:'Importar rol de Excel',message:'Se cargará '+imported.source.sheet+' del '+dateLabel(imported.source.first,true)+' al '+dateLabel(imported.source.last,true)+'. Se conservarán las incidencias'+(overrideCount?' y se restablecerán '+overrideCount+' ajustes manuales del rol':'')+'.',action:'Importar rol'}))return;
    for(const [d,original] of Object.entries(INITIAL.calendar)){if(d<SHIFT_HOURS_FROM&&!imported.calendar[d])imported.calendar[d]=historicalForStaff(original,imported.staff)}
    imported.source.first=Object.keys(imported.calendar).sort()[0];imported.source.historic=INITIAL.source.historic;
    state.staff=imported.staff;state.calendar=imported.calendar;state.source=imported.source;state.overrides={};state.schemaVersion=4;applyClosures(state);persist();daySelected=currentOperationalDay();month=daySelected.slice(0,7);scheduleMode='day';closeModal();navigate('schedule');toast('Rol actualizado. Las sugerencias ya usan el nuevo archivo.')
  }catch(err){console.error(err);toast(err.message||'No fue posible leer el archivo.',true)}
  finally{event.target.value=''}
});
$('#backupFile').addEventListener('change',async event=>{
  const file=event.target.files?.[0];if(!file)return;
  try{
    if(file.size>20_000_000)throw Error('El respaldo es demasiado grande.');
    const parsed=JSON.parse(await file.text()),data=parsed.data||parsed;
    if(!validState(data)||!Number.isFinite(+data.settings.rest))throw Error('Este JSON no es un respaldo válido del sistema.');
    if(!await requestNotice({title:'Restaurar respaldo',message:'El respaldo sustituirá los datos actuales del sistema de horarios, incluidos los cambios guardados. Esta acción no se puede deshacer.',action:'Restaurar respaldo',danger:true}))return;
    state=migrateData(data);state.cleanStart2027=true;daySelected=currentOperationalDay();month=daySelected.slice(0,7);scheduleMode='day';persist();closeModal();navigate('schedule');toast('Respaldo cargado; consulta el estado de guardado.')
  }catch(err){toast(err.message||'No se pudo restaurar el respaldo.',true)}
  finally{event.target.value=''}
});
// Los datos del rol ya están guardados. Esta actualización no reinicia el calendario.
function startRoster(){
  const before=JSON.stringify(state);
  restoreReleasedShifts();syncVacancy();
  if(before!==JSON.stringify(state))persist();
  render()
}
startRoster();
