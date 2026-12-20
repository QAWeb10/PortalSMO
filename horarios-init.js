(async()=>{
 const status=document.getElementById('authStatus');
 try{
  await PortalAuth.check();
  if(!PortalAuth.isAdmin()){location.replace('index.html');return;}
  PortalAuth.watch();
  const {data,error}=await PortalAuth.analyticsClient().from('smo_turnos_admin').select('id,payload,revision');
  if(error)throw error;
  const baseline=data.find(r=>r.id==='baseline'), current=data.find(r=>r.id==='current');
  if(!baseline||!current)throw Error('Instala el SQL de horarios en Supabase de dashboards.');
  window.TURNOS_INITIAL_DATA=baseline.payload;window.TURNOS_CURRENT_DATA=current.payload;window.TURNOS_REVISION=current.revision;
  const script=document.createElement('script');script.src='horarios.js?v=20261220-filtros';
  script.onload=()=>{document.getElementById('protectedContent').hidden=false;status.hidden=true;document.getElementById('syncStatus').textContent='Conectado a Supabase';};
  script.onerror=()=>{status.textContent='No se pudo cargar el módulo. Vuelve al portal y reintenta.';};document.body.append(script);
 }catch(e){status.textContent='No se pudo abrir horarios: '+(e.message||'error de conexión');const a=document.createElement('a');a.href='index.html';a.textContent=' · Volver al portal';status.append(a);}
})();