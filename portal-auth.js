(()=>{
'use strict';
const NAME='Felix Montoya', ADMIN_ID='39e8730a-78a2-4a7c-9f7a-1dd6e9a9fed3', KEY='portalsmo-admin-auth-v1';
let viewer=null, verified=false, client=null, loading=null;
const ls=localStorage;
function clearPortal(){
    for(const k of ['usuarioPortal','adminPortal','permisoDashboards','sesionActiva','tipoUsuario'])ls.removeItem(k);
    verified=false; viewer=null;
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
      return client=window.supabase.createClient('https://mefshrfkdtmvfrcpzumi.supabase.co','sb_publishable_l5ePHIP97cfvmMIKQw9Ilg_7KnK94Ty',{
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
 verified=false; viewer=null;
 if(!ls.getItem(KEY)){if(candidate()||ls.getItem('usuarioPortal')==='ROSA ESPINO')clearPortal(); return false;}
 try{const c=await getClient(); const {data,error}=await c.auth.getUser(); if(error)throw error;
 if(valid(data.user)&&candidate()){verified=true;}
 else if(viewerValid(data.user)&&ls.getItem('tipoUsuario')!=='INVITADO'){viewer=data.user;ls.setItem('usuarioPortal',viewerName(viewer));
   try{const session=JSON.parse(ls.getItem('sesionActiva')||'null');if(session?.datos){Object.assign(session.datos,{nombre:viewerName(viewer),area:viewerArea(viewer),cuadrilla:'VISUALIZADOR'});ls.setItem('sesionActiva',JSON.stringify(session));}}catch(e){}}
 else throw Error('Sesion invalida');
 ls.setItem('adminPortal',String(verified));ls.setItem('permisoDashboards','true');return true;
 }catch(e){clearPortal();return false;}
}
async function login(email,password){
 const c=await getClient(); const {data,error}=await c.auth.signInWithPassword({email,password});
 verified=false;viewer=null;
 if(error)throw Error(error.message||'Supabase rechazo el inicio de sesion');
 if(!valid(data.user)&&!viewerValid(data.user)){await c.auth.signOut({scope:'local'});throw Error('Supabase acepto la cuenta, pero el portal no reconoce su UID o su rol.');}
 verified=valid(data.user);if(!verified)viewer=data.user;
 return {nombre:verified?NAME:viewerName(viewer),admin:verified,rol:verified?'ADMIN':'VISUALIZADOR',cuadrilla:verified?'ADMIN':'VISUALIZADOR',area:verified?'CALIDAD':viewerArea(viewer)};
}
function profile(){return viewer?{nombre:viewerName(viewer),rol:'VISUALIZADOR',cuadrilla:'VISUALIZADOR',area:viewerArea(viewer)}:null;}
async function manageUsers(body){if(!isAdmin())throw Error('Acceso denegado');const c=await getClient();const {data,error}=await c.functions.invoke('portal-admin-users-',{body});if(error||!data?.ok)throw Error(data?.error||error?.message||'Operacion fallida');return data;}
async function logout(){
    const had=verified||viewer||candidate()||!!ls.getItem(KEY);
    clearPortal();
    if(had){
      try{
        const c=await getClient();
        await c.auth.signOut({
          scope:'local'}
        );
        }
      catch(e){
        }
      finally{
        ls.removeItem(KEY);
        }
      }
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
    analyticsClient:()=>{
      if((!isAdmin()&&!viewer)||!client)throw Error("Sesión administrativa requerida");
      return client;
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
