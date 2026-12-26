// Generadores de los formatos del portal. Cada descarga tiene su propio estado.
export async function informe(system,registro){
if(!window.PortalAuth?.isAdmin()||!["alertas","recibo","incidencias","embarques"].includes(system))throw Error("Acceso administrativo requerido.");
const renderers={
  }
;
async function generarPDFdesdeAdmin(r){

  try{

    const {
      jsPDF }
    = window.jspdf;
    const doc = new jsPDF();

    function bloque(titulo, y){

  doc.setFillColor(253,208,0)
  doc.rect(10, y, 190, 8, "F");

  doc.setFont("helvetica","bold");
  doc.setFontSize(9);
  doc.setTextColor(0);
  doc.text(titulo, 12, y+5);

  return y + 10;
}

    function campo(x, y, w, label, valor){

  const labelH = 3;    
  const gap    = 1;    
  const boxH   = 9;   

  doc.setFont("helvetica","bold");
  doc.setFontSize(7);
  doc.setTextColor(110);
  doc.text(label.toUpperCase(), x, y + labelH);

  const boxY = y + 4;

  doc.setFillColor(245,245,245);
  doc.roundedRect(x, boxY, w, boxH, 2, 2, "F");

  doc.setDrawColor(220);
  doc.roundedRect(x, boxY, w, boxH, 2, 2);

  doc.setFont("helvetica","bold");
  doc.setFontSize(9);
  doc.setTextColor(30);

  const texto = (valor && valor !== "" && valor !== null) ? valor : "NO APLICA";

if(texto === "NO APLICA"){
  doc.setTextColor(140);
}
      else{
  doc.setTextColor(30);
}

doc.text(
  String(texto),
  x + w/2,
  boxY + (boxH / 2) + 1.5,
  {
        align:"center" }
);

  return labelH + gap + boxH + 4;
}

    const totalPages = 1;

    function header(){

  doc.setFont("helvetica","normal");
  doc.setFontSize(6);
  doc.setTextColor(100);
  doc.text("BUSINESS USE", 10, 10);
doc.setFont("helvetica","normal");
doc.setFontSize(6);
doc.setTextColor(120);
doc.text("SISTEMA DE GESTION DE CALIDAD", 10, 14);

doc.setFontSize(6);
doc.text("FY2627", 10, 17);

  const imgLogo = "data:image/jpeg;base64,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"

doc.addImage(imgLogo, "PNG", 160, 7, 38, 14);

  doc.setFont("helvetica","bold");
  doc.setFontSize(14);
  doc.setTextColor(0);
  doc.text("REPORTE ALERTA DE CALIDAD", 105, 18, null, null, "center");

  doc.setFillColor(253,208,0);
  doc.rect(0,22,210,1,"F");
}

    function footer(page){

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100);

  doc.text(
    "ESTA ALERTA FUE ELABORADA POR: " + (r.nombre || "-"),
    105,
    290,
    {
        align: "center" }
  );

  doc.setFontSize(8);
  doc.setTextColor(120);

  doc.text(
    r.folio + " | " + page + "/" + totalPages,
    195,
    290,
    {
        align: "right" }
  );
}

    header();

    let y = 28;

    y = bloque("DATOS GENERALES", y);
    const GAP = 19;

campo(10, y, 60, "Folio", r.folio);
campo(75, y, 60, "Fecha", r.fecha);
campo(140, y, 60, "Turno", r.turno);

y += GAP;

campo(10, y, 60, "Nombre", r.nombre);
campo(75, y, 60, "Área", r.area);
campo(140, y, 60, "Cuadrilla", r.cuadrilla);

y += GAP;

y = bloque("HALLAZGO", y);

campo(10, y, 60, "Clasificación", r.clasificacion);
campo(75, y, 125, "Hallazgo", r.hallazgo);

y += GAP;

campo(10, y, 190, "Ubicación", r.ubicacion);

y += GAP;

y = bloque("DETALLE", y);
campo(
  10,
  y,
  190,
  "Proceso",
  r.proceso || "N/A"
);

y += GAP;

if(r.clasificacion === "PRODUCTO"){

  campo(10,y,60,"Código",r.codigo);
  campo(75,y,60,"Lote",r.lote);
  campo(140,y,60,"Cantidad",r.cantidad);

  y += GAP;

  campo(10,y,190,"Unidad",r.unidad);

  y += GAP;
}

if(r.clasificacion === "TRANSPORTE"){

  campo(10,y,60,"Línea Transportista",r.linea_transportista);
  campo(75,y,60,"Eco",r.id_transporte);
  campo(140,y,60,"Unidad Envío",r.unidad_envio);

  y += GAP;
}

if(r.clasificacion === "CONTROL DE PLAGAS"){

  campo(10,y,190,"Activo de Plaga",r.activo_plaga);

  y += GAP;
}

if(r.clasificacion === "CONTROL AMBIENTAL"){

  campo(10,y,90,"Tipo Ambiental",r.tipo_ambiental);
  campo(105,y,95,"Valor Ambiental",r.valor_ambiental);

  y += GAP;
}

if(r.clasificacion === "MASTER DATA"){

  campo(
    10,
    y,
    190,
    "Código",
    r.codigo
  );

  y += GAP;
}
y = bloque("EVIDENCIA FOTOGRÁFICA", y);

const contX = 10;
const contY = y;
const contW = 190;
const contH = 110;

doc.setFillColor(245,245,245);
doc.roundedRect(contX, contY, contW, contH, 4, 4, "F");

doc.setDrawColor(220);
doc.roundedRect(contX, contY, contW, contH, 4, 4);

let yImg = contY + 2;

if(r.imagenes && r.imagenes.length > 0){

  const imgW = 68;
const imgH = 48;

  for(let i = 0;
      i < r.imagenes.length;
      i++){

    const imgBlob = await fetch(r.imagenes[i]).then(res=>res.blob());
    const reader = new FileReader();

    await new Promise(resolve=>{
      reader.onerror = ()=>resolve();
      reader.onload = function(){

        let x;

const margen = 10;

const leftX  = contX + margen;
const rightX = contX + contW - imgW - margen;
const centro = contX + (contW / 2);

if(r.imagenes.length === 1){
  x = centro - (imgW / 2);
}
            else if(r.imagenes.length === 2){
  x = (i === 0) ? leftX : rightX;
}
            else{
  x = (i % 2 === 0) ? leftX : rightX;
}

        doc.setFillColor(235,235,235);
        doc.roundedRect(x, yImg, imgW, imgH, 3, 3, "F");

        doc.setDrawColor(200);
        doc.roundedRect(x, yImg, imgW, imgH, 3, 3);

        doc.addImage(reader.result, "JPEG", x+2, yImg+2, imgW-4, imgH-4);

        resolve();
      }
          ;

      reader.readAsDataURL(imgBlob);
    }
        );

    if(i % 2 !== 0){
  yImg += imgH + 3;
}

  }

}
    else{
  doc.setTextColor(120);
  doc.text("Sin evidencia", 105, contY + 60, {
        align:"center" }
      );
}

footer(1);

return doc.output("blob");

  }
  catch(e){
    console.error(e);
    throw e;
  }
}
renderers.alertas=generarPDFdesdeAdmin;
function obtenerCodigosRegistro(r){
  let c=r?.codigos ?? r?.auditoria ?? [];
  if(typeof c==="string"){
    try{
      c=JSON.parse(c);
      }
    catch(e){
      c=[];
      }
    }
  return Array.isArray(c)?c:[];
}

