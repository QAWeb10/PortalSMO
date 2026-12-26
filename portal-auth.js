(()=>{
'use strict';
const PRIMARY_URL='https://wpitemofrqzjcsetmmim.supabase.co', PRIMARY_KEY='sb_publishable_lHlAJ8Q2lThBAd9oDy69cw_QkSTlJLu';
const ADMIN_EMAIL='guillipotter@gmail.com';
const NAME='Felix Montoya', ADMIN_ID='39e8730a-78a2-4a7c-9f7a-1dd6e9a9fed3', KEY='portalsmo-reporte-alerta-auth-20261222-v1';
const ANALYTICS_URL='https://mefshrfkdtmvfrcpzumi.supabase.co', ANALYTICS_PUBLIC_KEY='sb_publishable_l5ePHIP97cfvmMIKQw9Ilg_7KnK94Ty', ANALYTICS_KEY='portalsmo-dashboards-auth-20261222-v1', ANALYTICS_ADMIN_ID='eecc6590-9333-4ad8-af3d-6079fbaffbc9';
let viewer=null, verified=false, client=null, loading=null;
let analytics=null, analyticsReady=false, primaryUser=null, analyticsIssue='';
const ls=localStorage;
function clearPortal(){
    for(const k of ['usuarioPortal','adminPortal','permisoDashboards','sesionActiva','tipoUsuario','smo-admin-turno'])ls.removeItem(k);
    verified=false; viewer=null; primaryUser=null; analyticsReady=false;
    }
function candidate(){
    return ls.getItem('usuarioPortal')===NAME && ls.getItem('tipoUsuario')!=='INVITADO';
    }
function isAdmin(){
    return verified && valid(primaryUser) && candidate() && !!ls.getItem(KEY);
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
      return client=window.supabase.createClient(PRIMARY_URL,PRIMARY_KEY,{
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
 return valid(p)&&u.id===ANALYTICS_ADMIN_ID&&u.app_metadata?.portal_role==='admin';
}
async function connectAnalytics(p,password){
 analyticsReady=false;analyticsIssue='';
 try{
   const a=await getAnalyticsClient();
   const r=password===undefined?await a.auth.getUser():await a.auth.signInWithPassword({email:p.email,password});
   if(r.error)throw r.error;
   if(!analyticsValid(r.data?.user,p))throw Error('No coincide la cuenta o el rol de Dashboards');
   analyticsReady=true;
 }catch(e){
   analyticsReady=false;analyticsIssue=e.message||'No se pudo validar Dashboards';
   if(password===undefined && (!e.status || e.status>=500 || e.status===429))return false;
   try{if(analytics)await analytics.auth.signOut({scope:'local'});}catch{}
   ls.removeItem(ANALYTICS_KEY);
 }
 return analyticsReady;
}
// Los módulos operativos resuelven el cliente al iniciar cada consulta.
let operationalAnon=null;
function resolveOperationalClient(){
 const r=role();
 if(r==='ADMIN'&&primaryUser&&client)return client;
 if(candidate()||verified)throw Error('Vuelve a iniciar sesión para continuar como administrador.');
 if(!operationalAnon){
   operationalAnon=window.supabase.createClient(PRIMARY_URL,PRIMARY_KEY,{auth:{storageKey:'portalsmo-anon-operaciones-20261222',persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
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
    return u?.app_metadata?.portal_role==='admin' && u.id===ADMIN_ID && String(u.email||'').toLowerCase()===ADMIN_EMAIL && !(u.banned_until&&Date.parse(u.banned_until)>Date.now());
    }
function viewerValid(u){return u?.app_metadata?.portal_role==='visualizador' && ! (u.banned_until && Date.parse(u.banned_until)>Date.now());}
function viewerArea(u){
 const name=viewerName(u);
 return /^ROSA (?:LINDA )?ESPINO(?: |$)/.test(name)||name==='ROSA LINDA'?'MASTER DATA':'CALIDAD';
}
function viewerName(u){return String(u.email||'').split('@')[0].replace(/\./g,' ').toUpperCase();}
function resetState(){
 verified=false;viewer=null;primaryUser=null;analyticsReady=false;analyticsIssue='';
}
function restoreViewer(u){
 viewer=u;analyticsReady=true;analyticsIssue='';
 ls.setItem('usuarioPortal',viewerName(u));
 ls.setItem('adminPortal','false');ls.setItem('permisoDashboards','true');
 try{
  const session=JSON.parse(ls.getItem('sesionActiva')||'null');
  if(session?.datos){Object.assign(session.datos,{nombre:viewerName(u),area:viewerArea(u),cuadrilla:'VISUALIZADOR'});ls.setItem('sesionActiva',JSON.stringify(session));}
 }catch{}
}
// Sólo se llama tras validar al usuario real de Operación con Auth.
function restoreAdmin(user){
 if(!valid(user))throw Error('Cuenta de administración incorrecta');
 let prev;
 try{prev=JSON.parse(ls.getItem('sesionActiva')||'null')}catch{}
 const mine=prev?.datos?.nombre===NAME && prev.datos.cuadrilla==='ADMIN';
 const choice=mine?prev.datos.turno:null;
 const shifts=['1','2','3','1RO','2DO','3RO','MIXTO'];
 const turno=[choice,ls.getItem('smo-admin-turno')].find(t=>shifts.includes(t))||'MIXTO';
 if(turno)ls.setItem('smo-admin-turno',turno);
 const date=new Date();
 const fecha=String(date.getDate()).padStart(2,'0')+' '+['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'][date.getMonth()]+' '+String(date.getFullYear()).slice(-2);
 const session={datos:{nombre:NAME,cuadrilla:'ADMIN',area:'CALIDAD',turno,fecha:mine&&prev.datos.fecha||fecha},inicio:mine&&Number(prev.inicio)||Date.now()};
 ls.setItem('usuarioPortal',NAME);
 ls.setItem('sesionActiva',JSON.stringify(session));
 ls.setItem('adminPortal','true');ls.setItem('permisoDashboards','true');
 primaryUser=user;verified=true;
}
async function check(){
 const page=decodeURIComponent(location.pathname.split('/').pop()).toLowerCase()||'index.html';
 const backupPage=page==='respaldo-almacenamiento.html';
 const secondary=['index.html','horarios.html','cierre-turno.html','dashboard_quejas.html','dashboard-quejas recibo.html','dds-qa-smo.html'].includes(page);
 resetState();
 const hadPrimary=!!ls.getItem(KEY),hadAnalytics=!!ls.getItem(ANALYTICS_KEY);
 if(ls.getItem('tipoUsuario')==='INVITADO')return false;
 // Solo el administrador usa la sesión de Reporte Alerta de Calidad.
 if(hadPrimary){
  try{
   const c=await getClient();const {data,error}=await c.auth.getUser();
   if(!error&&valid(data?.user)){
    restoreAdmin(data.user);
    if(!secondary)return true;
    if(hadAnalytics)await connectAnalytics(primaryUser);
    else analyticsIssue='Vuelve a ingresar desde Inicio para conectar Dashboards';
    return true;
   }
   if(error&&(!error.status||error.status>=500||error.status===429))throw error;
  }catch(e){resetState();throw e;}
  ls.removeItem(KEY);
  if(candidate()){clearPortal();return false;}
 }
 if(backupPage)return false;
 // Los visualizadores se registran y se autentican únicamente en Dashboards.
 if(hadAnalytics){
  try{
   const a=await getAnalyticsClient();const {data,error}=await a.auth.getUser();
   if(!error&&viewerValid(data?.user)){restoreViewer(data.user);return true;}
  }catch{}
  ls.removeItem(ANALYTICS_KEY);
 }
 if(hadPrimary||hadAnalytics||candidate()||ls.getItem('usuarioPortal')==='ROSA ESPINO')clearPortal();
 return false;
}
async function login(email,password){
 resetState();
 const correo=String(email||'').trim().toLowerCase();
 if(correo===ADMIN_EMAIL){
  const c=await getClient();const {data,error}=await c.auth.signInWithPassword({email:correo,password});
  if(error)throw Error(error.message||'Supabase rechazo el inicio de sesion');
  if(!valid(data?.user)){await c.auth.signOut({scope:'local'});throw Error('El portal no reconoce el administrador de Reporte Alerta de Calidad.');}
  verified=true;primaryUser=data.user;
  await connectAnalytics(primaryUser,password);
  return {nombre:NAME,admin:true,rol:'ADMIN',cuadrilla:'ADMIN',area:'CALIDAD'};
 }
 const a=await getAnalyticsClient();
 const {data,error}=await a.auth.signInWithPassword({email:correo,password});
 if(error)throw Error(error.message||'Dashboards rechazó el inicio de sesión');
 if(!viewerValid(data?.user)){await a.auth.signOut({scope:'local'});throw Error('El portal no reconoce esta cuenta como visualizador de SMO.');}
 // No reutilizar una sesión de administrador si el navegador ahora pertenece a un visualizador.
 try{if(ls.getItem(KEY))await (await getClient()).auth.signOut({scope:'local'});}catch{}
 ls.removeItem(KEY);
 viewer=data.user;analyticsReady=true;
 return {nombre:viewerName(viewer),admin:false,rol:'VISUALIZADOR',cuadrilla:'VISUALIZADOR',area:viewerArea(viewer)};
}
function profile(){return viewer?{nombre:viewerName(viewer),rol:'VISUALIZADOR',cuadrilla:'VISUALIZADOR',area:viewerArea(viewer)}:null;}
// El Centro de Respaldo trabaja sólo en Reporte Alerta de Calidad.
// No reiniciar el estado del portal ni consultar Dashboards por cada lote.
let renewingStorageSession=null;
async function storageSession(rejectedToken){
 const c=client;
 if(!isAdmin()||!valid(primaryUser)||!c)throw Error('Inicia sesión como administrador de Reporte Alerta de Calidad.');
 let {data,error}=await c.auth.getSession();
 if(error||!data?.session?.access_token)throw Error('No hay una sesión activa de Reporte Alerta de Calidad. Vuelve a iniciar sesión.');
 const session=data.session;
 if(session.user?.id!==ADMIN_ID)throw Error('La cuenta activa no coincide con el administrador del respaldo.');
 if((rejectedToken&&session.access_token===rejectedToken)||
    (session.expires_at&&session.expires_at*1000<=Date.now()+60000)){
   if(!renewingStorageSession)renewingStorageSession=c.auth.refreshSession().finally(()=>{renewingStorageSession=null;});
   ({data,error}=await renewingStorageSession);
   if(error||!data?.session?.access_token)throw Error('No se pudo renovar la sesión de Reporte Alerta de Calidad. Vuelve a iniciar sesión.');
 }
 if(!isAdmin()||!valid(primaryUser)||data.session.user?.id!==primaryUser.id||!ls.getItem(KEY)){
   throw Error('La sesión del administrador cambió. Vuelve al portal.');
 }
 return data.session.access_token;
}
async function storageAdmin(body={},timeout=120000){
 const action=body.accion||'validar_administrador';
 const readOnly=['validar_administrador','diagnostico_servidor','historial_depuracion','consultar_eliminadas','inventario_general'].includes(action);
 if(!readOnly&&!['depurar_fotos','limpieza_general'].includes(action))throw Error('Operación de respaldo desconocida.');
 let token=await storageSession();
 for(let attempt=0;attempt<2;attempt++){
   let r,result;
   try{
     r=await fetch(PRIMARY_URL+'/functions/v1/portal-storage-admin-',{
       method:'POST',headers:{Authorization:'Bearer '+token,apikey:PRIMARY_KEY,'Content-Type':'application/json'},
       body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(timeout)
     });
     result=await r.json().catch(()=>null);
   }catch(e){
     const cause=['AbortError','TimeoutError'].includes(e.name)?'Tiempo de espera agotado.':'No hay conexión con el servicio de respaldo.';
     throw Error(cause+(readOnly?'':' Revisa el inventario antes de repetir la operación.'));
   }
   // Sólo se repiten lecturas. Una escritura sin confirmación se concilia con el inventario.
   if(r.status===401&&readOnly&&attempt===0){token=await storageSession(token);continue;}
   if(r.status===401)throw Error('HTTP 401. El servidor de respaldo rechazó la sesión de Reporte Alerta de Calidad. Revisa la configuración de portal-storage-admin- en ese proyecto.');
   if(r.status===403)throw Error('HTTP 403. La función de respaldo no reconoce al administrador actual. Revisa el identificador y el rol configurados en Supabase.');
   if(r.status===404)throw Error('HTTP 404. No se encontró portal-storage-admin- en Reporte Alerta de Calidad.');
   if(!r.ok||result?.ok!==true||result.administrador===false){
     const message=typeof result?.mensaje==='string'?result.mensaje:'';
     throw Error('HTTP '+r.status+'. '+(message||(r.status===400?'La función de respaldo rechazó la operación '+action+'.':'Respuesta de respaldo no confirmada.')));
   }
   if(action==='validar_administrador'&&result.administrador!==true)throw Error('El servidor no confirmó el acceso del administrador.');
   return result;
 }
}

async function manageUsers(body){
 if(!isAdmin())throw Error('Acceso denegado');
 if(!analyticsReady||!analytics)throw Error('Dashboards: '+(analyticsIssue||'cierra sesión e inicia nuevamente con el administrador'));
 const {data:session,error:sessionError}=await analytics.auth.getUser();
 if(sessionError||!analyticsValid(session?.user,primaryUser))throw Error('Dashboards: la sesión no corresponde al administrador autorizado.');
 // Usa la Edge Function que ya existe. No invoca Auth Admin de Reporte Alerta de Calidad.
 const {data,error}=await analytics.functions.invoke('portal-admin-users-',{body});
 if(error){
  let detail=error.message;
  try{const j=await error.context?.json?.();if(typeof j?.error==='string')detail=j.error;}catch{}
  throw Error('Dashboards: '+(detail||'No se pudo gestionar el usuario'));
 }
 if(!data?.ok)throw Error('Dashboards: '+(data?.error||'Operación rechazada'));
 if(body.accion==='listar'&&!Array.isArray(data.usuarios))throw Error('Dashboards: la lista de usuarios no es válida');
 return data;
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
      if((verified||viewer)&&(e.key===null||e.key==='usuarioPortal'||e.key===KEY||e.key===ANALYTICS_KEY)){
        if(!(verified?ls.getItem(KEY):ls.getItem(ANALYTICS_KEY))||e.key==='usuarioPortal'){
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
  "ANGEL MORENO": "CALIDAD",
  "JOSEFINA MENDOZA": "CALIDAD",
  "NUEVO 1": "CALIDAD",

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
async function adminPages(table,sort,filter){
 if(!isAdmin())throw Error('Acceso administrativo requerido.');
 const rows=[];
 for(let start=0;;){
   if(!isAdmin())throw Error('La sesión cambió durante la descarga.');
   let q=client.from(table).select('*').order(sort,{ascending:true});
   if(filter)q=filter(q);
   const {data,error}=await q.range(start,start+499);
   if(error||!Array.isArray(data))throw error||Error('El servidor no confirmó los datos.');
   if(!data.length)break;
   rows.push(...data);start+=data.length;
 }
 return rows;
}
window.PortalAuth=Object.freeze({
    adminPages,
    reconnectAnalytics:async password=>{
      if(!isAdmin())throw Error('Acceso administrativo requerido.');
      if(!await connectAnalytics(primaryUser,password))throw Error(analyticsIssue);
      return true;
    },
    isAdmin,login,logout,check,watch,role,canAccess,profile,manageUsers,storageAdmin,
    canViewReports:()=>["ADMIN","CALIDAD","VISUALIZADOR"].includes(role()),
    operationalClient:()=>operationalData,
    primaryClient:()=>{
      if(!isAdmin()||!primaryUser||!client)throw Error("Sesión administrativa requerida");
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
      if(isAdmin()&&!analyticsReady&&['dashboard_quejas.html','dashboard-quejas recibo.html','dds-qa-smo.html'].includes(decodeURIComponent(location.pathname.split('/').pop()).toLowerCase())){
        const box=document.querySelector('.portal-loading');
        if(box){
          box.querySelector('span').textContent='Tu cuenta de Operación sigue activa. No se pudo conectar Dashboards. '+analyticsIssue;
          const retry=box.querySelector('button');retry.hidden=false;retry.textContent='Reintentar';
          const back=document.createElement('a');back.href='index.html';back.textContent='Volver al inicio para conectar Dashboards'; box.append(back);
        }
        return;
      }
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
