(()=>{
'use strict';
const NAME='Felix Montoya', ADMIN_ID='39e8730a-78a2-4a7c-9f7a-1dd6e9a9fed3', KEY='portalsmo-reporte-alerta-auth-20261222-v1';
const ANALYTICS_URL='https://mefshrfkdtmvfrcpzumi.supabase.co', ANALYTICS_PUBLIC_KEY='sb_publishable_l5ePHIP97cfvmMIKQw9Ilg_7KnK94Ty', ANALYTICS_KEY='portalsmo-dashboards-auth-20261222-v1', ANALYTICS_ADMIN_ID='eecc6590-9333-4ad8-af3d-6079fbaffbc9';
let viewer=null, verified=false, client=null, loading=null;
let analytics=null, analyticsReady=false, primaryUser=null, analyticsIssue='';
const ls=localStorage;
function clearPortal(){
    for(const k of ['usuarioPortal','adminPortal','permisoDashboards','sesionActiva','tipoUsuario'])ls.removeItem(k);
    verified=false; viewer=null; primaryUser=null; analyticsReady=false;
    }
function candidate(){
    return ls.getItem('usuarioPortal')===NAME && ls.getItem('tipoUsuario')!=='INVITADO';
    }
function isAdmin(){
    return verified && candidate();
    }
async function getClient(){
    if(client)return client;
    if(!loading)loading=(async()=>{
      if(!window.supabase?.createClient){
        await new Promise((resolve,reject)=>{
          const s=document.createElement('script');
          s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
          s.onload=resolve;
          s.onerror=reject;
          document.head.append(s);
          }
        );
        }
      return client=window.supabase.createClient('https://wpitemofrqzjcsetmmim.supabase.co','sb_publishable_lHlAJ8Q2lThBAd9oDy69cw_QkSTlJLu',{
        auth:{
          storageKey:KEY,persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}
        }
      );
      }
    )();
    try{
      return await loading;
      }
    catch(e){
      loading=null;
      throw e;
      }
    }
async function getAnalyticsClient(){
 if(analytics)return analytics;
 await getClient();
 analytics=window.supabase.createClient(ANALYTICS_URL,ANALYTICS_PUBLIC_KEY,{auth:{storageKey:ANALYTICS_KEY,persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
 return analytics;
}
function analyticsValid(u,p){
 if(!u||!p||String(u.email||'').toLowerCase()!==String(p.email||'').toLowerCase())return false;
 if(u.banned_until&&Date.parse(u.banned_until)>Date.now())return false;
 if(valid(p))return u.id===ANALYTICS_ADMIN_ID&&u.app_metadata?.portal_role==='admin';
 return viewerValid(p)&&viewerValid(u);
}
async function connectAnalytics(p,password){
 analyticsReady=false;analyticsIssue='';
 try{
   const a=await getAnalyticsClient();
   const r=password===undefined?await a.auth.getUser():await a.auth.signInWithPassword({email:p.email,password});
   if(r.error)throw Error(r.error.message||'Dashboards no autorizó la cuenta');
   if(!analyticsValid(r.data?.user,p))throw Error('No coincide la cuenta o el rol de Dashboards');
   analyticsReady=true;
 }catch(e){
   analyticsReady=false;analyticsIssue=e.message||'No se pudo validar Dashboards';
   try{if(analytics)await analytics.auth.signOut({scope:'local'});}catch{}
   ls.removeItem(ANALYTICS_KEY);
 }
 return analyticsReady;
}
// Los módulos operativos resuelven el cliente al iniciar cada consulta.
let operationalAnon=null;
function resolveOperationalClient(){
 const r=role();
 if((r==='ADMIN'||r==='VISUALIZADOR')&&primaryUser&&client)return client;
 if(!operationalAnon){
   operationalAnon=window.supabase.createClient('https://wpitemofrqzjcsetmmim.supabase.co','sb_publishable_lHlAJ8Q2lThBAd9oDy69cw_QkSTlJLu',{auth:{storageKey:'portalsmo-anon-operaciones-20261222',persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 }
 return operationalAnon;
}
const operationalData=new Proxy({},{
 get(_target,prop){
   const current=resolveOperationalClient();
   const value=Reflect.get(current,prop,current);
   return typeof value==='function'?value.bind(current):value;
 }
});
function valid(u){
    return u?.app_metadata?.portal_role==='admin' && u.id===ADMIN_ID;
    }
function viewerValid(u){return u?.app_metadata?.portal_role==='visualizador' && ! (u.banned_until && Date.parse(u.banned_until)>Date.now());}
function viewerArea(u){
 const name=viewerName(u);
 return /^ROSA (?:LINDA )?ESPINO(?: |$)/.test(name)||name==='ROSA LINDA'?'MASTER DATA':'CALIDAD';
}
function viewerName(u){return String(u.email||'').split('@')[0].replace(/\./g,' ').toUpperCase();}
async function check(){
 verified=false; viewer=null; primaryUser=null; analyticsReady=false;
 if(!ls.getItem(KEY)){if(candidate()||ls.getItem('usuarioPortal')==='ROSA ESPINO')clearPortal(); return false;}
 try{const c=await getClient(); const {data,error}=await c.auth.getUser(); if(error)throw error;
 if(valid(data.user)&&ls.getItem('tipoUsuario')!=='INVITADO'){verified=true;ls.setItem('usuarioPortal',NAME);}
 else if(viewerValid(data.user)&&ls.getItem('tipoUsuario')!=='INVITADO'){viewer=data.user;ls.setItem('usuarioPortal',viewerName(viewer));
   try{const session=JSON.parse(ls.getItem('sesionActiva')||'null');if(session?.datos){Object.assign(session.datos,{nombre:viewerName(viewer),area:viewerArea(viewer),cuadrilla:'VISUALIZADOR'});ls.setItem('sesionActiva',JSON.stringify(session));}}catch(e){}}
 else throw Error('Sesion invalida');
 primaryUser=data.user;
 ls.setItem('adminPortal',String(verified));ls.setItem('permisoDashboards','true');
 if(ls.getItem(ANALYTICS_KEY))await connectAnalytics(primaryUser);else analyticsIssue='Inicia sesión nuevamente para conectar Dashboards';
 return true;
 }catch(e){clearPortal();return false;}
}
async function login(email,password){
 const c=await getClient(); const {data,error}=await c.auth.signInWithPassword({email,password});
 verified=false;viewer=null;
 if(error)throw Error(error.message||'Supabase rechazo el inicio de sesion');
 if(!valid(data.user)&&!viewerValid(data.user)){await c.auth.signOut({scope:'local'});throw Error('Supabase acepto la cuenta, pero el portal no reconoce su UID o su rol.');}
 verified=valid(data.user);if(!verified)viewer=data.user;primaryUser=data.user;
 await connectAnalytics(primaryUser,password);
 return {nombre:verified?NAME:viewerName(viewer),admin:verified,rol:verified?'ADMIN':'VISUALIZADOR',cuadrilla:verified?'ADMIN':'VISUALIZADOR',area:verified?'CALIDAD':viewerArea(viewer)};
}
function profile(){return viewer?{nombre:viewerName(viewer),rol:'VISUALIZADOR',cuadrilla:'VISUALIZADOR',area:viewerArea(viewer)}:null;}
async function gestionProyecto(c,label,body){
 try{
   const {data,error}=await c.functions.invoke('portal-admin-users-',{body});
   if(error){
     let detail=error.message;
     try{const json=await error.context?.json?.();if(json?.error)detail=typeof json.error==='string'?json.error:detail;}catch{}
     throw Error(detail||'Error de función');
   }
   if(!data?.ok)throw Error(data?.error||'Operación rechazada');
   return data;
 }catch(e){throw Error(label+': '+(e.message||'Operación fallida'));}
}
function viewerMail(u){return String(u?.correo||u?.email||'').trim().toLowerCase();}
async function listarDosProyectos(){
 if(!isAdmin()||!analyticsReady||!analytics)throw Error('Se necesitan las dos sesiones administrativas. Cierra sesión e inicia de nuevo.');
 const endpoints=[{label:'Operación',c:client},{label:'Dashboards',c:analytics}];
 const lists=await Promise.all(endpoints.map(e=>gestionProyecto(e.c,e.label,{accion:'listar'})));
 for(const i of [0,1])if(!Array.isArray(lists[i].usuarios))throw Error(endpoints[i].label+': respuesta de usuarios no válida');
 const groups=new Map();
 for(const i of [0,1]){
   for(const u of lists[i].usuarios){
     const correo=viewerMail(u);
     if(!correo||!u.id)throw Error(endpoints[i].label+': registro de visualizador incompleto; no se harán cambios');
     // Never operate on the administrator or on a row that the service identifies as a different role.
     const uid=String(u.id);
     if(uid===ADMIN_ID||uid===ANALYTICS_ADMIN_ID)continue;
     const declaredRole=u.rol||u.portal_role||u.app_metadata?.portal_role||(u.role==='authenticated'?null:u.role);
     if(declaredRole&&String(declaredRole).toLowerCase()!=='visualizador')continue;
     let g=groups.get(correo);
     if(!g){g={correo,cuentas:[null,null]};groups.set(correo,g);}
     if(g.cuentas[i])throw Error(endpoints[i].label+': identificador de correo duplicado; no se harán cambios');
     g.cuentas[i]=u;
   }
 }
 const rows=Array.from(groups.values()).map(g=>{
   const a=g.cuentas[0],b=g.cuentas[1],u=a||b;
   const last=[a?.ultimo_acceso,b?.ultimo_acceso].filter(Boolean).sort().pop()||null;
   return {...u,id:String(u.id),correo:g.correo,ultimo_acceso:last,
     bloqueado:!!(a?.bloqueado||b?.bloqueado),
     completo:!!(a&&b),
     sincronizacion:!a?'Falta Operación':!b?'Falta Dashboards':!!a.bloqueado!==!!b.bloqueado?'Bloqueo desincronizado':'Ambos proyectos'};
 });
 return {endpoints,groups,rows};
}
async function aplicarEnProyectos(endpoints,targets,body){
 const responses=await Promise.allSettled(targets.map(t=>gestionProyecto(endpoints[t.i].c,endpoints[t.i].label,{...body,...(t.id?{id:t.id}:{})})));
 const errors=responses.map((r,i)=>r.status==='rejected'?r.reason?.message||endpoints[targets[i].i].label+' rechazó la operación':null).filter(Boolean);
 if(errors.length){
   const ok=responses.filter(r=>r.status==='fulfilled').length;
   throw Error((ok?'Operación parcial. Actualiza la lista antes de reintentar. ':'No se completó la operación. ')+errors.join(' | '));
 }
 return responses.map(r=>r.value);
}
async function manageUsers(body){
 if(!isAdmin())throw Error('Acceso denegado');
 const action=String(body?.accion||'');
 if(!['listar','crear','editar','restablecer','sincronizar','bloquear','reactivar','eliminar'].includes(action))throw Error('Operación no permitida');
 // Preflight both authenticated servers before every mutation.
 const {endpoints,groups,rows}=await listarDosProyectos();
 if(action==='listar')return {ok:true,usuarios:rows};
 if(action==='crear'){
   if(!String(body.nombre||'').trim()||typeof body.password!=='string'||body.password.length<16)throw Error('Nombre o contraseña no válidos');
   const rr=await aplicarEnProyectos(endpoints,[{i:0},{i:1}],{accion:'crear',nombre:body.nombre,password:body.password});
   const left=viewerMail(rr[0]),right=viewerMail(rr[1]);
   if(left&&right&&left!==right)throw Error('Los servidores devolvieron correos distintos. Actualiza la lista; no compartas credenciales todavía.');
   const result=await listarDosProyectos();
   const nuevos=Array.from(result.groups.values()).filter(g=>!groups.has(g.correo)&&g.cuentas.every(Boolean));
   const correo=left||right||(nuevos.length===1?nuevos[0].correo:null);
   if(!correo||!result.groups.get(correo)?.cuentas.every(Boolean))throw Error('Ambos servidores respondieron, pero no se pudo confirmar el mismo correo en las dos listas. Actualiza la lista antes de compartir credenciales.');
   return {ok:true,correo,nombre:rr[0].nombre||rr[1].nombre||body.nombre};
 }
 const group=Array.from(groups.values()).find(g=>g.cuentas.some(u=>u&&String(u.id)===String(body.id||'')));
 if(!group)throw Error('No se encontró el visualizador en los servidores. Actualiza la lista.');
 const targets=group.cuentas.map((u,i)=>u?{i,id:u.id}:null).filter(Boolean);
 if(action==='sincronizar'){
   if(targets.length!==1)throw Error('Esta cuenta ya está presente en ambos proyectos. Utiliza Contraseña.');
   if(typeof body.password!=='string'||body.password.length<16)throw Error('Contraseña no válida');
   const active=targets[0],missing=1-active.i,user=group.cuentas[active.i];
   if(user.bloqueado)throw Error('Reactiva la cuenta antes de completar su acceso.');
   const created=await gestionProyecto(endpoints[missing].c,endpoints[missing].label,{accion:'crear',nombre:user.nombre,password:body.password});
   const createdMail=viewerMail(created);
   if(createdMail&&createdMail!==group.correo)throw Error('Se creó un correo distinto del esperado. No se modificó la otra cuenta. Revisa la lista antes de continuar.');
   const check=await listarDosProyectos();
   if(!check.groups.get(group.correo)?.cuentas.every(Boolean))throw Error('No se pudo confirmar la réplica. Actualiza la lista antes de realizar cambios.');
   try{await gestionProyecto(endpoints[active.i].c,endpoints[active.i].label,{accion:'restablecer',id:active.id,password:body.password});}
   catch(e){throw Error('La cuenta faltante se creó, pero no se pudo igualar la contraseña de la otra. Usa Contraseña para sincronizar ambas. '+e.message);}
   return {ok:true,correo:group.correo,nombre:user.nombre};
 }
 if(['editar','restablecer'].includes(action)&&targets.length!==2)throw Error('La cuenta existe en un solo proyecto. Usa Completar acceso antes de editar o cambiar contraseña.');
 if(action==='eliminar'&&body.confirmar!==true)throw Error('Falta la confirmación de eliminación');
 const safeBody={accion:action};
 if(action==='editar')safeBody.nombre=body.nombre;
 if(action==='restablecer')safeBody.password=body.password;
 if(action==='eliminar')safeBody.confirmar=true;
 if(action==='restablecer'&&(typeof body.password!=='string'||body.password.length<16||body.password.length>72))throw Error('Contraseña no válida');
 const rr=await aplicarEnProyectos(endpoints,targets,safeBody);
 if(action==='editar'){
   const mails=rr.map(viewerMail).filter(Boolean);
   if(mails.length===2&&mails[0]!==mails[1])throw Error('Edición parcial: los correos ya no coinciden. Actualiza la lista.');
 }
 return {ok:true,correo:viewerMail(rr[0])||group.correo,nombre:rr[0]?.nombre||group.cuentas[0]?.nombre||group.cuentas[1]?.nombre};
}

async function logout(){
 const hadPrimary=verified||viewer||candidate()||!!ls.getItem(KEY);
 const hadAnalytics=!!ls.getItem(ANALYTICS_KEY)||analyticsReady;
 clearPortal();
 try{if(hadPrimary){const c=await getClient();await c.auth.signOut({scope:'local'});}}catch{}
 finally{ls.removeItem(KEY);}
 try{if(hadAnalytics){const c=await getAnalyticsClient();await c.auth.signOut({scope:'local'});}}catch{}
 finally{ls.removeItem(ANALYTICS_KEY);}
}
function watch(){
    window.addEventListener('storage',e=>{
      if((verified||viewer)&&(e.key===null||e.key==='usuarioPortal'||e.key===KEY)){
        if(!ls.getItem(KEY)||e.key==='usuarioPortal'){
          verified=false;
          location.replace('index.html');
          }
        }
      }
    );
    window.addEventListener('pageshow',e=>{
      if(e.persisted&&(verified||viewer))location.reload();
      }
    );
    }
const roles = Object.freeze({
  "ITZEL MENDOZA": "CALIDAD",
  "ANTONIO BADILLO": "CALIDAD",
  "ARIADNA ROSAS": "CALIDAD",
  "CARLOS CRUZ": "CALIDAD",
  "DANIELA MARTINEZ": "CALIDAD",
  "ERIKA SANCHEZ": "CALIDAD",
  "EDITH PEREZ": "CALIDAD",
  "EDUARDO NAVA": "CALIDAD",
  "GABRIELA ALVARADO": "CALIDAD",
  "GREGORIO PEREZ": "CALIDAD",
  "IVAN COXANTEJE": "CALIDAD",
  "JESUS GONZALEZ": "CALIDAD",
  "LILIANA SOTELO": "CALIDAD",
  "MANUEL CHAGALA": "CALIDAD",
  "NATALIA JUAREZ": "CALIDAD",
  "SAMANTHA GONZALEZ": "CALIDAD",
  "SARA POZOS": "CALIDAD",
  "VALERIA FUENTES": "CALIDAD",
  "YIREL PREN": "CALIDAD",
  "COORDINADOR A": "OPERACIONES",
  "COORDINADOR B": "OPERACIONES",
  "COORDINADOR C": "OPERACIONES",
  "COORDINADOR D": "OPERACIONES",
  "HS&E A": "HS&E",
  "HS&E B": "HS&E",
  "HS&E C": "HS&E",
  "HS&E D": "HS&E",
  "ANALISTA QA1": "CALIDAD",
  "ANALISTA QA2": "CALIDAD",
  "ANALISTA QA3": "CALIDAD",
  "ANALISTA QA4": "CALIDAD",
}
  );
function role(){
 if(isAdmin()) return 'ADMIN';
 if(viewer && ls.getItem('usuarioPortal')===viewerName(viewer))return 'VISUALIZADOR';
 if(ls.getItem('tipoUsuario')==='INVITADO') return 'INVITADO';
 const name=ls.getItem('usuarioPortal');
 try{
      const session=JSON.parse(ls.getItem('sesionActiva')||'null');
      if(session?.datos?.nombre!==name)return '';
      }
    catch(e){
      return '';
      }
 return Object.prototype.hasOwnProperty.call(roles,name)?roles[name]:'';
}
const access = Object.freeze({
 'index.html':['ADMIN','CALIDAD','OPERACIONES','HS&E','VISUALIZADOR','INVITADO',''],
 'alertas de calidad.html':['ADMIN','CALIDAD','OPERACIONES','HS&E','VISUALIZADOR','INVITADO'],
 'auditoria recibo.html':['ADMIN','CALIDAD','VISUALIZADOR'],
 'incidencia en recibo.html':['ADMIN','CALIDAD','VISUALIZADOR'],
 'auditorias embarques.html':['ADMIN','CALIDAD','OPERACIONES','VISUALIZADOR'],
 'dashboard.html':['ADMIN','VISUALIZADOR'],
 'dashboard-auditorias.html':['ADMIN','VISUALIZADOR'],
 'dashboard-incidencias.html':['ADMIN','VISUALIZADOR'],
 'dashboard_quejas.html':['ADMIN','VISUALIZADOR'],
 'dashboard-quejas recibo.html':['ADMIN','VISUALIZADOR'],
 'dds-qa-smo.html':['ADMIN','VISUALIZADOR'],
 'master plan.html':['ADMIN','VISUALIZADOR'],
 'cierre-turno.html':['ADMIN','CALIDAD'],
 'horarios.html':['ADMIN'],
 'respaldo-almacenamiento.html':['ADMIN']
}
  );
function canAccess(path){
 if(path === 'https://itzelperezxochitemo-cell.github.io/MasterPlan/') return ['ADMIN','VISUALIZADOR'].includes(role());
    return (access[decodeURIComponent(path).split('/').pop().toLowerCase()]||[]).includes(role());
    }
window.PortalAuth=Object.freeze({
    isAdmin,login,logout,check,watch,role,canAccess,profile,manageUsers,
    canViewReports:()=>["ADMIN","CALIDAD","VISUALIZADOR"].includes(role()),
    operationalClient:()=>operationalData,
    primaryClient:()=>{
      if((!isAdmin()&&!viewer)||!client)throw Error("Sesión administrativa requerida");
      return client;
    },
    analyticsReady:()=>analyticsReady,
    analyticsIssue:()=>analyticsIssue,
    analyticsClient:()=>{
      if((!isAdmin()&&!viewer)||!analyticsReady||!analytics)throw Error("Dashboards: "+(analyticsIssue||"inicia sesión con la misma cuenta en ambos proyectos"));
      return analytics;
    }}
  );
window.PortalAuthRender=async html=>{
    let timer;
    try {
      await Promise.race([
        check(),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Tiempo de espera de sesión')),15000);})
      ]);
      if(!canAccess(location.pathname.split('/').pop()||'index.html')){
        location.replace('index.html');
        return;
      }
      document.querySelector('.portal-loading')?.remove();
      document.open();
      document.write(html);
      document.close();
    } catch(e) {
      window.dispatchEvent(new Event('portal-auth-load-error'));
    } finally {
      clearTimeout(timer);
    }
  };
})();