function obtenerDictamenMuestreoRegistro(r){
  const codigos=obtenerCodigosRegistro(r);
  const hallazgos=codigos.filter(c=>(c?.error_tipo&&c.error_tipo!=="NINGUNO")||(Array.isArray(c?.hallazgos_bloque)&&c.hallazgos_bloque.length>0));
  const lpnConHallazgo=new Set(hallazgos.map((c,i)=>String(c?.lpn||`SIN_LPN_${i+1}`).trim()));
  const totalRechazadas=lpnConHallazgo.size;
  const totalAuditadas=codigos.filter(c=>String(c?.lpn??"").trim()!=="").length||codigos.length;
  const muestreo=r?.muestreo||r?.sampling||r?.datosMuestreo||{
    }
  ;
  let codigoMuestra=String(
    r?.codigoLetraMuestra||r?.codigo_letra_muestra||r?.codigo_muestreo||r?.codigoMuestra||r?.codigo_muestra||
    muestreo.codigoLetraMuestra||muestreo.codigo_muestreo||muestreo.codigoMuestra||muestreo.codigo||
    codigos.map(c=>c?.codigo_muestreo||c?.codigoLetraMuestra||c?.codigoMuestra).find(v=>String(v??"").trim()!=="")||""
  ).trim().toUpperCase();
  if(!codigoMuestra&&typeof obtenerMuestraNivelII==="function"){
    const lote=Number(r?.tamano_lote||r?.tamanoLote||r?.tamanoTotalLote||muestreo.tamano_lote||muestreo.tamanoLote||0);
    const plan=lote>0?obtenerMuestraNivelII(lote):null;
    if(plan?.letra)codigoMuestra=String(plan.letra).toUpperCase();
  }
  const aceptaHasta=1;
  const rechazaDesde=2;
  const dictamen=totalRechazadas>=rechazaDesde?"RECHAZADO":"ACEPTADO";
  return {
    dictamen,codigoMuestra,totalAuditadas,totalRechazadas,totalHallazgos:hallazgos.length,aceptaHasta,rechazaDesde,hallazgos}
  ;
}

function obtenerImagenesRegistro(r){
  let imgs=r?.imagenes ?? [];
  if(typeof imgs==="string"){
    try{
      imgs=JSON.parse(imgs);
      }
    catch(e){
      imgs=[imgs];
      }
    }
  if(!Array.isArray(imgs)) imgs=[];
  return imgs.map(x=>typeof x==="string"?x:x?.url).filter(Boolean);
}

async function cargarImagenDataURL(url){
  try{
    const response=await fetch(url);
    if(!response.ok) return null;
    const blob=await response.blob();
    return await new Promise(resolve=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);
      reader.onerror=()=>resolve(null);
      reader.readAsDataURL(blob);
    }
    );
  }
  catch(e){
    return null;
    }
}

const tablaMuestreoNivelII = [

  {
    min:1,
    max:1,
    letra:"A",
    muestra:1
  }
,

  {
    min:2,
    max:8,
    letra:"A",
    muestra:2
  }
,

  {
    min:9,
    max:15,
    letra:"B",
    muestra:3
  }
,

  {
    min:16,
    max:25,
    letra:"C",
    muestra:5
  }
,

  {
    min:26,
    max:50,
    letra:"D",
    muestra:8
  }
,

  {
    min:51,
    max:90,
    letra:"E",
    muestra:13
  }
,

  {
    min:91,
    max:150,
    letra:"F",
    muestra:20
  }
,

  {
    min:151,
    max:280,
    letra:"G",
    muestra:32
  }
,

  {
    min:281,
    max:500,
    letra:"H",
    muestra:50
  }
,

  {
    min:501,
    max:1200,
    letra:"J",
    muestra:80
  }
,

  {
    min:1201,
    max:3200,
    letra:"K",
    muestra:125
  }
,

  {
    min:3201,
    max:10000,
    letra:"L",
    muestra:200
  }
,

  {
    min:10001,
    max:35000,
    letra:"M",
    muestra:315
  }
,

  {
    min:35001,
    max:150000,
    letra:"N",
    muestra:500
  }
,

  {
    min:150001,
    max:500000,
    letra:"P",
    muestra:800
  }
,

  {
    min:500001,
    max:Infinity,
    letra:"Q",
    muestra:1250
  }

];

function obtenerMuestraNivelII(lote){

  return tablaMuestreoNivelII.find(
    x =>
      lote >= x.min &&
      lote <= x.max
  );

}

function fechaRegistroReporte(r){
  if(r?.created_at){
    const d=new Date(r.created_at);
    if(!Number.isNaN(d.getTime())) return d.toLocaleDateString("es-MX");
  }
  return r?.fecha||new Date().toLocaleDateString("es-MX");
}


