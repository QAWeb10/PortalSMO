/* Herramientas administrativas. La autorización efectiva se verifica en Supabase. */
(()=>{
'use strict';
const auth=window.PortalAuth;
if(!auth)return;
const systems={alertas:'Alertas de calidad',recibo:'Auditorías de recibo',incidencias:'Incidencias en recibo',embarques:'Auditorías de embarques'};
const page=decodeURIComponent(location.pathname.split('/').pop()||'index.html').toLowerCase();
const related={'alertas de calidad.html':'alertas','auditoria recibo.html':'recibo','incidencia en recibo.html':'incidencias','auditorias embarques.html':'embarques','dashboard.html':'alertas','dashboard-auditorias.html':'recibo','dashboard-incidencias.html':'incidencias'};
function el(tag,text,parent,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;if(parent)parent.append(e);return e;}
function button(label,parent,fn){const b=el('button',label,parent);b.type='button';b.onclick=fn;return b;}
const css=el('style',null,document.head);
css.textContent='[data-smo-panel][hidden]{display:none!important}.smo12{box-sizing:border-box;width:min(820px,94vw);max-height:88vh;overflow:auto;border:1px solid #b9c4d2;border-radius:14px;background:white;color:#152b44;padding:22px;font:14px/1.45 Arial,sans-serif;text-align:left}.smo12::backdrop{background:#08182c88}.smo12 h2{font-size:22px;margin:0 0 12px}.smo12 h3{font-size:16px;margin:20px 0 8px}.smo12 input,.smo12 select,.smo12 textarea{display:block;box-sizing:border-box;width:100%;border:1px solid #b9c4d2;border-radius:6px;padding:9px;font:inherit;background:white;color:#152b44;margin:4px 0 10px}.smo12 textarea{min-height:65px}.smo12 button,.smo12 a.smo12-link{display:inline-block;padding:8px 12px;background:#183956;color:white;border:0;border-radius:7px;margin:4px 6px 4px 0;cursor:pointer;text-decoration:none;font:inherit}.smo12 button:disabled{opacity:.55;cursor:wait}.smo12 .smo12-danger{background:#9b241f}.smo12 article{border:1px solid #d7e1ea;border-radius:8px;padding:10px;margin:8px 0}.smo12 pre{white-space:pre-wrap;overflow-wrap:anywhere}.smo12 .smo12-status{white-space:pre-wrap;color:#38556c}.smo12 label{display:block;font-weight:600}.smo13-inline{display:inline-flex!important;align-items:center;width:auto!important;min-height:30px;padding:5px 10px!important;border:1px solid #c5d2df!important;border-radius:7px;background:#f5f8fc!important;color:#284b6b!important;font:600 12px/1.4 Arial,sans-serif!important;cursor:pointer;box-shadow:none!important;text-transform:none!important}.smo13-inline:hover{background:#e4edf6!important}.smo13-inline[hidden]{display:none!important}';
let current;
function dialog(title){
 if(current?.open)current.close();
 const d=el('dialog',null,document.body,'smo12');current=d;
 button('Cerrar',d,()=>d.close());el('h2',title,d);
 d.addEventListener('close',()=>{d.remove();if(current===d)current=null;});
 d.showModal();return d;
}
async function rpc(c,n,args){const {data,error}=await c.rpc(n,args);if(error)throw Error(error.message||'No se confirmó la operación');return data;}
async function op(n,args){return rpc(auth.primaryClient(),n,args);}
function busy(b,fn,status){return async()=>{if(b.disabled)return;b.disabled=true;try{await fn();}catch(e){status.textContent=e.message||String(e);}finally{b.disabled=false;}}}
function edit(system,row,container,refresh){
 container.replaceChildren();const msg=el('p','Consultando registro…',container,'smo12-status');
 const params={p_sistema:system,p_rid:row.rid,p_version:row.ver,p_accion:'consultar',p_cambios:{},p_motivo:'',p_confirmacion:''};
 (async()=>{
  const result=await op('smo_registro_v12',params);
  msg.textContent='Registro '+row.folio;
  const form=el('div',null,container);const fields=[];
  for(const [key,type] of Object.entries(result.campos||{})){
   const value=result.registro[key];
   const json=typeof value==='object'&&value!==null||/^(json|jsonb)|\[\]$/.test(type);
   const label=el('label',key.replace(/_/g,' '),form);
   const inp=el(json||typeof value==='string'&&value.length>80?'textarea':'input',null,label);
   if(inp.tagName==='INPUT')inp.type='text';
   inp.value=json?JSON.stringify(value,null,2):value??'';fields.push({key,type,json,inp,old:inp.value,value});
  }
  if(system==='embarques'){
   const a=el('a','Abrir editor especializado de embarques',form,'smo12-link');a.href='Auditorias embarques.html';
   if(page==='auditorias embarques.html'&&typeof window.qaAdminPanel==='function'){a.remove();button('Abrir editor especializado',form,()=>{current.close();window.qaAdminPanel();});}
  }
  const detail=el('details',null,container);el('summary','Ver datos completos (solo consulta)',detail);el('pre',JSON.stringify(result.registro,null,2),detail);
  const reason=el('textarea',null,el('label','Motivo obligatorio',container));reason.maxLength=500;
  const saved=el('p','',container,'smo12-status');
  if(fields.length){
   const b=button('Guardar correcciones',container);
   b.onclick=busy(b,async()=>{
    if(!reason.value.trim())throw Error('Indica el motivo.');
    const cambios={};
    for(const f of fields){
     if(f.inp.value===f.old)continue;
     if(f.json)cambios[f.key]=JSON.parse(f.inp.value);
     else if(f.inp.value===''&&f.value===null)cambios[f.key]=null;
     else cambios[f.key]=f.inp.value;
    }
    if(!Object.keys(cambios).length)throw Error('No hay cambios.');
    if(!confirm('¿Guardar las correcciones? Se registrará la versión anterior.'))return;
    await op('smo_registro_v12',{...params,p_accion:'editar',p_cambios:cambios,p_motivo:reason.value.trim()});
    await refresh('Cambios confirmados por Supabase.');
   },saved);
  }
  const remove=button('Eliminar registro',container);remove.classList.add('smo12-danger');
  remove.onclick=busy(remove,async()=>{
   if(!reason.value.trim())throw Error('Indica el motivo.');
   if(prompt('Se eliminará el registro '+row.folio+'. Las fotos no se borrarán. Escribe ELIMINAR para confirmar.')!=='ELIMINAR')return;
   await op('smo_registro_v12',{...params,p_accion:'eliminar',p_motivo:reason.value.trim(),p_confirmacion:'ELIMINAR'});
   await refresh('Eliminación confirmada por Supabase.');
  },saved);
 })().catch(e=>msg.textContent=e.message);
}
function openRecords(initial){
 const d=dialog('Administración de registros');
 const sel=el('select',null,d);for(const [k,label] of Object.entries(systems)){const o=el('option',label,sel);o.value=k;}sel.value=systems[initial]?initial:'alertas';
 const input=el('input',null,d);input.placeholder='Folio, unidad, nombre o referencia';input.maxLength=150;
 const status=el('p','',d,'smo12-status');const top=el('div',null,d);const list=el('div',null,d);const form=el('div',null,d);
 let offset=0,seq=0;
 async function query(message=''){
  const run=++seq;status.textContent='Consultando…';form.replaceChildren();list.replaceChildren();
  const system=sel.value,rows=await op('smo_buscar_v12',{p_sistema:system,p_buscar:input.value.trim(),p_desde:offset});
  if(run!==seq||!d.open)return;
  status.textContent=(message?message+' ':'')+(rows.length?'Resultados '+(offset+1)+'–'+(offset+Math.min(20,rows.length)):'Sin registros');
  for(const r of rows.slice(0,20)){
   const card=el('article',null,list);
   el('strong',r.folio||'Registro',card);el('div',[r.fecha,r.nombre,r.referencia,r.estado].filter(Boolean).join(' · '),card);
   button('Consultar / administrar',card,()=>edit(system,r,form,query));
  }
  prev.disabled=offset===0;next.disabled=rows.length<=20;
 }
 function run(){query().catch(e=>status.textContent=e.message);}
 const search=button('Buscar',top,()=>{offset=0;run();});
 const prev=button('Anterior',top,()=>{offset=Math.max(0,offset-20);run();});
 const next=button('Siguiente',top,()=>{offset+=20;run();});prev.disabled=next.disabled=true;
 sel.onchange=()=>{offset=0;run();};input.onkeydown=e=>{if(e.key==='Enter')search.click();};run();
}
async function verify(){
 const d=dialog('Comprobación de acceso del administrador');el('p','Pruebas de sesión y lectura. No crean, modifican ni eliminan información.',d);
 const results=el('div',null,d);
 async function test(label,fn){
  const a=el('article',null,results);el('strong',label,a);const s=el('div','Consultando…',a);
  try{const v=await fn();s.textContent=typeof v==='string'?v:'Autorizado';}catch(e){s.textContent='Revisar: '+(e.message||String(e));}
 }
 async function schema(client){
  const r=await rpc(client,'smo_estado_admin_v12',{});
  return r.pendientes?.length?'Instalado con avisos: '+r.pendientes.join(' · '):'Sesión, tablas, permisos y funciones previstos detectados.';
 }
 async function read(client,table){const {error}=await client.from(table).select('*').limit(1);if(error)throw Error(error.message);return 'Consulta aceptada.';}
 if(!auth.analyticsReady()){
  const a=el('article',null,results);el('strong','Conectar Dashboards',a);
  el('p','Si las dos contraseñas son distintas, introduce únicamente la de Dashboards. No se guarda en el portal.',a);
  const pass=el('input',null,a);pass.type='password';pass.autocomplete='current-password';const status=el('p','',a);
  const b=button('Conectar',a);b.onclick=busy(b,async()=>{const value=pass.value;pass.value='';if(!value)throw Error('Introduce la contraseña de Dashboards.');await auth.reconnectAnalytics(value);d.close();location.reload();},status);
 }
 await test('Operación · permisos y configuración',()=>schema(auth.primaryClient()));
 await test('Dashboards · permisos y configuración',()=>schema(auth.analyticsClient()));
 for(const [label,t] of [['Alertas y dashboard de alertas','Reportes'],['Auditorías recibo y dashboard','Auditoria_Recibo'],['Borradores recibo','Auditoria_Recibo_Borrador'],['Incidencias y dashboard','incidencias_recibo'],['Auditorías de embarques','auditorias_embarques'],['Programación embarques','programacion_embarques_archivos']])await test(label,()=>read(auth.primaryClient(),t));
 for(const [label,t] of [['Dashboard Quejas','quejas_excel_actual'],['Dashboard Quejas Recibo','quejas_recibo_excel_actual'],['DDS métricas','dds_qa_smo_metrics'],['DDS configuración','dds_qa_smo_config'],['Cierre de turno','smo_cierre_turno'],['Horarios y tiempo extra','smo_turnos_admin']])await test(label,()=>read(auth.analyticsClient(),t));
 await test('Respaldo y almacenamiento',async()=>{const r=await auth.storageAdmin({accion:'validar_administrador'});return 'Identidad autorizada · '+(r.version||'versión anterior');});
 await test('Administración de usuarios',async()=>{const r=await auth.manageUsers({accion:'listar'});return 'Consulta aceptada · '+r.usuarios.length+' visualizadores.';});
 await test('Concentrados',()=> 'Consultas de los cuatro sistemas revisadas arriba; la exportación se inicia desde el menú.');
 await test('Master Plan externo',()=> 'El enlace está autorizado, pero usa su propio acceso al administrador. No pertenece al kit de estos dos proyectos.');
}
window.smoAdminOpen=(action)=>{if(!auth.isAdmin())return;return action==='verificar'?verify():openRecords(action);};
for(const b of document.querySelectorAll('[data-smo-panel]')){b.hidden=!auth.isAdmin();b.onclick=()=>window.smoAdminOpen(b.dataset.smoPanel);}
if(auth.isAdmin()&&related[page]){const host=document.querySelector('.welcome-bar')||document.querySelector('main.wrap .card-head')||document.querySelector('.appbar');if(host){const b=button('Administrar registros',host,()=>openRecords(related[page]));b.className='smo13-inline';b.style.marginInlineStart='8px';}}
})();
