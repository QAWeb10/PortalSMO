(()=>{
'use strict';
const ADMIN_EMAIL='guillipotter@gmail.com';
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
 return valid(p)&&u.id===ANALYTICS_ADMIN_ID&&u.app_metadata?.portal_role==='admin';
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
 if(r==='ADMIN'&&primaryUser&&client)return client;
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
async function check(){
 resetState();
 const hadPrimary=!!ls.getItem(KEY),hadAnalytics=!!ls.getItem(ANALYTICS_KEY);
 if(ls.getItem('tipoUsuario')==='INVITADO')return false;
 // Solo el administrador usa la sesión de Reporte Alerta de Calidad.
 if(hadPrimary){
  try{
   const c=await getClient();const {data,error}=await c.auth.getUser();
   if(!error&&valid(data?.user)){
    primaryUser=data.user;verified=true;ls.setItem('usuarioPortal',NAME);
    ls.setItem('adminPortal','true');ls.setItem('permisoDashboards','true');
    if(hadAnalytics)await connectAnalytics(primaryUser);
    else analyticsIssue='Inicia sesión nuevamente para conectar Dashboards';
    return true;
   }
  }catch{}
  ls.removeItem(KEY);
 }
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