async function generarPDFRegistro(r){
  if(!r){
    mostrarAlertaQA("La auditoría seleccionada ya no está disponible.","warning","Auditoría no disponible");
    return;
    }
  try{
    if(!window.jspdf || !window.jspdf.jsPDF){
      mostrarAlertaQA("La librería para generar PDF no está disponible.","error","PDF no disponible");
      return;
      }
    const {
      jsPDF}
    =window.jspdf;
    const doc=new jsPDF();
    const valor=v=>(v===undefined||v===null||String(v).trim()==="")?"NO APLICA":String(v);
    const codigos=obtenerCodigosRegistro(r);
    const fecha=fechaRegistroReporte(r);
    const tipoRecibo=r.etiqueta||"";
    const desviacion=r.desviacion||"";
    const M={
      left:10,right:200,top:28,bottom:276,footer:286}
    ;
    function header(){
      doc.setFont("helvetica","normal");
      doc.setFontSize(6);
      doc.setTextColor(100);
      doc.text("BUSINESS USE",10,10);
      doc.setFontSize(6);
      doc.setTextColor(120);
      doc.text("SISTEMA DE GESTION DE CALIDAD",10,14);
      doc.text("FY2627",10,17);
      if(typeof imgLogoBase64!=="undefined"&&imgLogoBase64){
        try{
          doc.addImage(imgLogoBase64,"JPEG",160,7,38,14);
          }
        catch(e){
          try{
            doc.addImage(imgLogoBase64,"PNG",160,7,38,14);
            }
          catch(e2){
            }
          }
        }
      doc.setFont("helvetica","bold");
      doc.setFontSize(14);
      doc.setTextColor(0);
      doc.text("AUDITORÍA EN RECIBO",105,18,null,null,"center");
      doc.setFillColor(253,208,0);
      doc.rect(0,22,210,1,"F");
    }
    function footer(page,total){
      doc.setDrawColor(220);
      doc.line(10,280,200,280);
      doc.setFont("helvetica","bold");
      doc.setFontSize(8);
      doc.setTextColor(80);
      doc.text("AUDITOR: "+valor(r.nombre),105,285,{
        align:"center"}
      );
      doc.setFont("helvetica","normal");
      doc.setFontSize(7);
      doc.text(valor(r.folio)+"  |  "+page+"/"+total,195,290,{
        align:"right"}
      );
    }
    function bloque(titulo,y){
      if(y+10>M.bottom){
        doc.addPage();
        header();
        y=M.top;
        }
      doc.setFillColor(253,208,0);
      doc.rect(10,y,190,7,"F");
      doc.setFont("helvetica","bold");
      doc.setFontSize(9);
      doc.setTextColor(0);
      doc.text(titulo,12,y+4.8);
      return y+9;
    }
    function campo(x,y,w,label,valCampo){
      const boxH=8;
      doc.setFont("helvetica","bold");
      doc.setFontSize(6.5);
      doc.setTextColor(110);
      doc.text(String(label).toUpperCase(),x,y+2.5);
      const boxY=y+3.5;
      doc.setFillColor(245,245,245);
      doc.setDrawColor(220);
      doc.roundedRect(x,boxY,w,boxH,2,2,"FD");
      const texto=valor(valCampo);
      doc.setFont("helvetica","bold");
      doc.setFontSize(8);
      doc.setTextColor(texto==="NO APLICA"?140:30);
      const lineas=doc.splitTextToSize(texto,w-6);
      doc.text(String(lineas[0]||texto),x+w/2,boxY+5.2,{
        align:"center",baseline:"middle"}
      );
      return 14;
    }
    function fotoUrlsDesviacion(item){
      const urls=[];
      const push=u=>{
        if(!u)return;
        if(typeof u==="string")urls.push(u);
        else if(u.url)urls.push(u.url);
        }
      ;
      Object.values(item.evidencia_campos_urls||{
        }
      ).forEach(cat=>Object.values(cat||{
        }
      ).forEach(arr=>(arr||[]).forEach(push)));
      Object.values(item.evidencia_campos||{
        }
      ).forEach(cat=>Object.values(cat||{
        }
      ).forEach(arr=>(arr||[]).forEach(push)));
      return [...new Set(urls)].filter(Boolean);
    }
    async function agregarFotos(urls,y){
      const maxW=56,maxH=48,gapX=6,gapY=7,cols=3;
      let pos=0,rowY=y;
      const lista=[...new Set((urls||[]).filter(Boolean))].slice(0,6);
      if(!lista.length){
        doc.setFont("helvetica","normal");
        doc.setFontSize(7);
        doc.setTextColor(120);
        doc.text("Sin evidencia fotográfica",105,y+8,{
          align:"center"}
        );
        return y+16;
        }
      for(const u of lista){
        if(rowY+maxH>M.bottom){
          doc.addPage();
          header();
          rowY=M.top;
          pos=0;
          }
        try{
          const data=await cargarImagenDataURL(u);
          if(!data)continue;
          const col=pos%cols,row=Math.floor(pos/cols);
          const x=10+col*(maxW+gapX);
          const yy=rowY+row*(maxH+gapY);
          doc.setFillColor(245,245,245);
          doc.setDrawColor(220);
          doc.roundedRect(x,yy,maxW,maxH,2,2,"FD");
          try{
            doc.addImage(data,"JPEG",x+2,yy+2,maxW-4,maxH-4);
            }
          catch(e){
            try{
              doc.addImage(data,"PNG",x+2,yy+2,maxW-4,maxH-4);
              }
            catch(e2){
              }
            }
          pos++;
          }
        catch(e){
          }
        }
      return rowY+Math.max(16,Math.ceil(Math.max(pos,1)/cols)*(maxH+gapY));
    }
    header();
    let y=M.top;
    y=bloque("DATOS DE AUDITORÍA",y);
    campo(10,y,45,"Folio",r.folio);
    campo(58,y,45,"Auditor",r.nombre);
    campo(106,y,45,"Fecha",fecha);
    campo(154,y,46,"Turno",r.turno);
    y+=14;
    campo(10,y,45,"Cuadrilla",r.cuadrilla);
    campo(58,y,45,"STO",r.sto);
    campo(106,y,45,"Origen",r.origen);
    campo(154,y,46,"Tipo recibo",tipoRecibo);
    y+=14;
    const resultadoMuestreoPDF=obtenerDictamenMuestreoRegistro(r);
    campo(10,y,60,"Cortina",r.cortina);
    campo(73,y,60,"Desviación",desviacion);
    campo(136,y,64,"Dictamen",codigos.length?resultadoMuestreoPDF.dictamen:"PENDIENTE");
    y+=18;
    if(codigos.length){
      y=bloque("DICTAMEN SEGÚN CRITERIO DE MUESTREO",y);
      campo(10,y,42,"Código muestra",resultadoMuestreoPDF.codigoMuestra||"NO IDENTIFICADO");
      campo(55,y,42,"Tarimas auditadas",resultadoMuestreoPDF.totalAuditadas);
      campo(100,y,42,"Tarimas con hallazgo",resultadoMuestreoPDF.totalRechazadas);
      campo(145,y,55,"Criterio Ac / Re",`Ac=${resultadoMuestreoPDF.aceptaHasta} / Re=${resultadoMuestreoPDF.rechazaDesde}`);
      y+=18;
      doc.setFont("helvetica","bold");
      doc.setFontSize(8);
      doc.setTextColor(resultadoMuestreoPDF.dictamen==="RECHAZADO"?180:25,resultadoMuestreoPDF.dictamen==="RECHAZADO"?0:110,resultadoMuestreoPDF.dictamen==="RECHAZADO"?20:55);
      doc.text(`DICTAMEN FINAL: ${resultadoMuestreoPDF.dictamen}`,12,y);
      y+=10;
    }

    for(let i=0;
    i<codigos.length;
    i++){
      const item=codigos[i]||{
        }
      ;
      const resultado=item.error_tipo&&item.error_tipo!=="NINGUNO"?"DESVIACIÓN":"OK";
      if(y+65>M.bottom){
        doc.addPage();
        header();
        y=M.top;
        }
      y=bloque(`LPN ${i+1}`,y);
      campo(10,y,60,"Número LPN",item.lpn);
      campo(75,y,60,"GCAS",item.gcas);
      campo(140,y,60,"Lote",item.lote);
      y+=14;
      campo(10,y,60,"Cantidad",item.sistema_cantidad);
      campo(75,y,60,"Resultado",resultado);
      campo(140,y,60,"Planta",item.cliente||item.planta);
      y+=16;
      if(resultado==="DESVIACIÓN"){
        if(y+28>M.bottom){
          doc.addPage();
          header();
          y=M.top;
          }
        campo(10,y,60,"Tipo de error",item.error_tipo);
        campo(75,y,125,"Detalle",item.error_detalle);
        y+=14;
        campo(10,y,60,"Coordinador",r.coordinador);
        campo(75,y,60,"Cuadrilla",item.responsable_cuadrilla);
        y+=16;
        if(y+55>M.bottom){
          doc.addPage();
          header();
          y=M.top;
          }
        y=bloque("EVIDENCIA DE DESVIACIÓN",y);
        y=await agregarFotos(fotoUrlsDesviacion(item),y);
      }
      const hallazgosBloque=Array.isArray(item.hallazgos_bloque)?item.hallazgos_bloque:[];
      for(let hi=0;
      hi<hallazgosBloque.length;
      hi++){
        const h=hallazgosBloque[hi]||{
          }
        ;
        if(y+30>M.bottom){
          doc.addPage();
          header();
          y=M.top;
          }
        y=bloque(`HALLAZGO ${hi+1} · ${String(h.bloque||'BLOQUE').toUpperCase()}`,y);
        campo(10,y,60,"Bloque auditado",h.bloque);
        campo(75,y,125,"Tipo de desviación",h.tipo||"NO CLASIFICADA");
        y+=14;
        if(String(h.tipo||'')==='Otro'){
          const detalle=String(h.descripcion||"Sin descripción");
          doc.setFont("helvetica","bold");
          doc.setFontSize(6.5);
          doc.setTextColor(110);
          doc.text("DESCRIPCIÓN DEL HALLAZGO",10,y+2.5);
          doc.setFillColor(245,245,245);
          doc.setDrawColor(220);
          const lines=doc.splitTextToSize(detalle,184);
          const boxH=Math.max(10,Math.min(30,lines.length*4+4));
          doc.roundedRect(10,y+3.5,190,boxH,2,2,"FD");
          doc.setFont("helvetica","normal");
          doc.setFontSize(8);
          doc.setTextColor(30);
          doc.text(lines.slice(0,6),13,y+8);
          y+=boxH+7;
        }
        const evs=item.evidencia_campos_urls?.hallazgos_bloque?.[h.id]||item.evidencia_campos?.hallazgos_bloque?.[h.id]||[];
        const urls=evs.map(e=>typeof e==='string'?e:e?.url).filter(Boolean);
        y=bloque("EVIDENCIA DEL HALLAZGO",y);
        y=await agregarFotos(urls,y);
      }
    }
    if(!codigos.length){
      y=bloque("EVIDENCIA FOTOGRÁFICA",y);
      y=await agregarFotos(obtenerImagenesRegistro(r),y);
      }
    const total=doc.getNumberOfPages();
    for(let page=1;
    page<=total;
    page++){
      doc.setPage(page);
      footer(page,total);
      }
    return doc.output("blob");
  }
  catch(e){
    console.error("Error PDF auditoría:",e);
    mostrarAlertaQA("No fue posible generar el PDF.\n\n"+(e.message||"Error desconocido."),"error","Error al generar PDF");
    return false;
    }
}
renderers.recibo=generarPDFRegistro;
function mostrarAlertaQA(msg){
  throw Error(msg)}
