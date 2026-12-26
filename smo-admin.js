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
function busy(b,fn,status){return async()=>{if(b.disabled)return;b.disabled=true;try{await fn();}catch(e){status.textContent=explain(e);}finally{b.disabled=false;}}}
css.textContent+=`
dialog.smo12 {margin:auto!important; overscroll-behavior:contain;max-width:95vw;max-height:88dvh;overflow:auto!important;color:#12324b!important;background:#fff!important;overflow-wrap:anywhere}
.smo12 [hidden]{display:none!important}.smo12 .record-top{display:flex;flex-wrap:wrap;align-items:center;gap:7px;justify-content:space-between;padding-bottom:8px;border-bottom:1px solid #d8e2ed}
.smo12 .record-top h2{margin:0;color:#163a5b;font-size:18px}.smo12 button.back{color:#143858!important;background:#eff5fa!important}
.smo12 .record-head{font-size:14px;color:#455f76;margin:10px 0 6px}.smo12 .record-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,215px),1fr));gap:0 14px;margin-top:10px}
.smo12 .record-fields label{min-width:0;text-transform:none;color:#254561!important;font-size:13px}.smo12 .record-fields label:first-letter{text-transform:uppercase}
.smo12 .wide{grid-column:1/-1}.smo12 details{padding:9px 0;border-top:1px solid #dce5ee}.smo12 summary{cursor:pointer;color:#1b4c75;font-weight:600}
.smo12 .photos{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.smo12 .photos img{display:block;width:98px;height:82px;object-fit:contain;border:1px solid #cedce7;border-radius:6px}
.smo12 .smo12-status[role=alert]{color:#9b241f}.smo12 input,.smo12 textarea,.smo12 select{font-weight:400!important;font-size:14px!important}
.smo12 pre{max-height:35vh;overflow:auto;color:#12324b}.smo12 article{background:#fff;color:#183956}.smo12 .tip{padding:8px 0;color:#466178}
@media(max-width:560px){dialog.smo12{padding:14px}.smo12 button{min-height:42px}.smo12 .record-fields{display:block}.smo12 input,.smo12 select,.smo12 textarea{font-size:16px!important}}
`;
const labels={
 smo_contexto:'control de cierres',smo_emb_guardar:'guardado de embarques',smo_emb_intervenir:'administración de embarques',
 smo_emb_transicion:'cambio de recorrido',smo_emb_editar_recorrido:'corrección de recorridos',smo_emb_iniciar:'inicio de recorrido',
 smo_emb_cerrar:'cierre de embarques',smo_buscar:'búsqueda de registros',smo_registro:'gestión de registros',
 smo_estado_admin:'comprobación de accesos'
};
function explain(err){
 const text=String(err?.message||err||'No se pudo completar la operación.');
 if(/smo_contexto_v\d+/i.test(text))return 'Falta aplicar el ajuste de cierres en Operación.';
 return text.replace(/versión desactualizada/ig,'El registro cambió. Vuelve a consultar.')
  .replace(/\b(?:public\.)?((?:smo|qa_emb)_\w+)_v\d+\b/gi,(_,id)=>labels[id.toLowerCase()]||id)
  .replace(/\s+\b(?:versión\s*|v)\d+(?:\.\d+)*\b/gi,'').trim();
}
// Present origin labels separately from the values saved with each record.
function displayField(value,json){
 const original=json?JSON.stringify(value,null,2):String(value??'');
 const names=new Map(), originals=new Map();
 const visible=original?.replace(/("(?:origen_registro|origenCatalogoVersion)"\s*:\s*")((?:AUDITORIA|PLANTAS)_RECIBO)_V\d+(?=")/gi,
  (match,prefix,source)=>{
   const code=match.slice(prefix.length);
   if(!names.has(code)){
    const base=source.toUpperCase()==='AUDITORIA_RECIBO'?'Auditoría de recibo':'Catálogo de plantas';
    let label=base,n=1;
    while(originals.has(label)||original.includes('"'+label+'"'))label=base+' ('+(++n)+')';
    names.set(code,label);originals.set(label,code);
   }
   return prefix+names.get(code);
  });
 return {visible,read(raw){
  const text=originals.size?raw.replace(/("(?:origen_registro|origenCatalogoVersion)"\s*:\s*")([^"]+)(?=")/gi,
   (match,prefix,label)=>originals.has(label)?prefix+originals.get(label):match):raw;
  return json?JSON.parse(text):text===''&&value===null?null:text;
 }};
}
function evidence(row,host){
 const sources=new Set();
 function collect(x,photo=false){
  if(!x)return;
  if(Array.isArray(x)){x.forEach(item=>collect(item,photo));return;}
  if(typeof x==='object'){for(const [key,v] of Object.entries(x))collect(v,photo||/foto|imagen|evidencia/i.test(key));return;}
  if(typeof x!=='string')return;
  if(/^[\[{]/.test(x.trim())){try{collect(JSON.parse(x),photo);}catch{}return;}
  if(!photo)return;
  if(/^data:image\/(?:jpeg|jpg|png|webp);base64,/i.test(x))sources.add(x);
  else try{const url=new URL(x);if(url.protocol==='https:' && (/\.supabase\.co$/.test(url.hostname)||/\.(jpg|jpeg|png|webp)$/i.test(url.pathname)))sources.add(url.href);}catch{}
 }
 collect(row);
 if(!sources.size)return;
 const d=el('details',null,host);el('summary','Evidencias ('+sources.size+')',d);d.open=true;
 const photos=el('div',null,d,'photos');
 for(const src of sources){
  const a=el('a',null,photos);a.target='_blank';a.rel='noopener noreferrer';a.href=src;
  const img=el('img',null,a);img.loading='lazy';img.alt='Evidencia '+photos.childElementCount;img.referrerPolicy='no-referrer';
  img.onerror=()=>a.textContent='Imagen no disponible';img.src=src;
  if(src.startsWith('data:'))a.download='Evidencia-'+photos.childElementCount;
 }
}
let loadingPDF;
async function downloadPDF(system,row,title){
 if(!auth.isAdmin())throw Error('Vuelve a iniciar sesión.');
 if(!window.jspdf?.jsPDF){
  if(!loadingPDF)loadingPDF=new Promise((resolve,reject)=>{
   const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
   s.onload=resolve;s.onerror=()=>{loadingPDF=null;reject(Error('No se pudo cargar el generador de PDF.'));};document.head.append(s);
  });
  await loadingPDF;
 }
 const module=await import('./reportes-admin.js');
 const blob=await module.informe(system,structuredClone(row));
 if(!blob?.size||await blob.slice(0,5).text()!=='%PDF-')throw Error('PDF no disponible para este registro.');
 if(!auth.isAdmin())throw Error('Vuelve a iniciar sesión.');
 const url=URL.createObjectURL(blob), a=el('a',null,document.body);a.download=String(title).replace(/[^\w.-]/g,'_')+'.pdf';a.href=url;a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function edit(system,row,listing,refresh){
 if(!auth.isAdmin()||!listing.open)return;
 const d=el('dialog',null,document.body,'smo12');
 const title=row.folio||row.referencia||'Registro';
 const header=el('div',null,d,'record-top'), back=button('← Resultados',header,()=>d.close());back.className='back';
 el('h2',title,header);d.setAttribute('aria-label',systems[system]+' · '+title);
 el('div',[systems[system],row.nombre,row.estado].filter(Boolean).join(' · '),d,'record-head');
 const msg=el('p','Consultando registro…',d,'smo12-status');msg.setAttribute('role','status');
 let writing=false;
 d.oncancel=e=>{if(writing)e.preventDefault();};d.onclose=()=>d.remove();d.showModal();
 const params={p_sistema:system,p_rid:row.rid,p_version:row.ver,p_accion:'consultar',p_cambios:{},p_motivo:'',p_confirmacion:''};
 async function show(){
  const result=await op('smo_registro_v12',params);
  if(!d.open||!auth.isAdmin())return;
  const r=result?.registro;if(!r)throw Error('No se encontró el registro. Vuelve a consultar.');
  msg.textContent='';
  const tools=el('div',null,d);
  if(system==='embarques'){
   el('div',[r.datos?.unidad&&'UE '+r.datos.unidad,r.datos?.cliente,r.datos?.eco&&'Caja '+r.datos.eco,(r.datos?.estado_unidad==="RECHAZADA"?"UNIDAD RECHAZADA":r.resultado||(r.datos?.cierre_embarque==="MANUAL"&&!/^LIBERADO/.test(r.datos.resumen_cierre||"")?r.datos.resumen_cierre:null)||r.datos?.dictamen_cierre==="SIN DICTAMEN DE LIBERACIÓN"&&"SIN DICTAMEN DE LIBERACIÓN"||"")].filter(Boolean).join(' · '),tools,'tip');
   button('Administrar embarque',tools,()=>{
    if(!auth.isAdmin())return;
    if(page==='auditorias embarques.html'&&typeof window.qaAdminPanel==='function'){d.close();listing.close();window.qaAdminPanel(r.id);}
    else location.assign('Auditorias%20embarques.html#administrar='+encodeURIComponent(r.id));
   });
  }
  if(system!=='embarques'||r.folio_auditoria){
   const b=button('Descargar PDF',tools);b.onclick=busy(b,async()=>{msg.textContent='Preparando PDF…';try{await downloadPDF(system,r,title);msg.textContent='PDF generado.';}catch(e){throw e;}},msg);
  }else el('small','El PDF estará disponible al asignar folio.',tools);
  evidence(r,d);
  const form=el('div',null,d,'record-fields'),fields=[];
  for(const [key,type] of Object.entries(result.campos||{})){
   const value=r[key], json=(typeof value==='object'&&value!==null)||/^(json|jsonb)|\[\]$/.test(type);
   const big=json||String(value||'').length>75||/observaciones|hallazgo/.test(key);
   const label=el('label',key.replace(/_/g,' '),form,big?'wide':'');
   const inp=el(big?'textarea':'input',null,label);inp.name=key;
   const field=displayField(value,json);
   inp.value=field.visible;
   fields.push({key,inp,old:inp.value,read:field.read});
  }
  const detail=el('details',null,d);el('summary','Ver datos completos',detail);el('pre',displayField(r,true).visible,detail);
  const reason=el('textarea',null,el('label','Motivo de la corrección o eliminación',d));reason.maxLength=500;reason.name='motivo';
  const saved=el('p','',d,'smo12-status');saved.setAttribute('role','alert');
  const controls=el('div',null,d);
  async function apply(action,changes){
   if(writing||!d.open||!auth.isAdmin())return;
   if(!reason.value.trim()){reason.focus();throw Error('Indica el motivo.');}
   if(action==='eliminar'){
    if(prompt('Se eliminará '+title+'. Las fotos se conservarán. Escribe ELIMINAR para confirmar.')!=='ELIMINAR')return;
   }else if(!confirm('¿Guardar las correcciones en '+title+'?'))return;
   writing=true;back.disabled=controls.inert=form.inert=reason.disabled=true;saved.textContent='Guardando…';
   try{
    const done=await op('smo_registro_v12',{...params,p_accion:action,p_cambios:changes,p_motivo:reason.value.trim(),p_confirmacion:action==='eliminar'?'ELIMINAR':''});
    if(!done?.ok)throw Error('No se confirmó el cambio. Vuelve a consultar.');
    d.close();listing.scrollTop=0;
    await refresh(action==='editar'?'Cambios guardados.':'Registro eliminado.');
   }finally{writing=false;back.disabled=controls.inert=form.inert=reason.disabled=false;}
  }
  if(fields.length){
   const b=button('Guardar correcciones',controls);
   b.onclick=busy(b,async()=>{
    const changes={};
    for(const f of fields){
     if(f.inp.value===f.old)continue;
     try{changes[f.key]=f.read(f.inp.value);}catch{f.inp.focus();throw Error('Revisa el formato de '+f.key+'.');}
    }
    if(!Object.keys(changes).length)throw Error('No hay cambios.');
    await apply('editar',changes);
   },saved);
  }
  const remove=button('Eliminar registro',controls);remove.classList.add('smo12-danger');
  remove.onclick=busy(remove,()=>apply('eliminar',{}),saved);
 }
 show().catch(e=>{if(d.open){msg.setAttribute('role','alert');msg.textContent=explain(e);button('Actualizar resultados',d,()=>{d.close();refresh();});}});
}
function openRecords(initial){
 const d=dialog('Administración de registros');
 const sel=el('select',null,d);for(const [k,label] of Object.entries(systems)){const o=el('option',label,sel);o.value=k;}sel.value=systems[initial]?initial:'alertas';
 const input=el('input',null,d);input.placeholder='Folio, unidad, nombre o referencia';input.maxLength=150;
 const status=el('p','',d,'smo12-status');const top=el('div',null,d);const list=el('div',null,d);
 let offset=0,seq=0;
 async function query(message=''){
  const requestId=++seq;status.textContent='Consultando…';list.replaceChildren();
  const system=sel.value,rows=await op('smo_buscar_v12',{p_sistema:system,p_buscar:input.value.trim(),p_desde:offset});
  if(requestId!==seq||!d.open)return;
  status.textContent=(message?message+' ':'')+(rows.length?'Resultados '+(offset+1)+'–'+(offset+Math.min(20,rows.length)):'Sin registros');
  for(const r of rows.slice(0,20)){
   const card=el('article',null,list);
   el('strong',r.folio||'Registro',card);el('div',[r.fecha,r.nombre,r.referencia,r.estado].filter(Boolean).join(' · '),card);
   button('Consultar / administrar',card,()=>edit(system,r,d,run));
  }
  prev.disabled=offset===0;next.disabled=rows.length<=20;
 }
 function run(msg=''){d.scrollTop=0;const p=query(msg),cur=seq;return p.catch(e=>{if(cur===seq)status.textContent=explain(e);});}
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
  try{const v=await fn();s.textContent=typeof v==='string'?v:'Autorizado';}catch(e){s.textContent='Revisar: '+explain(e);}
 }
 async function schema(client){
  const r=await rpc(client,'smo_estado_admin_v12',{});
  return r.pendientes?.length?'Por revisar · '+r.pendientes.map(explain).join(' · '):'Accesos comprobados.';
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
 await test('Respaldo y almacenamiento',async()=>{await auth.storageAdmin({accion:'validar_administrador'});return 'Identidad autorizada.';});
 await test('Administración de usuarios',async()=>{const r=await auth.manageUsers({accion:'listar'});return 'Consulta aceptada · '+r.usuarios.length+' visualizadores.';});
 await test('Concentrados',()=> 'Consultas de los cuatro sistemas revisadas arriba; la exportación se inicia desde el menú.');
 await test('Master Plan externo',()=> 'Usa su propio acceso de administrador.');
}
window.smoAdminOpen=(action)=>{if(!auth.isAdmin())return;return action==='verificar'?verify():openRecords(action);};
for(const b of document.querySelectorAll('[data-smo-panel]')){b.hidden=!auth.isAdmin();b.onclick=()=>window.smoAdminOpen(b.dataset.smoPanel);}
if(auth.isAdmin() && related[page]){
 const menu=document.querySelector('.auditorias-inicio-body a[href="index.html"]');
 if(menu){
  if(!document.getElementById('btnAdministrarEmbarques')){
   const b=button('Administrar registros',null,()=>window.smoAdminOpen(related[page]));
   b.className='btn btn-secondary auditorias-inicio-btn';
   b.style.textTransform='uppercase';
   menu.before(b);
  }
  const box=menu.closest('.auditorias-inicio-shell');
  if(box){box.style.maxHeight='92dvh';box.style.overflowY='auto';}
 }else{
  const host=document.querySelector('.welcome-bar')||document.querySelector('main.wrap .card-head')||document.querySelector('.appbar');
  if(host){
   const b=button('Administrar registros',host,()=>window.smoAdminOpen(related[page]));
   b.className='smo13-inline';b.style.marginInlineStart='8px';
  }
 }
}
})();