const $=id=>document.getElementById(id);
const userName=()=>localStorage.getItem('usuarioPortal')||'';
const CHECK_UNIDAD=["Dimensiones de la unidad", "Limpieza del piso", "Limpieza de paredes y techo", "Condiciones del piso", "Pared lateral izquierda", "Pared lateral derecha", "Pared frontal", "Condiciones del techo", "Humedad y filtraciones", "Olores extraños", "Presencia de plagas", "Objetos ajenos", "Elementos punzocortantes", "Reparaciones y parches", "Dispositivos de sujeción", "Piso tipo T en unidad refrigerada"];
const CHECK_EMBARQUE=["Integridad de cajas", "Condiciones del empaque", "Limpieza del producto", "Integridad de tarimas", "Acomodo de cajas", "Cajas sobresalientes", "Altura de estiba", "Tipo de estiba", "Emplayado", "Estabilidad de carga", "Identificación de tarima (LPN)", "Mezcla de productos", "Condiciones por familia", "Daños durante la carga"];
const CHECK_PREGUNTAS={"unidad": {"Dimensiones de la unidad": "¿Las dimensiones y la capacidad de la unidad son adecuadas para el embarque programado?", "Limpieza del piso": "¿El piso se encuentra limpio, libre de basura, polvo excesivo y residuos de cargas anteriores?", "Limpieza de paredes y techo": "¿Las paredes y el techo están libres de suciedad, manchas y residuos que puedan contaminar el producto?", "Condiciones del piso": "¿El piso está libre de agujeros, fracturas, tablas levantadas o zonas deterioradas?", "Pared lateral izquierda": "¿La pared izquierda está libre de perforaciones, deformaciones o desprendimientos?", "Pared lateral derecha": "¿La pared derecha está libre de perforaciones, deformaciones o desprendimientos?", "Pared frontal": "¿La pared frontal está libre de perforaciones, golpes profundos o daños visibles?", "Condiciones del techo": "¿El techo está libre de perforaciones, grietas, desprendimientos o daños visibles?", "Humedad y filtraciones": "¿El interior está libre de agua, humedad, condensación o señales visibles de filtraciones?", "Olores extraños": "¿El interior está libre de olores a químicos, combustible, humedad u otros olores que puedan contaminar la mercancía?", "Presencia de plagas": "¿El interior está libre de insectos, roedores, excrementos, nidos o rastros de plagas?", "Objetos ajenos": "¿La unidad está libre de herramientas, materiales abandonados, mercancía ajena u objetos extraños?", "Elementos punzocortantes": "¿El piso, paredes y techo están libres de clavos, tornillos, láminas o bordes filosos expuestos?", "Reparaciones y parches": "¿El interior está libre de reparaciones improvisadas, parches sueltos o materiales desprendidos?", "Dispositivos de sujeción": "¿La unidad cuenta con rieles, anclajes o puntos de sujeción completos y sin daños visibles, cuando aplique?", "Piso tipo T en unidad refrigerada": "¿En caso de ser una unidad refrigerada con piso tipo T, los canales se encuentran limpios, libres de obstrucciones, residuos, deformaciones o daños visibles?"}, "embarque": {"Integridad de cajas": "¿Las cajas están libres de golpes, roturas, perforaciones, aplastamientos o deformaciones visibles?", "Condiciones del empaque": "¿Las cajas se encuentran correctamente cerradas, sin solapas abiertas, cinta desprendida o daños en el sellado?", "Limpieza del producto": "¿Las cajas están libres de polvo excesivo, suciedad, manchas, humedad o sustancias extrañas?", "Integridad de tarimas": "¿Las tarimas están libres de tablas rotas, clavos expuestos, deformaciones o daños que comprometan la estabilidad de la carga?", "Acomodo de cajas": "¿Las cajas están correctamente acomodadas, sin inclinaciones, espacios inestables o riesgo de caída?", "Cajas sobresalientes": "¿Las cajas se encuentran dentro de las dimensiones de la tarima, sin sobresalir de sus bordes?", "Altura de estiba": "¿La altura de la tarima cumple con el límite establecido para el cliente o tipo de embarque?", "Tipo de estiba": "¿La estiba sencilla o doble corresponde a lo permitido para el producto y los requerimientos del cliente?", "Emplayado": "¿La tarima cuenta con emplayado suficiente, correctamente aplicado y sin desprendimientos que comprometan la estabilidad?", "Estabilidad de carga": "¿La carga se encuentra firme, sin movimiento excesivo, inclinaciones o riesgo de colapso?", "Identificación de tarima (LPN)": "¿La tarima cuenta con su etiqueta LPN legible, completa y correctamente colocada?", "Mezcla de productos": "¿La combinación de productos o familias en la tarima cumple con las reglas permitidas para el embarque?", "Condiciones por familia": "¿El producto cumple con las condiciones específicas de manejo, protección y estiba correspondientes a su familia?", "Daños durante la carga": "¿El producto permanece libre de daños ocasionados durante su manipulación y carga en la unidad?"}};
function normalizarHeader(v){return String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toUpperCase().replace(/\s+/g," ");}

const LOGGER_FOTOS={logger_serie:"Número de serie del Data Logger",logger_inicio:"Data Logger al inicio de carga",logger_final:"Data Logger al final de carga"};
function requiereLogger(cliente,phc){return phc==="SÍ"&&["GUATEMALA","ECUADOR","COSTA RICA","MACROCENTRO","PANAMA","COLOMBIA","CHILE","VENEZUELA","LADMAR"].some(n=>normalizarHeader(cliente||"").includes(n));}
function preguntasAplicables(items,section,datos){
  if(section!=="embarque")return items;
  const tipo=datos?.tipo_fisico;
  const exclusivas=["Integridad de tarimas","Cajas sobresalientes","Altura de estiba","Emplayado","Identificación de tarima (LPN)","Mezcla de productos"];
  return tipo==="GRANEL"||tipo==="SLIP SHEET"?items.filter(x=>!exclusivas.includes(x)):items;
}
function cargaCompleta(d){const v=String(d?.porcentaje_carga??"").trim().replace("%","").replace(",",".");return v!==""&&Number(v)===100;}
const ABIERTOS_RECORRIDO=["BORRADOR","EN PROCESO","PENDIENTE DE CONTINUIDAD"];
function intentoUnidad(r){const n=Number(r?.datos?.intento_unidad||1);return Number.isSafeInteger(n)&&n>0?n:1;}
function estadoRecorrido(r){
  if(r.datos?.cierre_embarque==="ADMIN")return "CERRADO POR ADMINISTRADOR";
  if(r.datos?.cierre_embarque==="SISTEMA")return "CERRADO EN SISTEMA";
  if(r.datos?.cierre_embarque==="MANUAL")return "FINALIZADA";
  if(r.estado==="CANCELADA")return "CANCELADA";
  if(ABIERTOS_RECORRIDO.includes(r.estado)){
    if(r.datos?.flujo_recorrido==="ESPERA DE REEMPLAZO")return "ESPERA DE REEMPLAZO";
    if(r.datos?.flujo_recorrido==="PENDIENTE DE RECORRIDO")return "PENDIENTE DE RECORRIDO";

    if(r.estado==="PENDIENTE DE CONTINUIDAD"&&!r.datos?.flujo_recorrido)return "PENDIENTE DE RECORRIDO";
  }
  return ["FINALIZADA","CIERRE PARCIAL"].includes(r.estado)&&!cargaCompleta(r.datos)?"PENDIENTE DE RECORRIDO":r.estado;
}
function etiquetaResultado(r){
  const d=r.datos||{};
  if(d.estado_unidad==="RECHAZADA" || r.resultado==="RECHAZADO")return "UNIDAD RECHAZADA";
  if(r.resultado)return r.resultado;
  if(d.cierre_embarque==="MANUAL"&&d.resumen_cierre&&!/^LIBERADO/.test(d.resumen_cierre))return d.resumen_cierre;
  if(d.cierre_embarque==="ADMIN"&&/solo alertas/i.test(d.motivo_cierre||""))return "SOLO ALERTAS";
  return "SIN DICTAMEN DE LIBERACIÓN";
}
async function generarPDF(reg){
  if(!reg)return;
  try{
    if(!window.jspdf?.jsPDF)throw new Error("No está disponible el generador PDF");
    const giros=new Map();
    const {jsPDF}=window.jspdf,doc=new jsPDF({unit:"mm",format:"a4"});
    const datos=reg.datos||{},valor=v=>v===null||v===undefined||String(v).trim()===""?"NO APLICA":String(v);
    const seguro=v=>String(v||"SIN_UE").trim().replace(/[^a-zA-Z0-9_-]/g,"_");
    const ue=datos.ue||datos.UE||datos.numero_embarque||datos.embarque||reg.ue||datos.unidad||reg.id||"SIN_UE";
    const auditor=reg.auditor||userName(),fecha=reg.fecha_cierre||reg.created_at||new Date().toISOString();
    const margen={izq:10,der:200,top:25,bottom:276};let y=margen.top;
    function encabezado(){
      doc.setFont("helvetica","normal");doc.setFontSize(6);doc.setTextColor(100);doc.text("BUSINESS USE",10,10);
      doc.setTextColor(120);doc.text("SISTEMA DE GESTIÓN DE CALIDAD",10,14);doc.text("FY2627",10,17);
      doc.setFont("helvetica","bold");doc.setFontSize(14);doc.setTextColor(0);doc.text("AUDITORÍA DE EMBARQUE",105,18,{align:"center"});
      doc.setFillColor(253,208,0);doc.rect(0,22,210,1,"F");
    }
    function nuevaPagina(){doc.addPage();encabezado();y=margen.top;}
    function espacio(h){if(y+h>margen.bottom)nuevaPagina();}
    function bloque(t){espacio(17);doc.setFillColor(253,208,0);doc.rect(10,y,190,7,"F");doc.setFont("helvetica","bold");doc.setFontSize(9);doc.setTextColor(0);doc.text(String(t).toUpperCase(),12,y+4.8);y+=9;}
    function fila(campos){
      const gap=3,w=(190-gap*(campos.length-1))/campos.length;
      const cells=campos.map(([k,v])=>{doc.setFontSize(7);doc.setFont("helvetica","bold");const labels=doc.splitTextToSize(String(k).toUpperCase(),w-4);doc.setFontSize(9);doc.setFont("helvetica","normal");return {labels,lines:doc.splitTextToSize(valor(v),w-4)};});
      const h=Math.max(...cells.map(c=>c.labels.length*3.2+c.lines.length*4+5));espacio(h+2);
      cells.forEach((c,i)=>{const x=10+i*(w+gap);doc.setFillColor(247,248,250);doc.setDrawColor(225);doc.roundedRect(x,y,w,h,1,1,"FD");doc.setFont("helvetica","bold");doc.setFontSize(7);doc.setTextColor(85);doc.text(c.labels,x+2,y+3.5);doc.setFont("helvetica","normal");doc.setFontSize(9);doc.setTextColor(30);doc.text(c.lines,x+2,y+5+c.labels.length*3.2);});y+=h+2;
    }
    function parrafo(etiqueta,contenido){fila([[etiqueta,contenido]]);}
    function pregunta(nombre,respuesta,obs){
      doc.setFont("helvetica","normal");doc.setFontSize(8.5);const lines=doc.splitTextToSize(nombre,143);const notas=obs?doc.splitTextToSize("Observaciones: "+obs,184):[];const h=Math.max(7,lines.length*3.6+3)+notas.length*4;espacio(h+1);
      doc.setDrawColor(225);doc.line(10,y+h,200,y+h);doc.setFont("helvetica","normal");doc.setFontSize(8.5);doc.setTextColor(30);doc.text(lines,12,y+4);doc.setFont("helvetica","bold");doc.setFontSize(8);doc.setTextColor(...(respuesta==="NO CUMPLE"?[161,10,4]:respuesta==="CUMPLE"?[27,110,58]:[95,99,104]));doc.text(respuesta,198,y+4,{align:"right"});if(notas.length){doc.setFont("helvetica","normal");doc.setTextColor(65);doc.text(notas,12,y+Math.max(7,lines.length*3.6+3));}y+=h+1;
    }
    async function prepararFoto(f){
      try{const src=f.data||f.url||f;const response=await fetch(src);if(!response.ok)throw new Error("Imagen no disponible");const blob=await response.blob();const img=new Image();const url=URL.createObjectURL(blob);try{img.src=url;await img.decode();const angle=giros.get(f)||0;if(!angle&&blob.type==="image/jpeg"){const data=await new Promise((ok,fail)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=fail;reader.readAsDataURL(blob);});return {data,w:img.naturalWidth,h:img.naturalHeight};}const canvas=document.createElement("canvas"),swap=angle%180!==0;canvas.width=swap?img.naturalHeight:img.naturalWidth;canvas.height=swap?img.naturalWidth:img.naturalHeight;const ctx=canvas.getContext("2d");ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(angle*Math.PI/180);ctx.drawImage(img,-img.naturalWidth/2,-img.naturalHeight/2);return {data:canvas.toDataURL("image/jpeg",.98),w:canvas.width,h:canvas.height};}finally{URL.revokeObjectURL(url);}}catch(e){return null;}
    }
    async function fotosPDF(fotos,titulo){
      let header=true;
      for(let i=0;i<fotos.length;i+=2){
        const grupo=await Promise.all(fotos.slice(i,i+2).map(prepararFoto));const cols=grupo.length,cw=(190-4*(cols-1))/cols;
        const sizes=grupo.map(p=>{if(!p)return {w:cw,h:12};const k=Math.min((cw-2)/p.w,108/p.h);return {w:p.w*k,h:p.h*k};});
        const alto=Math.max(...sizes.map(p=>p.h))+7;
        if(y+alto+(header?10:0)>margen.bottom){nuevaPagina();header=true;}
        if(header){bloque(titulo+(i?" · CONTINUACIÓN":""));header=false;}
        grupo.forEach((p,j)=>{const x=10+j*(cw+4),z=sizes[j];doc.setFont("helvetica","normal");doc.setFontSize(7);doc.setTextColor(90);doc.text("Fotografía "+(i+j+1),x+cw/2,y+3,{align:"center"});if(p)doc.addImage(p.data,"JPEG",x+(cw-z.w)/2,y+5,z.w,z.h,undefined,"NONE");else doc.text("Imagen no disponible",x+1,y+10);});y+=alto;
      }
    }
    encabezado();bloque("DATOS DE AUDITORÍA");
    fila([["Estado",estadoRecorrido(reg)],["Unidad física",datos.eco],["Intento de unidad",intentoUnidad(reg)]]);
    if(datos.cobertura!==undefined)parrafo("Cobertura del checklist",datos.cobertura+"%");
    if(datos.motivo_cierre)parrafo("Motivo de cierre",datos.motivo_cierre);
    if(datos.estado_unidad)parrafo("Estado de la unidad física",datos.estado_unidad);
    if(datos.motivo_rechazo)parrafo("Motivo de rechazo de unidad",datos.motivo_rechazo);
    if(datos.historial_turnos?.length){bloque("PARTICIPACIÓN DE ANALISTAS");for(const h of datos.historial_turnos)parrafo(h.accion,h.nombre+" · "+new Date(h.fecha).toLocaleString("es-MX"));}
    fila([["UE / NÚMERO DE EMBARQUE",ue],...(datos.unidad&&String(datos.unidad).trim()!==String(ue).trim()?[["Unidad",datos.unidad]]:[]),["OMP",datos.omp],["Fecha",new Date(fecha).toLocaleDateString("es-MX")]]);
    fila([["Auditor",auditor],["Cliente",datos.cliente],["Línea",datos.linea]]);
    fila([["Teórica",datos.teorica],["Resultado",etiquetaResultado(reg)]]);
    const extras=[["Eco",datos.eco],["Tipo físico",datos.tipo_fisico||datos.tipo],["Cortina",datos.cortina],["PHC",datos.phc_code],["Data Logger",datos.data_logger],["Porcentaje de carga",datos.porcentaje_carga]].filter(([k,v])=>v!==undefined&&v!==null&&String(v).trim());
    if(extras.length){bloque("INFORMACIÓN COMPLEMENTARIA");for(let i=0;i<extras.length;i+=3)fila(extras.slice(i,i+3));}
    for(const [titulo,seccion] of [["AUDITORÍA DE UNIDAD",reg.unidad],["AUDITORÍA DE EMBARQUE",reg.embarque]]){
      bloque(titulo);if(titulo==="AUDITORÍA DE UNIDAD"){parrafo("¿La unidad cuenta con certificado de fumigación?",datos.certificado_fumigacion||"SIN REGISTRO");parrafo("¿El certificado de fumigación está vigente?",datos.certificado_fumigacion==="NO REQUIERE"?"NO REQUIERE":datos.certificado_fumigacion==="NO"?"SIN CERTIFICADO":datos.vigencia_fumigacion||"SIN REGISTRO");}const items=reg.estado==="CIERRE PARCIAL"?preguntasAplicables(titulo==="AUDITORÍA DE UNIDAD"?CHECK_UNIDAD:CHECK_EMBARQUE,titulo==="AUDITORÍA DE UNIDAD"?"unidad":"embarque",datos).map(n=>[n,seccion?.[n]||{respuesta:"NO VERIFICADO"}]):Object.entries(seccion||{});
      if(!items.length)parrafo("Checklist","Sin respuestas registradas");
      for(const [nombre,detalle] of items){
        const d=detalle&&typeof detalle==="object"?detalle:{respuesta:detalle};
        pregunta(CHECK_PREGUNTAS[titulo==="AUDITORÍA DE UNIDAD"?"unidad":"embarque"]?.[nombre]||nombre,d.respuesta||(reg.estado==="CIERRE PARCIAL"?"NO VERIFICADO":"PENDIENTE"),d.observaciones);
      }
    }
    for(const [i,r] of (reg.recorridos||[]).entries()){
      const d=r.datos||{};
      bloque("RECORRIDO ANTERIOR "+(i+1)+" · UNIDAD "+intentoUnidad(r));
      fila([["Analista",r.auditor],["Eco",d.eco],["Carga",d.porcentaje_carga]]);
      fila([["Cortina",d.cortina],["Estado de unidad",d.estado_unidad||"SIN REGISTRO"],["Motivo de cierre",r.accion||d.flujo_recorrido||"Recorrido anterior"]]);
      if(r.fecha_cierre||d.fin_recorrido)parrafo("Fecha de cierre del recorrido",new Date(r.fecha_cierre||d.fin_recorrido).toLocaleString("es-MX"));
      if(d.motivo_rechazo)parrafo("Motivo de rechazo",d.motivo_rechazo);
      if(d.certificado_fumigacion)fila([["Certificado de fumigación",d.certificado_fumigacion],["Vigencia",d.vigencia_fumigacion]]);
      for(const [section,checks] of [["unidad",r.unidad],["embarque",r.embarque]]){if(!Object.keys(checks||{}).length)continue;bloque("CHECKLIST "+section+" · RECORRIDO "+(i+1));for(const [n,check] of Object.entries(checks))pregunta(CHECK_PREGUNTAS[section]?.[n]||n,check.respuesta||"PENDIENTE",check.observaciones);}
      if(d.resultados_alertas?.length){bloque("ALERTAS DE TRANSPORTE · RECORRIDO "+(i+1));for(const a of d.resultados_alertas)parrafo(a.nombre,a.folio||a.estado||"Pendiente");}
      if(d.logger_serie_1||d.logger_serie_2)fila([["Data Logger 1",d.logger_serie_1],["Data Logger 2",d.logger_serie_2]]);
      for(const [k,v] of Object.entries(r.aditamentos||{}))parrafo(k,typeof v==="object"?JSON.stringify(v):v);
      parrafo("Observaciones",r.observaciones);
      for(const [k,arr] of Object.entries(r.fotos||{}))if(arr?.length)await fotosPDF(arr,"Evidencia "+k+" · recorrido "+(i+1));
      for(const h of r.hallazgos||[]){parrafo(h.clasificacion||"Hallazgo",h.descripcion);await fotosPDF(h.fotos||[],"Evidencia de hallazgo · recorrido "+(i+1));}
    }
    if(datos.resultados_alertas?.length){bloque("ALERTAS DE TRANSPORTE · UNIDAD ACTUAL");for(const a of datos.resultados_alertas)parrafo(a.nombre,a.folio||a.estado||"Pendiente");}
    bloque("REQUERIMIENTOS ESPECIALES");
    if(reg.reqMaestro){const r=reg.reqMaestro;for(const [k,v] of [["Papeleta",r.papeleta],["Altura máxima",r.altura_maxima||r.altura_tarima],["Tarima",r.tarima],["Estiba",r.estiba],["Requerimientos",r.requerimientos],["Aditamentos",Array.isArray(r.aditamentos)?r.aditamentos.join(", "):r.aditamentos]])if(v!==null&&v!==undefined&&String(v).trim())parrafo(k,v);}else parrafo("Resultado",datos.estado_consulta_requisitos==="ERROR"?"No se pudo consultar el catálogo de requerimientos especiales.":"SIN REQUERIMIENTOS ESPECIALES DE ACUERDO A LO DOCUMENTADO EN LA OPL 19 VIGENTE.");
    parrafo("Tipo de operación",datos.phc_code==="NO"?"NO APLICA":datos.operacion_envio||"Sin registro");
    bloque("ADITAMENTOS");const aditamentos=Object.entries(reg.aditamentos||{});if(!aditamentos.length)parrafo("Registro","Sin aditamentos registrados");for(const [k,v] of aditamentos)parrafo(k,v&&typeof v==="object"?JSON.stringify(v):v);
    bloque("HALLAZGOS");const hallazgos=reg.hallazgos||[];if(!hallazgos.length)parrafo("Resultado","Sin hallazgos registrados");
    for(let i=0;i<hallazgos.length;i++){const h=hallazgos[i]||{};parrafo(`Hallazgo ${i+1} · ${h.clasificacion||"SIN CLASIFICAR"}`,h.descripcion||h.observaciones||"Sin descripción");parrafo("¿Se solicitó reparación?",h.reparacion||"SIN REGISTRO");if(h.bloque||h.pregunta)parrafo("Origen",[h.bloque,h.pregunta].filter(Boolean).join(" · "));await fotosPDF(h.fotos||[],"Evidencia · hallazgo "+(i+1));}
    bloque("OBSERVACIONES FINALES");parrafo("Observaciones",reg.observaciones||"Sin observaciones");
    bloque("DICTAMEN FINAL");fila([["Resultado de auditoría",etiquetaResultado(reg)]]);
    for(const tipo of ["unidad","embarque"]){const fotos=reg.fotos?.[tipo]||[];if(fotos.length){await fotosPDF(fotos,"EVIDENCIA FOTOGRÁFICA · "+tipo);}}
    if(requiereLogger(datos.cliente,datos.phc_code)&&(datos.data_logger==="SÍ"||datos.logger_serie_1||datos.logger_serie_2)){bloque("DATA LOGGER · NÚMEROS DE SERIE");parrafo("Data Logger 1",datos.logger_serie_1||"Sin registro");parrafo("Data Logger 2",datos.logger_serie_2||"Sin registro");}
    if(requiereLogger(datos.cliente,datos.phc_code))for(const [k,l] of Object.entries(LOGGER_FOTOS)){const fotos=reg.fotos?.[k]||[];if(fotos.length){await fotosPDF(fotos,l);}}
    const total=doc.getNumberOfPages();for(let n=1;n<=total;n++){
      doc.setPage(n);doc.setDrawColor(220);doc.line(10,280,200,280);doc.setFont("helvetica","bold");doc.setFontSize(8);doc.setTextColor(80);doc.text("AUDITOR: "+valor(auditor),105,285,{align:"center"});
      doc.setFont("helvetica","normal");doc.setFontSize(7);doc.text("UE "+valor(ue)+"  |  "+n+"/"+total,195,290,{align:"right"});
    }
return doc.output("blob");}catch(e){throw e;}}
renderers.embarques=r=>generarPDF({
  ...r,...(r.payload||{
    }
  ),datos:r.datos||{
    }
  ,resultado:r.resultado,auditor:r.auditor}
);
let folioPDF,pdfNombre,pdfArea,pdfTurno,pdfCuadrilla,pdfCortina,pdfSto,pdfOrigen,pdfCodigos,fotosSeleccionadas,fechaHistorica;
async function generarPDFIncidencia(){

 const {
    jsPDF }
  = window.jspdf;
 const doc = new jsPDF();

 function bloque(titulo, y){
   doc.setFillColor(253,208,0);
   doc.rect(10, y, 190, 8, "F");
   doc.setFont("helvetica","bold");
   doc.setFontSize(9);
   doc.setTextColor(0);
   doc.text(titulo, 12, y+5);
   return y + 12;
 }

 function campo(x, y, w, label, valor){

   const boxY = y + 6;

   doc.setFont("helvetica","bold");
   doc.setFontSize(7);
   doc.setTextColor(110);
   doc.text(label.toUpperCase(), x, y + 3);

   doc.setFillColor(245,245,245);
   doc.roundedRect(x, boxY, w, 11, 2, 2, "F");
   doc.setDrawColor(220);
   doc.roundedRect(x, boxY, w, 11, 2, 2);

   doc.setFont("helvetica","bold");
   doc.setFontSize(9);

   const texto = valor ? valor : "NO APLICA";

   doc.setTextColor(texto === "NO APLICA" ? 140 : 30);

   doc.text(
     String(texto),
     x + (w/2),
     boxY + 7,
     {
      align:"center"}
   );
 }

doc.setFont("helvetica","normal");
doc.setFontSize(6);
doc.setTextColor(0);
doc.text("BUSINESS USE",10,10);

const imgLogo = "data:image/jpeg;base64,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"

doc.addImage(imgLogo, "PNG", 160, 7, 38, 12);

doc.setFontSize(6);
doc.setTextColor(120);
doc.text("SISTEMA DE GESTION DE CALIDAD",10,14);

doc.text("FY2627",10,18);

doc.setFont("helvetica","bold");
doc.setFontSize(14);
doc.setTextColor(0);
doc.text("REPORTE DE INCIDENCIA EN RECIBO",105,18,null,null,"center");

doc.setFillColor(253,208,0);
doc.rect(0,22,210,1,"F");

 let y = 28;

 y = bloque("DATOS GENERALES", y);

 campo(10, y, 60, "Folio", folioPDF);
 campo(75, y, 60, "Fecha", fechaHistorica);
 campo(140, y, 60, "Turno", pdfTurno);

 y += 22;

campo(10, y, 60, "Nombre", pdfNombre);
campo(75, y, 60, "Área", pdfArea);
campo(140, y, 60, "Cuadrilla", pdfCuadrilla);

y += 22;

campo(10, y, 92, "STO / PO", pdfSto);
campo(108, y, 92, "Origen", pdfOrigen);

y += 22;

 y = bloque("HALLAZGO", y);

 let codigos = pdfCodigos;
 let primero = codigos[0] || {
    }
  ;

 campo(10, y, 125, "Desviación", primero.motivo);
campo(140, y, 60, "Ubicación", pdfCortina);

 y += 22;

 y = bloque("DETALLE", y);

campo(10, y, 45, "Código", primero.gcas);
campo(60, y, 45, "Lote", primero.lote);
campo(110, y, 45, "Cantidad", primero.cantidad);
campo(160, y, 40, "UM", primero.unidad);

y += 22;

campo(
  10,
  y,
  190,
  "LPN Afectadas",
  primero.lpn
);

y += 26;

footerPagina1();

doc.addPage();

doc.setFont("helvetica","normal");
doc.setFontSize(6);
doc.setTextColor(0);
doc.text("BUSINESS USE",10,10);

doc.addImage(imgLogo, "PNG", 160, 7, 38, 12);

doc.setFontSize(6);
doc.setTextColor(120);
doc.text("SISTEMA DE GESTION DE CALIDAD",10,14);

doc.text("FY2627",10,18);

doc.setFont("helvetica","bold");
doc.setFontSize(14);
doc.setTextColor(0);

doc.text(
"REPORTE DE INCIDENCIA EN RECIBO",
105,
18,
null,
null,
"center"
);

doc.setFillColor(253,208,0);
doc.rect(0,22,210,1,"F");

doc.setFont("helvetica","bold");
doc.setFontSize(12);

doc.text(
"EVIDENCIA FOTOGRÁFICA",
105,
35,
{
    align:"center"}
);

doc.setFillColor(245,245,245);
doc.setDrawColor(220);

doc.roundedRect(
10,
42,
190,
225,
4,
4,
"FD"
);

const posiciones = [

 {
    x:20 , y:52}
  ,
 {
    x:110, y:52}
  ,

 {
    x:20 , y:104}
  ,
 {
    x:110, y:104}
  ,

 {
    x:20 , y:156}
  ,
 {
    x:110, y:156}
  ,

 {
    x:20 , y:208}
  ,
 {
    x:110, y:208}

];

const imgW = 80;
const imgH = 42;

async function cargarImagen(file){

 if(typeof file === "string"){

   const res = await fetch(file);
   const blob = await res.blob();

   return new Promise(resolve=>{

     const reader = new FileReader();

     reader.onerror = ()=>resolve(null);
     reader.onload = e=>resolve(e.target.result);

     reader.readAsDataURL(blob);

   }
      );
 }

 return new Promise(resolve=>{

   const reader = new FileReader();

   reader.onerror = ()=>resolve(null);
     reader.onload = e=>resolve(e.target.result);

   reader.readAsDataURL(file);

 }
    );
}

for(let i=0;
  i<fotosSeleccionadas.length;
  i++){

   if(i >= posiciones.length){
      break;
   }

 const base64 =
  await cargarImagen(fotosSeleccionadas[i]);

 const img = new Image();

 await new Promise(resolve=>{

   img.onerror = resolve;
   img.onload = resolve;

   img.src = base64;

 }
    );

 const ratio = Math.min(
   imgW / img.width,
   imgH / img.height
 );

 const w = img.width * ratio;
 const h = img.height * ratio;

 const pos = posiciones[i];

 const xFinal =
  pos.x + ((imgW - w)/2);

 const yFinal =
  pos.y + ((imgH - h)/2);

 doc.addImage(
  base64,
  "PNG",
  xFinal,
  yFinal,
  w,
  h
);

 doc.setDrawColor(40);

 doc.roundedRect(
   xFinal,
   yFinal,
   w,
   h,
   2,
   2
 );

}

function footerPagina1(){

 doc.setFontSize(8);

 doc.setTextColor(100);

 doc.text(
   "ELABORADO POR: " + pdfNombre,
   105,
   292,
   {
      align:"center"}
 );

 doc.text(
   folioPDF,
   200,
   292,
   {
      align:"right"}
 );

}

 function cerrar(){

   doc.setFontSize(8);
   doc.setTextColor(100);

   doc.text(
     "ELABORADO POR: " + pdfNombre,
     105,
     292,
     {
      align:"center"}
   );

   doc.setTextColor(120);

   doc.text(
  folioPDF,
  200,
  292,
  {
      align:"right"}
);

  return doc.output("blob");
}

return cerrar();

}
async function pdfDesdeRegistro(r){

folioPDF = r.folio;

pdfNombre = r.nombre || "";
pdfArea = r.area || "";
pdfTurno = r.turno || "";
pdfCuadrilla = r.cuadrilla || "";

pdfCortina = r.cortina || "";
pdfSto = r.sto || "";
pdfOrigen = r.origen || "";

pdfCodigos = r.desviaciones || [];

fotosSeleccionadas = [];

if(r.fotos && r.fotos.length > 0){
   fotosSeleccionadas = (r.fotos || []).slice(0,8);
}

return await generarPDFIncidencia();
}
renderers.incidencias=r=>{
  fechaHistorica=r.created_at?new Date(r.created_at).toLocaleDateString("es-MX"):"SIN FECHA";
  return pdfDesdeRegistro(r)}
;

return renderers[system](registro);
}
