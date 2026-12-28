'use strict';
const $ = id => document.getElementById(id);
const defs = [
    ['coverage', 'left', 'Resumen de recorridos · unidades registradas', ['Indicador', 'Cantidad']],
    ['done', 'left', 'Recorridos por unidad', ['Cortina', 'UE', 'Destino / cliente', 'Recorridos', 'Última carga', 'Estatus'], 'done'],
    ['zero', 'left', 'Unidades registradas sin recorrido · equipo', ['Cortina', 'UE', 'Destino / cliente']],
    ['pending', 'left', 'Pendientes embarque', ['Cortina', 'UE', 'Destino / cliente', 'Requerimiento'], 'pending'],
    ['reject', 'left', 'Rechazos / incumplimientos', ['Cortina', 'UE', 'Destino / cliente', 'ECO', 'Desviación']],
    ['repair', 'left', 'Reparaciones / incidencias', ['Cortina', 'UE', 'Destino / cliente', 'ECO', 'Desviación', 'Estatus']],
    ['stock', 'left', 'Insumos', ['Item', 'Unidad de medida proveedor', 'Punto reorden', 'Stock actual']],
    ['receipt', 'right', 'Recibos auditados', ['Cortina', 'STO', 'Origen', 'Folio', 'Clasificación'], 'done'],
    ['incident', 'right', 'Incidencias en recibo', ['Cortina', 'STO', 'Origen', 'Desviación']],
    ['collapse', 'right', 'Colapsos', ['Cortina', 'STO', 'Origen', 'Estatus'], 'pending'],
    ['medical', 'right', 'Dispositivos médicos (DM)', ['Cortina', 'STO', 'Origen', 'Folio']],
    ['maquila', 'right', 'Maquilados', ['Cortina', 'STO', 'Origen', 'Folio']],
    ['lot', 'right', 'Mantenimiento de lote', ['Planta', 'Creación', 'Cambio', 'Área']],
    ['alerts', 'right', 'Alertas de calidad', ['Folio', 'Área', 'Hallazgo']],
    ['totals', 'right', 'Resumen de alertas', ['Operaciones', 'Calidad', 'Otras áreas', 'Total', 'BBS']]
];
const stock = [['Papel Kraft', 'Tarima (2480 hojas)', 1.5], ['Lonas', 'Caja (10 piezas)', 100], ['Hebillas', 'Cj (125 pzas)', 500], ['Clip logístico', 'Caja (200 pzas)', 400], ['Fleje', 'Caja (2 pzas)', 4], ['Bolsas de aire', '1 tarima (820 pzas)', 1], ['Papel Slip Sheet', '1 tarima (1200 pzas)', 1], ['Fleje', 'Caja (2 pzas)', 4], ['Esquineros', 'Tarima (420 pzas)', 100], ['Logger', 'Pieza', 20]];
const isAdmin = () => PortalAuth.role() === "ADMIN";
function notify(message, type = "error") {
    $("noticeText").textContent = message;
    $("notice").dataset.type = type;
    $("notice").hidden = false;
}
const qaUsers = [
    "ANGEL MORENO",
    "JOSEFINA MENDOZA",
    "NUEVO 1",

    "ITZEL MENDOZA",
    "ANTONIO BADILLO",
    "ARIADNA ROSAS",
    "CARLOS CRUZ",
    "DANIELA MARTINEZ",
    "ERIKA SANCHEZ",
    "EDITH PEREZ",
    "EDUARDO NAVA",
    "GABRIELA ALVARADO",
    "GREGORIO PEREZ",
    "IVAN COXANTEJE",
    "JESUS GONZALEZ",
    "LILIANA SOTELO",
    "MANUEL CHAGALA",
    "NATALIA JUAREZ",
    "ROSA ESPINO",
    "SAMANTHA GONZALEZ",
    "SARA POZOS",
    "VALERIA FUENTES",
    "YIREL PREN",
    "ANALISTA QA1",
    "ANALISTA QA2",
    "ANALISTA QA3",
    "ANALISTA QA4"
];
const manual = new Set(['lot']);
let stream = null;
let photoStamp = "";
// Fotograma sin sello, solo en memoria mientras se edita esta captura.
let cameraFrame = null;
let quarterTurns = 0;

function renderPhoto(frame, turns, stamp, author) {
    const canvas = document.createElement('canvas');
    const horizontalSwap = turns % 2 !== 0;
    const width = horizontalSwap ? frame.height : frame.width;
    const height = horizontalSwap ? frame.width : frame.height;
    const font = Math.max(16, Math.round(width / 48));
    const footer = Math.ceil(font * 3.2);
    canvas.width = width;
    canvas.height = height + footer;
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(turns * Math.PI / 2);
    ctx.drawImage(frame, -frame.width / 2, -frame.height / 2);
    ctx.restore();

    // Mantener el sello fuera del encuadre y siempre horizontal.
    ctx.fillStyle = '#172536';
    ctx.fillRect(0, height, width, footer);
    ctx.fillStyle = '#fff';
    ctx.font = font + 'px Arial';
    ctx.fillText('QA | SMO · ' + stamp, font / 2, height + font * 1.3, width - font);
    ctx.fillText('Capturó: ' + author, font / 2, height + font * 2.65, width - font);
    const image = canvas.toDataURL('image/jpeg', 0.9);
    if (!image.startsWith('data:image/jpeg')) throw Error('No se pudo preparar la foto.');
    return image;
}

function adjustPhoto(step) {
    if (!cameraFrame || !photoReady || cloudBusy || exporting || stream || !includesStock()) return;
    const next = (quarterTurns + step + 4) % 4;
    try {
        $('preview').src = renderPhoto(cameraFrame.frame, next, photoStamp, cameraFrame.author);
        quarterTurns = next;
        photoChanged = true;
        invalidateExport();
        markDraftDirty();
        $('cameraStatus').textContent = 'Foto ajustada · ' + photoStamp + '. Guarda el cambio.';
    } catch (error) {
        notify('No se pudo girar la foto. ' + error.message);
    }
}
let consulted = false, busy = false, photoReady = false, session = {};
// Convert structured database values into readable report text, never raw JSON.
function value(v, depth = 0) {
    if (v == null || depth > 12) return '';
    if (typeof v === 'string') {
        const t = v.trim();
        if (/^[{\[]/.test(t)) {
            try { return value(JSON.parse(t), depth + 1); } catch { return 'Dato estructurado no legible'; }
        }
        return t;
    }
    if (Array.isArray(v)) return v.map(x => value(x, depth + 1)).filter(Boolean).join(' · ');
    if (typeof v !== 'object') return String(v);
    const labels = {tipo:'Tipo', motivo:'Motivo', descripcion:'Descripción', detalle:'Detalle', hallazgo:'Hallazgo', clasificacion:'Clasificación', lpn:'LPN', gcas:'GCAS', lote:'Lote', unidad:'Unidad', cantidad:'Cantidad', estatus:'Estatus'};
    const ignored = new Set(['origen_registro','auditoria_folio','id','created_at','updated_at']);
    return Object.entries(v).filter(([k]) => !ignored.has(k)).map(([k,x]) => {
        const t = value(x, depth + 1);
        if (!t) return '';
        return (labels[k] || k.replace(/_/g,' ')) + ': ' + t;
    }).filter(Boolean).join(' / ');
}
const operationsLabel = 'ALERTAS ENTREGADAS POR OPERACIONES';
// Executive export: preserve source records; omit technical product metadata.
function incidentSummary(v) {
    if (typeof v === 'string') {
        try { return incidentSummary(JSON.parse(v)); } catch { return v; }
    }
    if (Array.isArray(v)) return [...new Set(v.map(incidentSummary).filter(Boolean))].join(' · ');
    if (!v || typeof v !== 'object') return value(v);
    const entries = Object.entries(v);
    const primary = entries.filter(([k,x]) => /^(motivo|tipo|desviaci[oó]n|hallazgo|clasificaci[oó]n)$/i.test(k) && x);
    const preferred = primary.length ? primary : entries.filter(([k]) => /^(descripcion|descripción)$/i.test(k));
    if (preferred.length) return [...new Set(preferred.map(([,x])=>incidentSummary(x)).filter(Boolean))].join(' · ');
    return Object.entries(v).filter(([k,x])=>x && typeof x === 'object' && !/^(productos?|evidencias?|fotos?)$/i.test(k)).map(([,x])=>incidentSummary(x)).filter(Boolean).join(' · ') || 'Consultar incidencia original';
}
function executiveText(v, limit = 150) {
    let t = String(v ?? '').replace(/\s+/g,' ').trim();
    t = t.replace(/(?:^|[ /·;])(?:LPN|GCAS|SKU|LOTE|ID|CANTIDAD)\s*:\s*[^/·;]+/gi,' ').replace(/\s+/g,' ').trim();
    if (t.length <= limit) return t;
    const cut = t.slice(0,limit-1); const end = cut.lastIndexOf(' ');
    return (end > limit/2 ? cut.slice(0,end) : cut) + '…';
}
function operationsValue() {
    const field = $('operationsDelivered');
    return field.value !== '' && field.validity.valid ? field.value : '—';
}

function cellValue(cell) {
    const field = cell.querySelector('input, select');
    return field ? field.value.trim() : value(cell.textContent.trim());
}
function add(id, values = []) {
    const def = defs.find(x => x[0] === id), tr = $(id).insertRow();
    def[3].forEach((_, i) => {
        const td = tr.insertCell();
        td.textContent = value(values[i]);
        td.dataset.label = def[3][i];
        if ((id === 'stock' && (i === 3 || (i === 2 && isAdmin()))) || (id === 'lot' && (i === 1 || i === 2))) {
            const input = document.createElement('input');
            input.type = 'number';
            input.inputMode = 'decimal';
            input.min = '0';
            input.step = id === 'lot' ? '1' : 'any';
            input.className = 'stock-input';
            input.placeholder = '—';
            input.value = value(values[i]);
            input.setAttribute('aria-label', def[3][i] + ' · ' + value(values[0]));
            td.replaceChildren(input);
        } else if (id === 'lot' && (i === 0 || i === 3)) {
            const select = document.createElement('select');
            const options = i === 0 ? ['C108', 'B777'] : ['Recibo', 'CRyD'];
            for (const option of options) {
                select.add(new Option(option, option));
            }
            select.value = options.find(option => option.toUpperCase() === value(values[i]).toUpperCase()) || options[0];
            td.replaceChildren(select);
        } else {
            td.contentEditable = (manual.has(id) || (id === 'stock' && (i === 3 || isAdmin()))) ? 'true' : 'false';
            if (td.contentEditable === 'true') {
                td.dataset.placeholder = (id === 'stock' && i >= 2) || id === 'lot' ? 'Cantidad' : 'Escribir';
                td.setAttribute('aria-label', def[3][i]);
                td.tabIndex = 0;
            }
        }
        if (id === 'stock' && i >= 2) {
            td.addEventListener('input', () => colorStock(tr));
            colorStock(tr);
        }
    });
    if (manual.has(id)) {
        const td = tr.insertCell();
        td.className = 'edit';
        const b = document.createElement('button');
        b.textContent = '×';
        b.title = 'Eliminar fila';
        b.onclick = () => tr.remove();
        td.append(b);
    }
}
function colorStock(tr) { const td = tr.cells[3]; if (!td)
    return; const s = cellValue(td); td.className = s !== '' && Number.isFinite(Number(s)) ? ((Number(s) === 0 || Number(s) < Number(cellValue(tr.cells[2]))) ? 'low' : 'ok') : ''; }
function setup() {
    for (const [id, side, title, cols, cls] of defs) {
        const sec = document.createElement('section');
        sec.className = (cls || '') + (manual.has(id) || id === 'stock' ? ' manual' : ' automatic');
        const h = document.createElement('h2');
        h.textContent = title;
        const tag = document.createElement("span");
        tag.className = "source";
        tag.textContent = manual.has(id) || id === "stock" ? "Captura manual" : "🔒 Solo lectura";
        h.append(tag);
        sec.append(h);
        const table = document.createElement('table');
        const head = table.createTHead().insertRow();
        for (const c of cols) {
            const th = document.createElement('th');
            th.textContent = c;
            head.append(th);
        }
        if (manual.has(id)) {
            const th = document.createElement('th');
            th.className = 'edit';
            th.style.width = '34px';
            head.append(th);
        }
        const body = table.createTBody();
        body.id = id;
        sec.append(table);
        if (id !== 'stock') {
            const note = document.createElement('p');
            note.className = 'empty-note';
            note.textContent = manual.has(id) ? 'Agrega una fila si aplica.' : 'Pendiente de consultar el turno.';
            sec.append(note);
            new MutationObserver(() => {
                note.hidden = body.rows.length > 0;
            }).observe(body, { childList: true });
        }
        if (manual.has(id)) {
            const b = document.createElement('button');
            b.className = 'edit';
            b.textContent = '+ Agregar fila';
            b.onclick = () => add(id);
            sec.append(b);
        }
        const group = ['coverage','done','zero','pending','reject','repair'].includes(id) ? 'shipping' : id === 'stock' ? 'supplies' : id === 'lot' ? 'lotPanel' : 'receiving';
        if (id === 'alerts') {
            const label = document.createElement('label');
            label.className = 'operations-delivered';
            label.textContent = operationsLabel + ':';
            const input = document.createElement('input');
            input.id = 'operationsDelivered';
            input.type = 'number';
            input.min = '0';
            input.step = '1';
            input.inputMode = 'numeric';
            input.placeholder = '—';
            label.append(input);
            sec.append(label);
        }
        $(group).append(sec);
    }
    $('stock').closest('section').append($('evidence'));
    stock.forEach(r => add('stock', [...r, '']));
    [['C108', '', '', 'RECIBO'], ['C108', '', '', 'CRYD'], ['B777', '', '', 'RECIBO'], ['B777', '', '', 'CRYD']].forEach(r => add('lot', r));
    for (const [k, v] of Object.entries({ 'Analista': session.nombre || localStorage.getItem('usuarioPortal'), 'Fecha': '', 'Cuadrilla': session.cuadrilla, 'Turno': session.turno, 'Área': '' })) {
        const l = document.createElement('label');
        l.textContent = k;
        const span = document.createElement('span');
        span.contentEditable = (isAdmin() && ['Cuadrilla'].includes(k)) ? 'true' : 'false';
        span.dataset.placeholder = 'Escribir ' + k.toLowerCase();
        span.textContent = v || '';
        span.dataset.key = k;
        l.append(span);
        $('meta').append(l);
    }
    const shift = $('shift');
    const initial = String(session.turno || '').trim().toUpperCase().replace(/°/g, '').replace(/º/g, '');
    const match = [...shift.options].find(o => o.value.toUpperCase().replace(/°/g, '') === initial);
    shift.value = match ? match.value : '';
    const syncShift = () => { $('meta').querySelector('[data-key="Turno"]').textContent = shift.value || '—'; };
    shift.addEventListener('change', syncShift);
    syncShift();
    const now = new Date(), from = new Date(now);
    from.setHours(0, 0, 0, 0);
    const local = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    $('start').value = local(from);
    $('end').value = local(now);
    $('meta').querySelector('[data-key="Fecha"]').textContent = local(now).slice(0, 10);
}
let operationalClient;
const db = () => operationalClient ||= window.PortalAuth.operationalClient();
function receiptCodes(row) {
    let codes = row.codigos;
    if (typeof codes === 'string') { try { codes = JSON.parse(codes); } catch { codes = []; } }
    return Array.isArray(codes) ? codes : [];
}
function receiptClassification(row) {
    const classes = [...new Set(receiptCodes(row).map(c=>c?.clasificacion_recibo).filter(v=>['DM','MAQUILADOR','PLANTA'].includes(v)))];
    return classes.length === 1 ? classes[0] : '';
}
function renderReceiptTypes(receipts) {
    const detail = r => [r.cortina,r.sto,r.origen,r.folio];
    const labels = {DM:'DM',MAQUILADOR:'Maquilador',PLANTA:'Planta','':'Sin clasificación'};
    replace('receipt', receipts.map(r=>[...detail(r),labels[receiptClassification(r)]]));
    replace('medical', receipts.filter(r=>receiptClassification(r)==='DM').map(detail));
    replace('maquila', receipts.filter(r=>receiptClassification(r)==='MAQUILADOR').map(detail));
}
async function fetchRows(client, table, col, a, b, columns = '*') {
    let rows = [];
    for (let i = 0;; i += 500) {
        let q = client.from(table).select(columns).order(col, { ascending: true }).range(i, i + 499);
        if (a)
            q = q.gte(col, a);
        if (b)
            q = q.lt(col, b);
        const { data, error } = await q;
        if (error)
            throw Error(table + ': ' + error.message);
        rows.push(...data);
        if (data.length < 500)
            return rows;
    }
}
function replace(id, rows) {
    $(id).replaceChildren();
    rows.forEach(r => add(id, r));
    const note = $(id).closest('section').querySelector('.empty-note');
    if (note) {
        note.textContent = 'Sin registros en el turno';
        note.hidden = rows.length > 0;
    }
}
function req(r) { const p = r.payload || {}, m = p.reqMaestro || {}; return [m.requerimientos, m.aditamentos].filter(Boolean).map(value).join(' · '); }
function ship(r) { const d = r.datos || {}; return [d.cortina, d.ue || d.unidad, d.destino || d.cliente]; }
function findings(r) { return (r.payload?.hallazgos || []).map(h => [h.descripcion, h.clasificacion].filter(Boolean).join(' / ')).join(' · '); }
// Incumplimientos observados durante el turno, incluso en recorridos parciales.
function rejectionRows(rows, start, end, analyst) {
    const result = new Map();
    const norm = v => String(v || '').trim().toUpperCase();
    for (const r of rows) {
        if (norm(r.estado) === 'CANCELADA') continue;
        const p = r.payload || {};
        for (const snap of [...(Array.isArray(p.recorridos) ? p.recorridos : []), {...p, datos:r.datos, auditor:r.auditor, resultado:r.resultado, fecha_cierre:r.fecha_cierre, updated_at:r.updated_at}]) {
            const closure = (snap.datos?.historial_turnos || []).filter(h => h.accion === 'Cierre').at(-1);
            const current = !!snap.updated_at;
            const time = Date.parse(snap.datos?.fin_recorrido || (current ? snap.updated_at : (snap.fecha_cierre || closure?.fecha)));
            const who = norm(current ? snap.auditor : (closure?.nombre || snap.auditor));
            if (!(time >= start && time < end) || (analyst && who !== analyst)) continue;
            const issues = new Set();
            for (const group of ['unidad','embarque','aditamentos']) {
                for (const [label,v] of Object.entries(snap[group] || {})) {
                    if (norm(typeof v === 'string' ? v : v?.respuesta) === 'NO CUMPLE') issues.add(label + (v?.observaciones ? ': '+v.observaciones : ''));
                }
            }
            for (const issue of snap.hallazgos || []) if (norm(issue.clasificacion) === 'CRÍTICO' && issue.descripcion) issues.add(issue.descripcion);
            if (norm(snap.resultado) === 'RECHAZADO' || snap.datos?.estado_unidad === 'RECHAZADA') issues.add(snap.datos?.motivo_rechazo || 'Unidad rechazada');
            if (!issues.size) continue;
            const d = snap.datos || r.datos || {};
            const key = norm(d.ue || d.unidad || r.id) + '|' + norm(d.cortina);
            const entry = result.get(key) || {d, issues:new Set()};
            issues.forEach(x => entry.issues.add(x));
            result.set(key,entry);
        }
    }
    return [...result.values()].map(({d,issues}) => [...ship({datos:d}),d.eco,[...issues].join(' · ')]);
}
// Historical rounds are stored inside payload.recorridos, not as separate audit rows.
function renderRounds(rows, start, end, analyst) {
    const units = new Map();
    const inPeriod = t => t >= start && t < end;
    const norm = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g,' ').toUpperCase();
    analyst = norm(analyst);
    for (const r of rows) {
        const d = {...(r.payload?.datos || {}), ...(r.datos || {})};
        const key = norm(d.ue || d.unidad).replace(/\s+/g, '').replace(/\.0+$/, '').replace(/^0+(?=[A-Z0-9])/, '');
        if (!key || norm(r.estado) === 'CANCELADA') continue;
        const events = new Map();
        const snapshots = Array.isArray(r.payload?.recorridos) ? r.payload.recorridos : [];
        function record(snapshot, fallbackDate, fallbackName) {
            const sd = snapshot.datos || {};
            const history = Array.isArray(sd.historial_turnos) ? sd.historial_turnos : [];
            const closure = history.filter(h => h.accion === 'Cierre' || h.accion === 'Recorrido terminado' || h.accion === 'Cierre definitivo' || h.accion?.startsWith('Unidad rechazada')).at(-1);
            const date = [sd.fin_recorrido, snapshot.fecha_cierre, closure?.fecha, fallbackDate].map(v=>Date.parse(v || '')).find(Number.isFinite);
            const who = norm(sd.auditor_responsable || snapshot.auditor || closure?.nombre || fallbackName);
            if (!Number.isFinite(date)) return;
            const id = sd.recorrido_id || (date + '|' + who + '|' + norm(sd.eco));
            const status = sd.estado_unidad === 'RECHAZADA' ? 'Unidad rechazada' :
                sd.cierre_embarque === 'MANUAL' && sd.resumen_cierre && !/^LIBERADO/.test(sd.resumen_cierre) ? sd.resumen_cierre :
                snapshot.resultado || sd.accion_recorrido || 'Recorrido terminado';
            events.set(id, {id, date, who, load: sd.porcentaje_carga, status, eco:sd.eco});
        }
        snapshots.forEach(x => record(x));
        // A saved round can remain current even after a manual or system shipment closure.
        const explicitEnd = Number.isFinite(Date.parse(d.fin_recorrido || ''));
        const legacyClosed = ['FINALIZADA','CIERRE PARCIAL','CIERRE MANUAL'].includes(norm(r.estado)) && norm(d.cierre_embarque) !== 'SISTEMA';
        if (explicitEnd || legacyClosed) record({...r, datos:d}, legacyClosed ? r.fecha_cierre : null, r.auditor);
        const period = [...events.values()].filter(e => inPeriod(e.date));
        const closedBefore = Date.parse(r.fecha_cierre) < start && (d.cierre_embarque || norm(r.estado) === 'FINALIZADA') && !period.length;
        if (closedBefore) continue;
        const active = period.length || inPeriod(Date.parse(r.created_at)) || inPeriod(Date.parse(r.updated_at)) || (Date.parse(r.created_at) < start && !r.fecha_cierre && Date.parse(r.updated_at) < end);
        if (!active) continue;
        const u = units.get(key) || {row:r, events:new Map()};
        if (Date.parse(r.updated_at) > Date.parse(u.row.updated_at)) u.row = r;
        period.forEach(e => u.events.set(e.id,e));
        units.set(key,u);
    }
    const detail = [], groups = [], zero = [], counts = [0,0,0,0,0];
    let total = 0;
    for (const u of units.values()) {
        const all = [...u.events.values()];
        if (!all.length) zero.push(ship(u.row));
        const own = all.filter(e => !analyst || e.who === analyst).sort((a,b)=>a.date-b.date);
        if (!own.length) continue;
        counts[Math.min(4,own.length)]++;
        total += own.length;
        const d = u.row.datos || {};
        const status = d.cierre_embarque === 'SISTEMA' ? 'Cerrado en sistema' : d.estado_unidad === 'RECHAZADA' ? 'Unidad rechazada' :
            d.cierre_embarque === 'MANUAL' ? u.row.resultado || (!/^LIBERADO/.test(d.resumen_cierre || '') && d.resumen_cierre) || 'Sin dictamen de liberación' : u.row.estado;
        detail.push([...ship(u.row), own.length, own.at(-1).load ?? '—', status]);
        groups.push(own);
    }
    replace('coverage', [['Recorridos finalizados' , total], ['Unidades con 1 recorrido',counts[1]], ['Unidades con 2 recorridos',counts[2]], ['Unidades con 3 recorridos',counts[3]], ['Unidades con 4 o más',counts[4]], ['Sin recorrido registrado (equipo)',zero.length]]);
    replace('done',detail);
    // Keep the numeric value unchanged for the shift total, downloads and saved reports.
    [...$('done').rows].forEach((tr,index)=>{
        const cell = tr.cells[3], events = groups[index], unit = tr.cells[1].textContent;
        const open = document.createElement('button');
        open.type = 'button';
        open.textContent = cell.textContent;
        open.title = 'Ver recorridos de la UE ' + unit;
        open.setAttribute('aria-label',open.title+' ('+events.length+')');
        open.style.cssText='background:transparent;color:inherit;border:1px solid currentColor;min-width:36px;padding:5px 9px;cursor:pointer;border-radius:6px;text-decoration:underline';
        cell.replaceChildren(open);
        open.onclick = ()=>{
            const dlg = document.createElement('dialog');
            dlg.style.cssText='width:min(440px,92vw);max-height:80dvh;overflow:auto;box-sizing:border-box;margin:auto;background:#fff;color:#183956;border:1px solid #9aafc2;border-radius:12px;padding:16px';
            const label = document.createElement('strong');
            label.textContent = 'UE '+unit+' · Recorridos del turno';
            dlg.append(label);
            for (const e of events) {
                const line = document.createElement('div');
                line.style.cssText='border-top:1px solid #d6e1eb;padding:10px 0;margin-top:8px;line-height:1.5';
                const name = document.createElement('b');
                name.textContent = e.who || 'Sin analista';
                const load = e.load==null || e.load==='' ? 'Sin carga registrada' : 'Carga '+e.load+(/%/.test(String(e.load))?'':'%');
                line.append(name,document.createElement('br'),[new Date(e.date).toLocaleString('es-MX'),e.eco&&'Eco '+e.eco,load,e.status].filter(Boolean).join(' · '));
                dlg.append(line);
            }
            const close = document.createElement('button');
            close.type='button';close.textContent='Cerrar';close.onclick=()=>dlg.close();
            close.style.cssText='background:#163959;color:white;min-height:40px;padding:7px 15px;border-radius:7px';
            dlg.append(close);dlg.onclose=()=>dlg.remove();document.body.append(dlg);dlg.showModal();
        };
    });
    replace('zero',zero);
}

async function load() {
    if (busy || exporting)
        return;
    const a = new Date($('start').value), b = new Date($('end').value);
    if (!Number.isFinite(+a) || !Number.isFinite(+b) || a >= b)
        return notify('Revisa el intervalo.');
    busy = true;
    invalidate();
    $('analyst').disabled = true;
    $('start').disabled = true;
    $('end').disabled = true;
    $('load').disabled = true;
    $('status').textContent = 'Consultando…';
    try {
        const c = db(), start = a.toISOString(), end = b.toISOString();
        const [closed, updated, receipts, incidents, alerts] = await Promise.all([
            fetchRows(c, 'auditorias_embarques', 'fecha_cierre', start, end, 'id,estado,datos,payload,auditor,resultado,fecha_cierre,updated_at'),
            fetchRows(c, 'auditorias_embarques', 'created_at', null, end, 'id,estado,datos,payload,auditor,resultado,fecha_cierre,updated_at,created_at'),
            fetchRows(c, 'Auditoria_Recibo', 'created_at', start, end, 'cortina,sto,origen,folio,nombre,created_at,etapa_auditoria,codigos'),
            fetchRows(c, 'incidencias_recibo', 'created_at', start, end, 'cortina,sto,origen,desviaciones,nombre,created_at'),
            fetchRows(c, 'Reportes', 'fecha_hora_evento', $('start').value + ':00', $('end').value + ':00', 'folio,area,hallazgo,nombre,fecha_hora_evento')
        ]);
        const selected = isAdmin() ? $('analyst').value : (session.nombre || localStorage.getItem('usuarioPortal') || '');
        const mine = selected !== '*', name = selected.trim().toUpperCase(), own = r => !mine || String(r.nombre || r.auditor || '').toUpperCase() === name || r.datos?.historial_turnos?.some(h => String(h.nombre).toUpperCase() === name && Date.parse(h.fecha) >= +a && Date.parse(h.fecha) < +b);
        $('meta').querySelector('[data-key=Analista]').textContent = selected === '*' ? 'Todos los analistas' : selected;
        const final = closed.filter(own), open = updated.filter(r => own(r) && Date.parse(r.updated_at) < +b && ['BORRADOR', 'EN PROCESO', 'PENDIENTE DE CONTINUIDAD'].includes(r.estado));
        const rejected = rejectionRows(updated, +a, +b, mine ? name : null);
        const roundRows = new Map(closed.map(r=>[r.id,r]));
        updated.forEach(r=>roundRows.set(r.id,r));
        renderRounds([...roundRows.values()], +a, +b, mine ? name : null);
        replace('pending', open.map(r => [...ship(r), req(r)]));
        replace('reject', rejected);
        replace('repair', [...open, ...final.filter(r => String(r.resultado).toUpperCase() !== 'RECHAZADO')].flatMap(r => (r.payload?.hallazgos || []).filter(h => h.descripcion).map(h => [...ship(r), r.datos?.eco, h.descripcion, h.reparacion === 'SÍ' ? 'REPARACIÓN SOLICITADA' : h.reparacion === 'NO' ? 'NO SOLICITADA' : h.reparacion || 'SIN REGISTRO'])));
        const ownReceipts = receipts.filter(r => own(r) && r.etapa_auditoria === 'TIEMPO_REAL');
        renderReceiptTypes(ownReceipts);
        replace('collapse', ownReceipts.flatMap(r => {
            const codes = receiptCodes(r);
            const matches = codes.filter(c => (c.hallazgos_bloque || []).some(h => /^(colapso(s)?( de (carga|tarima))?|carga colapsada|tarima colapsada)$/i.test(String(h.tipo || '').trim())));
            return matches.length ? [[r.cortina, r.sto, r.origen, 'Registrado · ' + r.folio]] : [];
        }));
        replace('incident', incidents.filter(own).map(r => [r.cortina, r.sto, r.origen, r.desviaciones]));
        [...$('incident').rows].forEach((row,i)=>{ row.cells[3].dataset.executive = incidentSummary(incidents.filter(own)[i].desviaciones); });
        const ar = alerts.filter(own);
        replace('alerts', ar.map(r => [r.folio, r.area, r.hallazgo]));
        const ops = ar.filter(r => String(r.area).toUpperCase() === 'OPERACIONES').length, qa = ar.filter(r => String(r.area).toUpperCase() === 'CALIDAD').length;
        replace('totals', [[ops, qa, ar.length - ops - qa, ar.length, '—']]);
        consulted = true;
        $('status').textContent = 'Consulta completa. Los bloques automáticos son de solo lectura. Completa los campos manuales que correspondan al área.';
    }
    catch (e) {
        $('status').textContent = 'Consulta incompleta: ' + e.message + '\nConsulta pendiente de completar.';
    }
    finally {
        busy = false;
        $('analyst').disabled = false;
        $('start').disabled = false;
        $('end').disabled = false;
        $('load').disabled = false;
    }
}
const areaValue = () => $('workArea').value;
const includesStock = () => ['RECIBO', 'AMBAS'].includes(areaValue());
const shippingIds = new Set(['coverage', 'done', 'zero', 'pending', 'reject', 'repair']);
const receivingIds = new Set(['receipt', 'incident', 'collapse', 'medical', 'maquila']);
function includeBlock(id) {
    if (id === 'stock') return includesStock();
    if (shippingIds.has(id)) return areaValue() !== 'RECIBO';
    if (receivingIds.has(id)) return areaValue() !== 'EMBARQUE';
    return true;
}
function applyArea() {
    $('followShippingPanel').hidden = areaValue() === 'RECIBO';
    $('followReceivingPanel').hidden = areaValue() === 'EMBARQUE';
    $('supplies').hidden = !includesStock();
    $('evidence').hidden = !includesStock();
    $('shipping').hidden = areaValue() === 'RECIBO';
    $('shipping').parentElement.hidden = $('shipping').hidden;
    document.querySelector('#app .columns').classList.toggle('single-area', areaValue() === 'RECIBO');
    for (const id of receivingIds) $(id).closest('section').hidden = !includeBlock(id);
    for (const id of [...shippingIds, ...receivingIds]) {
        const kpi = $('kpi-' + id);
        if (kpi) kpi.closest('.summary-card').hidden = !includeBlock(id);
    }
    $('supplies').parentElement.style.gridTemplateColumns = includesStock() ? '' : '1fr';
    $('meta').querySelector('[data-key="Área"]').textContent = areaValue() || '—';
}
function ready(kind) {
    if (isAdmin()) return true;
    if (!$('shift').value) { notify('Selecciona el turno.'); $('shift').focus(); return false; }
    if (!$('operationsDelivered').validity.valid) { notify('Ingresa una cantidad entera no negativa de alertas entregadas.'); return false; }
    if (!areaValue()) {
        notify("Selecciona el área de trabajo.");
        return false;
    }
    if (!consulted || busy) {
    notify('Consulta primero el turno completo.');
    return false;
}
if (!includesStock()) return true;
if ($('stock').rows.length !== stock.length) { notify('No se cargó el inventario completo. Recarga el módulo antes de exportar.'); return false; }
if (!photoReady || !$('preview').getAttribute('src')) {
    applyArea();
    $('evidence').scrollIntoView({block:'center'});
    notify('Captura una foto de insumos con la cámara.');
    return false;
} for (const tr of $('stock').rows) {
    const s = cellValue(tr.cells[3]);
    if (!s || !Number.isFinite(Number(s)) || Number(s) < 0) {
        applyArea();
        tr.scrollIntoView({block:'center'});
        tr.cells[3].querySelector('input').focus();
        notify('Completa todos los stocks con números no negativos.');
        return false;
    }
} return true; }
function isPreliminary() {
    return !consulted || busy || !photoReady || [...$('stock').rows].some(r => !cellValue(r.cells[3]) || !Number.isFinite(Number(cellValue(r.cells[3]))) || Number(cellValue(r.cells[3])) < 0);
}
function invalidate() {
    invalidateExport();
    consulted = false;
    for (const [id] of defs) {
        if (!manual.has(id) && id !== 'stock') {
            replace(id, []);
            $(id).closest('section').querySelector('.empty-note').textContent = 'Pendiente de consultar el turno.';
        }
    }
    if (isAdmin()) $('meta').querySelector('[data-key=Analista]').textContent = $('analyst').value === '*' ? 'Todos los analistas' : $('analyst').value;
    $('meta').querySelector('[data-key=Fecha]').textContent = $('start').value.slice(0,10);
}
// Fixed-page executive report: counts cover every row; detail is explicitly limited.
function executiveRows(id) {
    const cols = defs.find(d => d[0] === id)[3];
    return [...$(id).rows].map(r => [...r.cells].slice(0, cols.length).map(c => c.dataset.executive || cellValue(c)));
}
function compactDetail(id, rows) {
    const indexes = {reject:[0,1,4],repair:[0,1,4,5],pending:[0,1,3],incident:[0,1,3],collapse:[0,1,3],alerts:[0,2],medical:[0,1,3],maquila:[0,1,3],zero:[0,1,2]};
    return rows.map(r => (indexes[id] || [0,1,2]).map(i => executiveText(r[i], i === 0 ? 24 : 65)).filter(Boolean).join(' | '));
}
async function capture() {
    if (photoReady && includesStock() && $('preview').decode) await $('preview').decode();
    const root = document.createElement('div');
    root.style.cssText = 'position:absolute;left:-10000px;top:0;width:816px;padding:26px;box-sizing:border-box;background:white;color:#172536;font:11px Arial,sans-serif;';
    const el = (tag, parent, text, css = '') => {
        const node = document.createElement(tag);
        node.style.cssText = css;
        if (text != null) node.textContent = text;
        parent.appendChild(node);
        return node;
    };
    const date = v => v ? v.replace('T', ' ').replace(/^(\d{4})-(\d{2})-(\d{2})/, '$3/$2/$1') : '—';
    const header = el('div', root, null, 'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;');
    el('div', header, 'BUSINESS USE · SISTEMA DE GESTIÓN DE CALIDAD', 'font-size:10px;color:#536171;');
    const logo = el('img', header, null, 'width:112px;height:auto;');
    logo.src = $('pdfLogo').src;
    el('div', root, 'CIERRE DE TURNO', 'background:#ffcc00;text-align:center;font-weight:bold;font-size:18px;padding:7px;');
    el('div', root, 'Periodo: '+date($('start').value)+' a '+date($('end').value)+'  |  Generado por: '+(session.nombre || localStorage.getItem('usuarioPortal') || ''), 'padding:7px 0;font-size:10px;');
    el('div', root, 'Resumen operativo · detalle completo en los registros de origen.', 'font-size:9px;color:#536171;margin-bottom:4px;');
    const meta = el('div', root, null, 'display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-bottom:9px;');
    for (const field of $('meta').querySelectorAll('[data-key]')) {
        const cell = el('div', meta, null, 'background:#edf1f5;padding:5px;');
        el('div', cell, field.dataset.key, 'font-size:9px;color:#526170;');
        el('div', cell, field.textContent.trim() || '—', 'font-weight:bold;overflow-wrap:anywhere;');
    }
    const blocks = [];
    const pages = [];
    const headerNodes = [...root.children];
    function section(id, parent, subset = null, continuation = false) {
        if (!includeBlock(id)) return;
        const [, , title, cols] = defs.find(d => d[0] === id);
        const box = el('div', parent, null, 'margin-bottom:6px;min-width:0;');
        el('div', box, title + (continuation ? ' · continuación' : ''), 'background:#ffcc00;padding:4px 5px;font-weight:bold;');
        if (id === 'alerts') el('div', box, operationsLabel + ': ' + operationsValue(), 'padding:5px;border:1px solid #cbd3dc;color:#172b40;font-weight:bold;');
        const rows = subset || [...$(id).rows].map(r => [...r.cells].slice(0, cols.length).map(c => cellValue(c)));
        if (!rows.length) {
            el('div', box, !consulted && !manual.has(id) && id !== 'stock' ? 'Pendiente de consulta' : 'Sin registros', 'padding:4px 5px;background:#f2f4f6;color:#536171;');
            return;
        }
        const table = el('table', box, null, 'width:100%;border-collapse:collapse;table-layout:fixed;font-size:10px;line-height:1.2;');
        const ratios = {reject:[12,15,18,10,45],repair:[11,14,16,9,38,12],done:[12,16,28,12,13,19],stock:[28,38,17,17],lot:[23,24,24,29],alerts:[27,19,54],receipt:[15,29,34,22],incident:[13,23,19,45]};
        const group = el('colgroup', table);
        for (const w of ratios[id] || cols.map(() => 100/cols.length)) el('col', group, null, 'width:'+w+'%;');
        for (const [index, values] of [cols,...rows].entries()) {
            const tr = el('tr', table);
            values.forEach((v,i) => {
                let bg = index === 0 ? '#e8edf2' : '#fff';
                if (index && id === 'stock' && i === 3 && v !== '' && Number.isFinite(Number(v))) {
                    bg = Number(v) === 0 || (values[2] !== '' && Number(v) < Number(values[2])) ? '#ffc7ce' : '#c6efce';
                }
                el(index ? 'td' : 'th', tr, v || '—', 'border:1px solid #cbd3dc;padding:3px 4px;text-align:left;vertical-align:top;overflow-wrap:anywhere;color:#172b40;background:'+bg+';');
            });
        }
        if (id === 'stock') {
            const evidence = el('div', box, null, 'padding:5px;border:1px solid #cbd3dc;');
            el('div', evidence, 'Evidencia de insumos', 'font-weight:bold;margin-bottom:4px;');
            if (photoReady) {
                const img = el('img', evidence, null, 'display:block;margin:0 auto;');
                const source = $('preview');
                const ratio = Math.min(1, 740 / (source.naturalWidth || 740), 320 / (source.naturalHeight || 320));
                img.style.width = Math.round((source.naturalWidth || 740)*ratio)+'px';
                img.style.height = Math.round((source.naturalHeight || 320)*ratio)+'px';
                img.src = source.src;
                el('div', evidence, 'Capturada: ' + photoStamp, 'font-size:11px;margin-top:4px;');
            } else {
                el('div', evidence, 'No capturada', 'color:#536171;');
            }
        }
    }
    const makePage = (title) => {
        const page = root.cloneNode(false);
        page.style.height = '1056px';
        page.style.overflow = 'hidden';
        page.style.paddingBottom = '38px';
        headerNodes.forEach(n => page.appendChild(n.cloneNode(true)));
        page.children[1].textContent = title;
        document.body.appendChild(page);
        pages.push(page);
        return page;
    };
    const fits = page => page.lastElementChild.getBoundingClientRect().bottom <= page.getBoundingClientRect().top + 1018;
    function summaryPage(title, ids, followupId) {
        let page = makePage(title);
        // Export only the requested columns, with continuation pages rather than lost units.
        function tableBlock(label, cols, rows) {
            if (!rows.length) return;
            let box, table;
            function begin(continued) {
                box = el('div',page,null,'margin-bottom:5px;');
                el('div',box,label+(continued?' · continuación':''),'background:#ffcc00;padding:3px 5px;font-weight:bold;');
                table=el('table',box,null,'width:100%;border-collapse:collapse;table-layout:fixed;font-size:10px;line-height:1.15;');
                row(cols,true);
            }
            function row(values, head=false) {
                const tr=el('tr',table);
                values.forEach(v=>el(head?'th':'td',tr,v === '' ? '—' : String(v),'border:1px solid #cbd3dc;padding:2px 4px;text-align:left;overflow-wrap:anywhere;background:'+(head?'#e8edf2':'#fff')+';'));
                return tr;
            }
            begin(false);
            for (const values of rows) {
                let tr=row(values);
                if (!fits(page)) {
                    tr.remove();
                    if(table.rows.length===1) box.remove();
                    page=makePage(title); begin(true); tr=row(values);
                    if(!fits(page)) throw Error('Un registro individual excede la hoja.');
                }
            }
        }
        const rows = id => executiveRows(id);
        if(ids.includes('coverage')) {
            tableBlock('Resumen de recorridos',['Indicador','Cantidad'],rows('coverage'));
            tableBlock('Recorridos por unidad',defs.find(d=>d[0]==='done')[3],rows('done'));
        }
        if(ids.includes('alerts')) {
            const alerts=rows('alerts');
            tableBlock('Resumen de alertas',['Indicador','Cantidad'],[['Alertas del turno',consulted?alerts.length:'Sin consulta'],['Alertas entregadas por Operaciones',operationsValue()]]);
            const modes=new Map();
            for(const r of alerts) {
                const label=String(r[2]||'Sin hallazgo registrado').trim().replace(/\s+/g,' ').toUpperCase();
                modes.set(label,(modes.get(label)||0)+1);
            }
            tableBlock('Alertas de calidad · Top 3 modos de falla',['Modo de falla','Eventos'],[...modes].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,3).map(([k,v])=>[executiveText(k,150),v]));
        }
        for(const id of ['reject','repair']) if(ids.includes(id)) {
            const unique=new Map();
            for(const r of rows(id)) { const v=r.slice(0,4); unique.set(JSON.stringify(v),v); }
            tableBlock(defs.find(d=>d[0]===id)[2],['Cortina','UE','Destino / cliente','ECO'],[...unique.values()]);
        }
        if(ids.includes('lot')) tableBlock('Mantenimiento de lote',['Planta','Creación','Cambio','Área'],rows('lot').filter(r=>[r[1],r[2]].some(v=>v!==''&&v!=='—')));
        if(ids.includes('receipt') && includeBlock('receipt')) {
            tableBlock('Recibos auditados',['Cortina','STO','Origen','Folio','Clasificación'],rows('receipt'));
            const receipts=rows('receipt'), count=type=>receipts.filter(r=>r[4]===type).length;
            tableBlock('Clasificación de recibos',['Tipo','Cantidad'],[
                ['Dispositivos médicos (DM)',consulted?count('DM'):'Sin consulta'],
                ['Maquilados',consulted?count('Maquilador'):'Sin consulta'],
                ['Planta',consulted?count('Planta'):'Sin consulta'],
                ...(consulted&&count('Sin clasificación')?[['Sin clasificación (histórico)',count('Sin clasificación')]]:[])
            ]);
        }
        if(ids.includes('incident') && includeBlock('incident')) tableBlock('Incidencias en recibo',['Cortina','STO','Origen','Desviación'],rows('incident').map(r=>[...r.slice(0,3),executiveText(r[3],140)]));
        for(const id of ['done','pending','collapse']) if(ids.includes(id)&&includeBlock(id)&&rows(id).length) {
            tableBlock(defs.find(d=>d[0]===id)[2],['Indicador','Cantidad'],[['Registros',rows(id).length]]);
        }
        if(followupId) {
            const comment=$(followupId).value.trim();
            const lines = comment.split(/\r?\n/).flatMap(line => line.match(/.{1,300}/gu) || []).filter(line => line.trim());
            if(lines.length) tableBlock('Seguimientos puntuales',['Seguimiento'],lines.map(line=>[line]));
        }
    }
    try {
        const shipping=['coverage','pending','reject','repair'];
        const quality=['totals','alerts','lot'];
        if(areaValue()!=='RECIBO') summaryPage('CIERRE DE TURNO · EMBARQUES',areaValue()==='EMBARQUE'?[...shipping,...quality]:shipping,'followShipping');
        if(areaValue()!=='EMBARQUE') summaryPage('CIERRE DE TURNO · RECIBO',['receipt','incident','collapse',...quality],'followReceiving');
        if(includesStock()) section('stock',makePage('CIERRE DE TURNO · INSUMOS'));
        const output = [];
        for (const [i,p] of pages.entries()) {
            await Promise.all([...p.querySelectorAll('img')].map(img => img.decode ? img.decode() : Promise.resolve()));
            if (!fits(p)) throw Error('El resumen excede la plantilla; revisa los datos de encabezado.');
            el('div',p,`${i+1} / ${pages.length}`,'position:absolute;bottom:9px;right:26px;font-size:10px;');
            // Render one page at a time and release its pixel buffer immediately.
            // Keep the actual PNG bytes for both export formats, not a stack of canvases.
            const scale = window.matchMedia('(max-width: 768px), (pointer: coarse)').matches ? 1.5 : 2;
            const canvas = await html2canvas(p,{
                scale,backgroundColor:'#ffffff',windowWidth:1000,width:816,height:1056,
                onclone: cloned => {
                    // The report page is a body sibling of #app, not part of it.
                    // Avoid decoding all the original form's evidence and previews again.
                    cloned.getElementById('app')?.remove();
                }
            });
            try {
                const blob = await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('No se pudo crear PNG')),'image/png'));
                output.push({blob, stock:p.children[1].textContent.includes('INSUMOS')});
            } finally {
                canvas.width = canvas.height = 0;
            }
        }
        return output;
    } finally { pages.forEach(p=>p.remove()); }
}
function save(blob, name) {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name;
    // Downloads must never navigate or submit the live report.
    document.body.append(a);
    a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
}
const filename = () => 'Cierre-turno-' + $('start').value.replace(/:/g, '-');
let imageUrls = [];
let exporting = false, renderedPages = null, exportRevision = 0;

function clearImages() {
    // Only discard previews. Manual and automatic report data stay intact,
    // and the already-rendered pages are still available for a PDF.
    imageUrls.forEach(url=>URL.revokeObjectURL(url));
    imageUrls = [];
    $('imagePages').replaceChildren();
    $('imagePages').hidden = true;
    $('imagePreviewActions').hidden = true;
    $('clearImages').disabled = true;
}
function invalidateExport() {
    exportRevision++;
    renderedPages = null;
    clearImages();
    clearExportCheckpoint();
}
function setExportBusy(value) {
    exporting = value;
    $('load').closest('.panel').inert = value;
    $('report').inert = value;
    $('draftPanel').inert = value;
    $('finishPanel').inert = value;
    $('pdf').disabled = $('png').disabled = $('pdfFromImages').disabled = value;
    $('clearImages').disabled = value || $('imagePages').hidden;
}
async function output(kind) {
    if (exporting || busy || cloudBusy || !ready(kind)) return;
    setExportBusy(true);
    try {
        // Only an emergency, same-tab recovery point. It does not sync,
        // finalize, replace, or extend the lifetime of the saved cloud draft.
        await Promise.race([
            saveExportCheckpoint().catch(()=>false),
            new Promise(resolve=>setTimeout(()=>resolve(false),2000))
        ]);
        const revision = exportRevision;
        const pages = renderedPages || await capture();
        if (revision !== exportRevision) throw Error('El cierre cambió durante la exportación. Intenta de nuevo.');
        renderedPages = pages;
        if (kind === 'pdf') {
            await generatePdf(pages);
            notify('PDF generado. Tu cierre sigue abierto; puedes generar imágenes también.','success');
            return;
        }
        const panel = $('imagePages');
        clearImages(); panel.hidden = false;
        $('imagePreviewActions').hidden = false;
        for (const [i,page] of pages.entries()) {
            const blob = page.blob;
            const name = filename() + (page.stock ? '-Insumos' : '-Pagina-'+(i+1)) + '.png';
            const card = document.createElement('div'); card.style.cssText='width:100%;max-width:340px;min-width:0;';
            const img = document.createElement('img'); img.loading='lazy'; img.decoding='async'; img.src=URL.createObjectURL(blob); imageUrls.push(img.src); img.alt=name; img.style.cssText='width:100%;display:block;';
            const label = document.createElement('p'); label.textContent=page.stock?'Insumos':'Página '+(i+1);
            const copy = document.createElement('button'); copy.type='button'; copy.textContent='Copiar imagen'; copy.onclick=async()=>{try { if (!navigator.clipboard?.write || !window.ClipboardItem) throw Error('No compatible'); await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]); notify('Imagen copiada. Pégala antes de copiar otra.','success'); } catch(e) {notify('No se pudo copiar. Descarga esta imagen.');}};
            const download = document.createElement('button'); download.type='button'; download.textContent='Descargar'; download.onclick=()=>save(blob,name);
            card.append(label,img,copy,download); panel.append(card);
        }
        $('imagePreviewActions').scrollIntoView({block:'start'});
        notify('Imágenes listas. Tu cierre sigue abierto; también puedes generar el PDF.','success');
    } catch(e) {
        notify('No se pudo exportar: '+e.message+'. Tu captura no se eliminó.');
    } finally { setExportBusy(false); }
}
(async () => {
    await PortalAuth.check();
    if (!PortalAuth.canAccess('cierre-turno.html')) {
        location.replace('index.html');
        return;
    }
    PortalAuth.watch();
    try {
        session = JSON.parse(localStorage.getItem('sesionActiva') || '{}').datos || {};
    }
    catch { }
    setup();
    $('noticeClose').onclick = () => $('notice').hidden = true;
    if (isAdmin()) {
        $('userFilter').hidden = false;
        const self = session.nombre || localStorage.getItem('usuarioPortal') || '';
        $('analyst').add(new Option(self + ' (Mi usuario)', self));
        for (const name of qaUsers) {
            if (name.toUpperCase() !== self.toUpperCase()) {
                $('analyst').add(new Option(name, name));
            }
        }
        $('analyst').add(new Option('Todos los analistas', '*'));
        $('analyst').value = self;
        $('analyst').onchange = () => { invalidate(); markDraftDirty(); load(); };
    }
    applyArea();
    const syncArea = () => {
        if (!includesStock()) stopCamera();
        applyArea();
    };
    $('workArea').addEventListener('change', syncArea);
    $('workArea').addEventListener('input', syncArea);
    // Returning from downloads or using the browser's back/forward cache
    // must not clear the preview or invalidate any report data.
    window.addEventListener('pageshow', syncArea);
    $('load').onclick = load;
    for (const id of ['start', 'end'])
        $(id).onchange = () => { invalidate(); $('status').textContent = 'Periodo modificado. Consulta nuevamente.'; };
    $('rotateLeft').onclick = () => adjustPhoto(-1);
    $('rotateRight').onclick = () => adjustPhoto(1);
    let cameraAttempt = 0;
    const video = $('video');
    const cameraStatus = $('cameraStatus');
    function stopCamera() {
        cameraAttempt++;
        if (stream) stream.getTracks().forEach(track => track.stop());
        stream = null;
        video.pause();
        video.srcObject = null;
        video.hidden = true;
        $('snap').hidden = true;
        $('snap').disabled = true;
        $('stop').hidden = true;
        $('camera').disabled = false;
        $('photoRotation').hidden = !cameraFrame;
    }
    function updateCaptureButton() {
        $('snap').disabled = !(stream && video.readyState >= 2 && video.videoWidth && video.videoHeight);
    }
    video.addEventListener('loadeddata', updateCaptureButton);
    video.addEventListener('playing', updateCaptureButton);
    video.addEventListener('resize', updateCaptureButton);
    $('camera').onclick = async () => {
        if (!includesStock()) return;
        stopCamera();
        const attempt = cameraAttempt;
        $('camera').disabled = true;
        $('photoRotation').hidden = true;
        $('stop').hidden = false;
        cameraStatus.textContent = 'Solicitando acceso a la cámara…';
        try {
            if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                throw new Error('Abre el portal mediante HTTPS en Safari o Chrome, fuera de otras aplicaciones.');
            }
            let acquired;
            try {
                acquired = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
                    audio: false
                });
            } catch (error) {
                if (!['OverconstrainedError', 'NotFoundError', 'TypeError'].includes(error.name)) throw error;
                if (attempt !== cameraAttempt) return;
                acquired = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
            }
            if (attempt !== cameraAttempt || !includesStock()) {
                acquired.getTracks().forEach(track => track.stop());
                return;
            }
            stream = acquired;
            video.muted = true;
            video.playsInline = true;
            video.hidden = false;
            video.srcObject = stream;
            $('snap').hidden = false;
            cameraStatus.textContent = 'Preparando cámara…';
            let timeout;
            try {
                await Promise.race([
                    video.play(),
                    new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('La cámara tardó demasiado en iniciar. Intenta nuevamente.')), 12000); })
                ]);
            } finally { clearTimeout(timeout); }
            if (attempt !== cameraAttempt) return;
            updateCaptureButton();
            cameraStatus.textContent = 'Encuadra los insumos y pulsa Tomar foto.';
            for (const track of stream.getVideoTracks()) {
                track.addEventListener('ended', () => {
                    if (attempt !== cameraAttempt) return;
                    stopCamera();
                    cameraStatus.textContent = 'La cámara se desconectó. Pulsa Abrir cámara para reintentar.';
                });
            }
        } catch (error) {
            if (attempt !== cameraAttempt) return;
            stopCamera();
            const messages = {
                NotAllowedError: 'Permite el acceso a la cámara en los ajustes del navegador y vuelve a intentar.',
                NotReadableError: 'La cámara está ocupada o no disponible. Cierra otras aplicaciones que la utilicen.',
                NotFoundError: 'No se encontró una cámara disponible.'
            };
            cameraStatus.textContent = messages[error.name] || error.message || 'No se pudo abrir la cámara.';
        }
    };
    $('stop').onclick = () => {
        stopCamera();
        cameraStatus.textContent = photoReady ? 'Fotografía capturada · ' + photoStamp : 'Captura cancelada. Puedes abrir la cámara nuevamente.';
    };
    $('snap').onclick = () => {
        if (!includesStock() || !stream || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
            cameraStatus.textContent = 'La cámara aún no está lista. Espera un momento.';
            return;
        }
        try {
            const c = document.createElement('canvas');
            const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
            c.width = Math.round(video.videoWidth * scale);
            c.height = Math.round(video.videoHeight * scale);
            const ctx = c.getContext('2d');
            ctx.drawImage(video, 0, 0, c.width, c.height);
            const stamp = new Date().toLocaleString('es-MX', { hour12: false });
            const author = session.nombre || localStorage.getItem('usuarioPortal') || '';
            const image = renderPhoto(c, 0, stamp, author);
            cameraFrame = {frame:c, author};
            quarterTurns = 0;
            $('preview').src = image;
            $('preview').hidden = false;
            photoStamp = stamp;
            photoReady = true;
            photoChanged = true;
            invalidateExport();
            markDraftDirty();
            $('camera').textContent = 'Volver a tomar foto';
            stopCamera();
            cameraStatus.textContent = 'Fotografía capturada · ' + photoStamp;
        } catch (error) {
            cameraStatus.textContent = 'No se pudo capturar la foto. Intenta nuevamente. ' + error.message;
        }
    };
    window.addEventListener('pagehide', stopCamera);
    $('pdf').onclick = () => output('pdf');
    $('png').onclick = () => output('png');
    $('clearImages').onclick = clearImages;
    $('pdfFromImages').onclick = () => output('pdf');
    $('backToReport').onclick = () => $('report').scrollIntoView({block:'start'});
    // Recover before making the form editable. Normal startup is unaffected
    // when there is no per-tab recovery marker.
    await recoverExportCheckpoint(stopCamera).catch(()=>{});
    $('app').hidden = false;
    initCloudDrafts(stopCamera);
})();

// Indicadores visuales: no modifican los registros ni las consultas.
function refreshSummary() {
    for (const id of ['done', 'pending', 'receipt', 'incident', 'collapse', 'alerts']) {
        const target = $('kpi-' + id);
        const table = $(id);
        if (target) {
            target.textContent = consulted && !busy && table ? String(id === 'done' ? [...table.rows].reduce((n,r)=>n+Number(cellValue(r.cells[3])),0) : table.rows.length) : '—';
        }
    }
}
const summaryObserver = new MutationObserver(refreshSummary);
summaryObserver.observe($('status'), { childList: true, subtree: true, characterData: true });
$('load').addEventListener('click', () => queueMicrotask(refreshSummary));
for (const id of ['start', 'end']) {
    $(id).addEventListener('change', () => queueMicrotask(refreshSummary));
}

async function generatePdf(pages) {
    const {jsPDF} = window.jspdf;
    const doc = new jsPDF({orientation:'portrait',unit:'mm',format:'letter'});
    for (const [i,page] of pages.entries()) {
        if (i) doc.addPage();
        const bytes = new Uint8Array(await page.blob.arrayBuffer());
        doc.addImage(bytes,'PNG',0,0,doc.internal.pageSize.getWidth(),doc.internal.pageSize.getHeight(),undefined,'FAST');
    }
    doc.save(filename()+'.pdf');
}

// Continuidad QA: credencial de recuperación aleatoria, sin segundo login.
// Admin conserva su sesión autenticada de dashboards; respaldo local solo si falla la nube.
const DRAFT_TABLE = 'smo_cierre_turno';
const PHOTO_BUCKET = 'smo-cierre-insumos';
let cloudClient = null, cloudUser = null, cloudBusy = false, activeDraft = null;
let managedDraft = null;
let draftDirty = false, draftRestoring = false, photoChanged = false, photoPath = null, pendingDraftId = null;
const portalName = () => String(session.nombre || localStorage.getItem('usuarioPortal') || '').trim();
const selectedAnalyst = () => isAdmin() ? $('analyst').value : portalName();
let remoteDraft = null, localDbPromise=null, localReady=false, initializingDraft=true;
let qaRemoteReady=false, transferCode='', legacyDraft=null;
const qaMode=()=>!isAdmin();
const localMode=()=>qaMode()&&!qaRemoteReady;
const qaOwner=()=> 'qa:'+portalName().trim().toUpperCase();
const codeKey=()=> 'smo-cierre-transfer-v1:'+portalName().trim().toUpperCase();
const normalizeCode=v=>String(v||'').trim().toLowerCase().replace(/[\s-]/g,'');
const validCode=v=>/^[0-9a-f]{32}$/.test(v);
function newTransferCode(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');}
function rememberCode(code,expires=Date.now()+4*60*60*1000){
    transferCode=code;
    try{
        if(code)localStorage.setItem(codeKey(),JSON.stringify({code,expires}));
        else localStorage.removeItem(codeKey());
    }catch{}
}
function restoreCode(){
    try{const r=JSON.parse(localStorage.getItem(codeKey())||'null');
        if(r&&r.expires>Date.now()&&validCode(r.code))transferCode=r.code;
        else rememberCode('');
    }catch{transferCode='';}
}
async function qaApi(action,body={}){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),action==='health'?7000:22000);
    try{
        const r=await fetch('https://mefshrfkdtmvfrcpzumi.supabase.co/functions/v1/qa-cierre-avance',{
            method:'POST',headers:{'Content-Type':'application/json',apikey:'sb_publishable_l5ePHIP97cfvmMIKQw9Ilg_7KnK94Ty'},
            body:JSON.stringify({action,analyst:portalName().toUpperCase(),...body}),signal:controller.signal
        });
        const d=await r.json().catch(()=>({}));
        if(!r.ok)throw Error(d.error||'Servicio de avances no disponible.');
        return d;
    }finally{clearTimeout(timer);}
}
function setTransferView(){
    const available=qaMode()&&qaRemoteReady&&transferCode&&remoteDraft?.owner_id===qaOwner()&&!expired(remoteDraft);
    $('transferBox').hidden=!available;
    $('transferCodeView').value=available?transferCode.match(/.{1,8}/g).join('-'):'';
    $('copyTransferCode').disabled=cloudBusy;
    $('transferOpen').disabled=cloudBusy;
}
const localOwner=()=> 'local:'+portalName().toUpperCase();
const draftOwnerId=()=>localMode()?localOwner():qaMode()?qaOwner():(isAdmin()&&managedDraft?managedDraft.owner_id:cloudUser?.id);
const draftAvailable=()=>localMode()?localReady:qaMode()?qaRemoteReady:!!cloudUser;
const draftPlace=()=>localMode()?'en este equipo':'en la nube';
const DRAFT_TTL_MS=4*60*60*1000;
const ownSelection=()=>isAdmin()?(!managedDraft||String(selectedAnalyst()).toUpperCase()===String(managedDraft.analyst).toUpperCase()):selectedAnalyst().trim().toUpperCase()===portalName().toUpperCase();
const expiresAt=row=>Date.parse(row?.updated_at||'')+DRAFT_TTL_MS;
const expired=row=>!!row&&Number.isFinite(expiresAt(row))&&Date.now()>=expiresAt(row);
function formatDraftDate(value) {
    const date=new Date(value);
    return value&&!Number.isNaN(date.getTime())?date.toLocaleString('es-MX',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'Sin fecha';
}
function syncDraftState() {
    const badge=$('draftBadge');
    let label='Nuevo',state='';
    if(cloudBusy||initializingDraft) label='Preparando';
    else if($('draftStatus').dataset.state==='error') {label='Revisar guardado';state='error';}
    else if(draftDirty) {label='Sin guardar';state='dirty';}
    else if(!draftAvailable()) label='Sin guardado';
    else if(expired(activeDraft)) {label='Vencido';state='dirty';}
    else if(activeDraft?.estado==='FINALIZADO') {label='Finalizado';state='saved';}
    else if(activeDraft) {label='En avance';state='saved';}
    else if(remoteDraft&&!expired(remoteDraft)) {label='Avance disponible';state='saved';}
    badge.textContent=label;badge.dataset.state=state;
    const hint=$('recoveryHint'),available=remoteDraft&&!expired(remoteDraft);
    hint.hidden=false;
    hint.textContent=(isAdmin()&&managedDraft)?'Administrando el avance original de '+managedDraft.analyst+'. Se conserva su propietario; usa Nuevo cierre para salir.':(isAdmin()&&selectedAnalyst()!==portalName())?'Esta selección se guardará como copia de administración. Se conserva el avance del analista.':!ownSelection()?'Estás consultando a otro analista. Solo puedes guardar tu propio cierre.':
        available?'Tu avance '+draftPlace()+': '+(remoteDraft.turno?'turno '+remoteDraft.turno+' · ':'')+(remoteDraft.area||'Sin área')+' · vence '+formatDraftDate(expiresAt(remoteDraft)):
        expired(activeDraft)?'El avance venció. Puedes guardar otra vez los datos de esta pantalla.':
        !draftAvailable()?'Puedes consultar y exportar aunque el guardado no esté disponible.':
        localMode()?'Sin conexión a avances en la nube · respaldo en este equipo durante 4 horas.':qaMode()?'Guarda en la nube y recupera desde otro equipo con tu código.':'No hay un avance vigente. Cada guardado dura 4 horas.';
    $('finishHint').textContent=!draftAvailable()?'Puedes generar el PDF o las imágenes sin guardar un avance.':
        !ownSelection()?'Consulta de otro analista: puedes generar PDF o imágenes, pero no guardar su cierre.':
        activeDraft?.estado==='FINALIZADO'&&!draftDirty&&!expired(activeDraft)?'Este cierre ya está finalizado. Puedes generar el PDF o las imágenes.':
        'Finaliza y guarda '+draftPlace()+', o genera directamente el PDF o las imágenes.';
    setTransferView();
}
const draftStatus = (message,state='')=>{
    $('draftStatus').textContent=message;$('draftStatus').dataset.state=state;syncDraftState();
};
function markDraftDirty() {
    if(draftRestoring)return;
    draftDirty=true;
    draftStatus(draftAvailable()?'Guarda el avance para continuar después '+(localMode()?'en este mismo equipo.':'desde otro equipo.'):'Cambios sin guardar. Puedes generar reportes sin guardar un avance.');
    setCloudControls();
}
function setCloudControls() {
    const enabled=draftAvailable()&&!cloudBusy&&!initializingDraft,own=enabled&&ownSelection(),existing=activeDraft&&activeDraft.owner_id===draftOwnerId()&&!expired(activeDraft);
    $('recoverDraft').disabled=!enabled;
    for(const id of ['saveDraft','saveDraftBottom'])$(id).disabled=!own||!!(existing&&!draftDirty);
    $('finishDraft').disabled=!own||!!(existing&&activeDraft.estado==='FINALIZADO'&&!draftDirty);
    $('newDraft').disabled=cloudBusy;
    syncDraftState();
}
function setCloudBusy(value) {
    cloudBusy = value;
    $('load').closest('.panel').inert = value;
    $('report').inert = value;
    document.querySelector('.export-bar').inert = value;
    setCloudControls();
}
// Respaldo local de contingencia: nunca se presenta como guardado remoto.
function openLocalDb() {
    if(localDbPromise)return localDbPromise;
    localDbPromise=new Promise((resolve,reject)=>{
        if(!window.indexedDB){reject(Error('El navegador no permite guardar avances locales.'));return;}
        const req=window.indexedDB.open('SMO_CierreTurno_Local',1);
        req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('avances'))db.createObjectStore('avances',{keyPath:'owner_id'});};
        req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>db.close();resolve(db);};
        req.onerror=()=>reject(req.error||Error('Almacenamiento local no disponible.'));
        req.onblocked=()=>reject(Error('El almacenamiento del navegador está ocupado.'));
    }).catch(e=>{localDbPromise=null;throw e;});
    return localDbPromise;
}
async function localCleanup() {
    const db=await openLocalDb();
    return new Promise((resolve,reject)=>{
        const tx=db.transaction('avances','readwrite'),store=tx.objectStore('avances'),req=store.openCursor();
        req.onsuccess=()=>{const cursor=req.result;if(cursor){if(expired(cursor.value))cursor.delete();cursor.continue();}};
        tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error||Error('No se pudo depurar el avance local.'));
    });
}
async function localRead() {
    const db=await openLocalDb();
    return new Promise((resolve,reject)=>{
        const tx=db.transaction('avances','readwrite'),store=tx.objectStore('avances'),req=store.get(localOwner());
        let row=null;
        req.onsuccess=()=>{row=req.result||null;if(expired(row)){store.delete(localOwner());row=null;}};
        tx.oncomplete=()=>resolve(row);tx.onabort=tx.onerror=()=>reject(tx.error||Error('No se pudo recuperar el avance local.'));
    });
}
async function localWrite(base,fields) {
    const db=await openLocalDb();
    return new Promise((resolve,reject)=>{
        const tx=db.transaction('avances','readwrite'),store=tx.objectStore('avances'),req=store.get(localOwner());
        let row,failure;
        req.onsuccess=()=>{
            const existing=req.result,valid=existing&&!expired(existing)?existing:null;
            if((base&&(!valid||valid.id!==base.id||valid.revision!==base.revision))||(!base&&valid)){
                failure=Error('El avance cambió en otra pestaña. Recupéralo antes de guardar.');tx.abort();return;
            }
            row={...fields,id:valid?.id||crypto.randomUUID(),owner_id:localOwner(),owner_name:portalName(),
               revision:(valid?.revision||0)+1,updated_at:new Date().toISOString()};
            store.put(row);
        };
        tx.oncomplete=()=>resolve(row);tx.onabort=tx.onerror=()=>reject(failure||tx.error||Error('No se pudo guardar en este navegador.'));
    });
}
async function connectCloud() {
    if(qaMode()){
        // No pedir ni reenviar las contraseñas del portal. El servicio usa
        // únicamente una credencial aleatoria para el avance concreto.
        restoreCode();
        // El respaldo anterior no debe retrasar la conexión a la nube.
        const localTask=(async()=>{try{await openLocalDb();localReady=true;await localCleanup();legacyDraft=await localRead();}catch{localReady=false;}})();
        try{
            await qaApi('health');qaRemoteReady=true;
            await refreshOwnDraft();
            draftStatus(remoteDraft?'Tienes un avance en la nube. Pulsa Recuperar avance.':'Listo para guardar tu cierre en la nube.','saved');
            localTask.then(()=>{if(legacyDraft&&!remoteDraft&&!draftDirty&&!activeDraft)draftStatus('Hay un avance anterior en este equipo. Puedes recuperarlo y guardarlo en la nube.','saved');});
        }catch(e){
            qaRemoteReady=false;
            await localTask;
            if(!localReady)throw e;
            await refreshOwnDraft();
            draftStatus('La nube no está disponible. Puedes guardar en este equipo y exportar.','error');
        }
        return;
    }
    cloudUser=null;cloudClient=PortalAuth.analyticsClient();
    const {data,error}=await cloudClient.auth.getSession();
    if(error)throw error;
    if(!data.session)throw Error('Tu sesión administrativa no está disponible.');
    const checked=await cloudClient.auth.getUser();
    if(checked.error)throw checked.error;
    if(checked.data.user?.app_metadata?.portal_role!=='admin')throw Error('No se pudo comprobar la sesión administrativa.');
    cloudUser=checked.data.user;
    await refreshOwnDraft();
    draftStatus(remoteDraft?'Tienes un avance disponible. Pulsa Recuperar avance.':'Listo para iniciar tu cierre.','saved');
}
async function refreshOwnDraft(withPhoto=false) {
    if(localMode()){
        const data=await localRead();
        remoteDraft=data&&data.owner_id===localOwner()&&String(data.analyst||'').toUpperCase()===portalName().toUpperCase()?data:null;
    }else if(qaMode()){
        const response=transferCode?await qaApi('get',{code:transferCode,include_photo:withPhoto}):{row:null};
        const row=response.row;
        remoteDraft=row&&row.owner_id===qaOwner()&&String(row.analyst||'').toUpperCase()===portalName().toUpperCase()&&!expired(row)?row:null;
        if(remoteDraft)rememberCode(transferCode,expiresAt(remoteDraft));
    }else{
        let query=cloudClient.from(DRAFT_TABLE).select('*');
        const managed=isAdmin()&&managedDraft;
        query=managed?query.eq('id',managed.id).eq('owner_id',managed.owner_id):query.eq('owner_id',cloudUser.id).eq('analyst',portalName());
        const {data,error}=await query.maybeSingle();
        if(error)throw error;
        remoteDraft=data&&!expired(data)&&data.owner_id===(managed?managed.owner_id:cloudUser.id)&&String(data.analyst||'').toUpperCase()===String(managed?managed.analyst:portalName()).toUpperCase()?data:null;
    }
    syncDraftState();return remoteDraft;
}
const tableValues = id => [...$(id).rows].map(r=>[...r.cells].slice(0,defs.find(d=>d[0]===id)[3].length).map(cellValue));
function manualSnapshot() {
    return {
        version:1,
        start:$('start').value, end:$('end').value,
        shift:$('shift').value, area:areaValue(), analyst:selectedAnalyst(),
        crew:$('meta').querySelector('[data-key="Cuadrilla"]').textContent.trim(),
        operations:$('operationsDelivered').value,
        lot:tableValues('lot'), stock:tableValues('stock'),
        followShipping:$('followShipping').value, followReceiving:$('followReceiving').value,
        photoStamp:includesStock() && photoReady ? photoStamp : ''
    };
}
function showPhoto(dataUrl,stamp,path) {
    // Los avances ya tienen el sello integrado. No rotar ese sello ni cambiar el autor.
    cameraFrame = null;
    quarterTurns = 0;
    $('photoRotation').hidden = true;
    const img=$('preview');
    if (dataUrl) img.src=dataUrl; else img.removeAttribute('src');
    img.hidden=!dataUrl; photoReady=!!dataUrl; photoStamp=dataUrl?stamp||'':'';
    photoPath=path||null; photoChanged=false;
    $('camera').textContent=dataUrl?'Volver a tomar foto':'Abrir cámara';
    $('cameraStatus').textContent=dataUrl?'Fotografía capturada · '+photoStamp:'Pendiente: toma una fotografía de los insumos.';
}
// Safety net for mobile browsers that reload or discard a tab while exporting.
// Separate from the cloud/local draft; limited to the current browser tab and 4h.
const exportMarkerKey = () => 'smo-cierre-export-v1:'+PortalAuth.role()+':'+portalName().toUpperCase();
function exportMarker() {
    try { return JSON.parse(sessionStorage.getItem(exportMarkerKey())||'null'); } catch { return null; }
}
const hasExportCheckpoint = () => !!exportMarker();
function clearExportCheckpoint() {
    const marker=exportMarker();
    try {sessionStorage.removeItem(exportMarkerKey());} catch {}
    if(marker?.id) openLocalDb().then(db=>{
        const tx=db.transaction('avances','readwrite');
        tx.objectStore('avances').delete(marker.id);
    }).catch(()=>{});
}
async function saveExportCheckpoint() {
    const revision=exportRevision;
    const prior=exportMarker();
    const id=prior?.id || 'export:'+crypto.randomUUID();
    const now=new Date().toISOString();
    // Preserve exact displayed data, including the abbreviated incident descriptions.
    const p=manualSnapshot();
    const automatic=Object.fromEntries(defs.filter(([id])=>!manual.has(id)&&id!=='stock').map(([id])=>[id,[...$(id).rows].map(row=>[...row.cells].map(cell=>({text:cell.textContent,executive:cell.dataset.executive||''})))]));
    const row={
        owner_id:id,updated_at:now,role:PortalAuth.role(),user:portalName().toUpperCase(),
        payload:p,automatic,consulted,status:$('status').textContent,
        photo_data:photoReady?$('preview').getAttribute('src')||'':'',
        photoStamp,photoPath,photoChanged,draftDirty,
        activeDraft:activeDraft?Object.fromEntries(['id','owner_id','revision','updated_at','estado'].map(k=>[k,activeDraft[k]])):null,
        pendingDraftId
    };
    const db=await openLocalDb();
    if(revision!==exportRevision)return false;
    await new Promise((resolve,reject)=>{
        const tx=db.transaction('avances','readwrite');
        tx.objectStore('avances').put(row);
        tx.oncomplete=resolve;
        tx.onerror=tx.onabort=()=>reject(tx.error||Error('No se pudo proteger el cierre.'));
    });
    if(revision!==exportRevision)return false;
    try {sessionStorage.setItem(exportMarkerKey(),JSON.stringify({id,updated_at:now}));return true;}catch{return false;}
}
async function recoverExportCheckpoint(stopCamera) {
    const marker=exportMarker();
    if(!marker||typeof marker.id!=='string'||!marker.id.startsWith('export:'))return;
    if(!Number.isFinite(expiresAt(marker))||expired(marker)){clearExportCheckpoint();return;}
    const row=await Promise.race([
        (async()=>{
            const db=await openLocalDb();
            return new Promise((resolve,reject)=>{
                const req=db.transaction('avances','readonly').objectStore('avances').get(marker.id);
                req.onsuccess=()=>resolve(req.result);
                req.onerror=()=>reject(req.error);
            });
        })(),
        new Promise(resolve=>setTimeout(()=>resolve(null),2000))
    ]);
    if(!row||expired(row)||row.role!==PortalAuth.role()||row.user!==portalName().toUpperCase())return;
    const p=row.payload;
    if(!p||p.version!==1||!Array.isArray(p.stock)||p.stock.length!==stock.length||!Array.isArray(p.lot)||!row.automatic)return;
    if(!isAdmin()&&String(p.analyst||'').toUpperCase()!==portalName().toUpperCase())return;
    draftRestoring=true;
    try {
        stopCamera();
        $('start').value=p.start||''; $('end').value=p.end||'';
        assignOption('shift',p.shift); assignOption('workArea',p.area);
        if(isAdmin())assignOption('analyst',p.analyst);
        const meta=$('meta');
        meta.querySelector('[data-key="Turno"]').textContent=$('shift').value||'—';
        meta.querySelector('[data-key="Fecha"]').textContent=$('start').value.slice(0,10);
        meta.querySelector('[data-key="Cuadrilla"]').textContent=p.crew||'';
        meta.querySelector('[data-key="Analista"]').textContent=p.analyst==='*'?'Todos los analistas':p.analyst||portalName();
        $('operationsDelivered').value=p.operations??'';
        $('followShipping').value=p.followShipping||'';
        $('followReceiving').value=p.followReceiving||'';
        replace('stock',p.stock);replace('lot',p.lot);
        for(const [id] of defs){
            if(manual.has(id)||id==='stock')continue;
            const records=row.automatic[id]||[];
            replace(id,records.map(r=>r.map(c=>c.text)));
            [...$(id).rows].forEach((r,i)=>[...r.cells].forEach((c,j)=>{
                if(records[i]?.[j]?.executive)c.dataset.executive=records[i][j].executive;
            }));
            if(!row.consulted)$(id).closest('section').querySelector('.empty-note').textContent='Pendiente de consultar el turno.';
        }
        showPhoto(row.photo_data||'',row.photoStamp,row.photoPath);
        photoChanged=!!row.photoChanged;activeDraft=row.activeDraft||null;
        pendingDraftId=row.pendingDraftId||null;draftDirty=!!row.draftDirty;
        consulted=!!row.consulted;
        applyArea();
        $('status').textContent=(row.status||'Cierre recuperado.')+' · Captura recuperada en este equipo.';
        refreshSummary();
        notify('Recuperamos tu cierre anterior. Puedes volver a generar PDF o imágenes.','success');
    }finally{draftRestoring=false;}
}

async function readPhoto(path) {
    if (!path) return '';
    const {data,error}=await cloudClient.storage.from(PHOTO_BUCKET).download(path);
    if(error) throw Error('No se pudo recuperar la foto de insumos: '+error.message);
    return new Promise((resolve,reject)=>{
        const r=new FileReader();
        r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('No se pudo leer la foto de insumos.'));
        r.readAsDataURL(data);
    });
}
function assignOption(id,value) {
    const el=$(id), v=String(value||'');
    if(id==='analyst' && v && ![...el.options].some(o=>o.value===v)) el.add(new Option(v,v));
    el.value=v;
}
async function restoreDraft(row, stopCamera) {
    const p=row.payload || {};
    if (p.version!==1 || !Array.isArray(p.stock) || p.stock.length !== stock.length || !Array.isArray(p.lot)) throw Error('El avance tiene un formato incompatible. No se reemplazó el cierre actual.');
    const legacy=qaMode()&&qaRemoteReady&&row.owner_id===localOwner();
    if((row.owner_id!==draftOwnerId()&&!legacy)||(!isAdmin()&&String(p.analyst||'').toUpperCase()!==portalName().toUpperCase()))throw Error('Solo puedes recuperar tu propio avance.');
    let image='',missingPhoto=!!row.photo_missing;
    try {image=qaMode()?(row.photo_data||''):await readPhoto(row.photo_path);}
    catch(e){missingPhoto=true;console.warn('Foto de insumos no recuperada:',e.message);}
    draftRestoring=true;
    try {
        stopCamera();
        $('start').value=p.start||''; $('end').value=p.end||'';
        assignOption('shift',p.shift); assignOption('workArea',p.area);
        if(isAdmin()) assignOption('analyst',p.analyst);
        $('meta').querySelector('[data-key="Cuadrilla"]').textContent=p.crew||'';
        $('meta').querySelector('[data-key="Turno"]').textContent=$('shift').value||'—';
        $('operationsDelivered').value=p.operations??'';
        $('followShipping').value=p.followShipping||'';
        $('followReceiving').value=p.followReceiving||'';
        replace('stock',p.stock); replace('lot',p.lot);
        showPhoto(image,p.photoStamp,missingPhoto?null:row.photo_path);
        activeDraft=row; if(!legacy)remoteDraft=row; pendingDraftId=null;
        applyArea();
        invalidate();
        $('status').textContent='Avance recuperado. Actualizando actividad del turno…';
        if ($('start').value && $('end').value) await load();
        draftDirty=missingPhoto||legacy;
        if(legacy){photoChanged=photoReady;draftStatus('Avance local recuperado. Guárdalo para continuar desde otro equipo.');return;}
        draftStatus((row.estado==='FINALIZADO'?'Cierre finalizado recuperado':'Avance recuperado')+' · '+formatDraftDate(row.updated_at)+(missingPhoto?' · La foto ya no está disponible; debes capturarla nuevamente.':consulted?'':' · Consulta de actividad pendiente.'),missingPhoto?'error':'saved');
        if(missingPhoto)notify('Se recuperaron los datos, pero no la foto de insumos. Captúrala nuevamente.');
    } finally { draftRestoring=false; }
}
async function recoverOwnDraft(stopCamera,candidate='') {
    if(cloudBusy||busy||exporting||!draftAvailable())return;
    if(candidate&&!validCode(candidate)){notify('Pega el código completo de recuperación.');return;}
    setCloudBusy(true);
    draftStatus('Buscando tu avance…');
    try {
        let row=null;
        if(qaMode()&&qaRemoteReady&&candidate){
            const result=await qaApi('get',{code:candidate,include_photo:true});
            row=result.row;
            if(!row||row.owner_id!==qaOwner()||expired(row)){
                draftStatus('El código no corresponde a un avance vigente de tu usuario.','error');
                $('transferRecover').hidden=false;return;
            }
        }else row=await refreshOwnDraft(true);
        if(!row&&qaMode()&&qaRemoteReady&&!candidate&&legacyDraft&&!expired(legacyDraft)){
            if(confirm('Hay un avance anterior guardado en este equipo. ¿Recuperarlo para guardarlo en la nube?'))row=legacyDraft;
        }
        if(!row){
            if(qaMode()&&qaRemoteReady){
                $('transferRecover').hidden=false;$('transferCodeInput').focus();
                draftStatus('Pega el código del avance que guardaste en el otro equipo.');
            }else draftStatus('No tienes un avance vigente. Los avances vencen 4 horas después de guardarlos.');
            return;
        }
        if(draftDirty&&!confirm('Tienes cambios sin guardar. ¿Recuperar tu avance y reemplazar los datos de esta pantalla?')){
            draftStatus('Cambios de esta pantalla sin guardar.');return;
        }
        if(candidate)rememberCode(candidate,expiresAt(row));
        await restoreDraft(row,stopCamera);
        $('transferRecover').hidden=true;$('transferCodeInput').value='';
        $('draftPanel').scrollIntoView({block:'start'});
    }catch(e){draftStatus('No se pudo recuperar: '+e.message,'error');}
    finally{setCloudBusy(false);}
}
function newClosure(stopCamera) {
    if (busy||cloudBusy||exporting) return;
    if (draftDirty&&!confirm('¿Descartar los cambios no guardados de esta pantalla e iniciar otro cierre?')) return;
    draftRestoring=true;
    try {
        stopCamera();
        if(isAdmin()&&managedDraft){managedDraft=null;remoteDraft=null;}
        activeDraft=null; pendingDraftId=null;
        const now=new Date(),from=new Date(now); from.setHours(0,0,0,0);
        const local=d=>new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
        $('start').value=local(from); $('end').value=local(now);
        const initial=String(session.turno||'').trim().toUpperCase().replace(/[°º]/g,'');
        $('shift').value=[...$('shift').options].find(o=>o.value.toUpperCase().replace(/[°º]/g,'')===initial)?.value||'';
        $('meta').querySelector('[data-key="Turno"]').textContent=$('shift').value||'—';
        $('meta').querySelector('[data-key="Cuadrilla"]').textContent=session.cuadrilla||'';
        if(isAdmin()) $('analyst').value=portalName();
        $('workArea').value='';
        $('operationsDelivered').value='';
        $('followShipping').value=''; $('followReceiving').value='';
        replace('stock',stock.map(r=>[...r,'']));
        replace('lot',[['C108','','','Recibo'],['C108','','','CRyD'],['B777','','','Recibo'],['B777','','','CRyD']]);
        showPhoto('','',null);
        invalidate(); applyArea(); draftDirty=false;
        $('status').textContent='Selecciona el intervalo y consulta los registros.';
        draftStatus(remoteDraft&&!expired(remoteDraft)?'Nuevo cierre. Al guardarlo reemplazarás tu avance vigente.':'Selecciona el turno y comienza la captura.');
    } finally { draftRestoring=false;setCloudControls(); }
}
async function persistDraft(finalize,stopCamera) {
    if(!draftAvailable()||cloudBusy||busy||exporting)return;
    if(!ownSelection()){notify(isAdmin()?'Conserva el analista del avance original o inicia un cierre nuevo.':'Solo puedes guardar el cierre de tu propio usuario. Puedes exportar los datos de otros analistas.');return;}
    if(finalize&&!ready('final'))return;
    if(finalize&&!confirm('¿Finalizar y guardar tu cierre '+draftPlace()+'? Podrás recuperarlo durante 4 horas.'))return;
    stopCamera();setCloudBusy(true);draftStatus(finalize?'Finalizando cierre…':'Guardando avance…');
    try {
        const current=await refreshOwnDraft();
        if(isAdmin()&&managedDraft&&!current)throw Error('El avance seleccionado ya no está vigente. Inicia un cierre nuevo; no se creará otro en nombre del analista.');
        let base=null;
        if(current){
            if(activeDraft){
                if(isAdmin()&&current.payload?.analyst!==selectedAnalyst()&&!confirm('¿Reemplazar tu avance de administración por esta selección? El avance del analista se conserva.'))return;
                if(current.id!==activeDraft.id||current.revision!==activeDraft.revision)throw Error('Otro equipo modificó tu avance. Recupéralo antes de guardar nuevamente.');
                base=current;
            }else{
                if(!confirm('Ya tienes un avance vigente. ¿Reemplazarlo por este cierre? Solo se conservará un avance por analista.')){
                    draftStatus('No se reemplazó tu avance guardado.');return;
                }
                base=current;
            }
        }else {
            // Borra únicamente un registro PROPIO vencido antes de crear uno nuevo,
            // aun cuando el cron de limpieza todavía no lo haya alcanzado.
            if(isAdmin()){const {error}=await cloudClient.rpc('smo_cierre_liberar_expirado');if(error)throw error;}
            if(activeDraft){activeDraft=null;pendingDraftId=null;photoPath=null;photoChanged=photoReady;}
        }
        const payload=manualSnapshot();
        if(localMode()){
            const photo=(includesStock()&&photoReady)?$('preview').src:'';
            const result=await localWrite(base,{analyst:payload.analyst,turno:payload.shift,area:payload.area,inicio:payload.start,fin:payload.end,payload,photo_path:null,photo_data:photo,estado:finalize?'FINALIZADO':'BORRADOR'});
            activeDraft=result;remoteDraft=result;pendingDraftId=null;photoPath=null;photoChanged=false;draftDirty=false;
            draftStatus((finalize?'Cierre finalizado':'Avance guardado')+' en este equipo · '+formatDraftDate(result.updated_at),'saved');
            notify(finalize?'Cierre finalizado en este equipo. Ya puedes exportarlo.':'Avance guardado en este equipo durante 4 horas.','success');
            return;
        }
        if(qaMode()){
            // If no valid record exists, create a fresh 128-bit code. A
            // previous expired code never grants access to a new closure.
            if(!base)rememberCode(newTransferCode());
            const reuse=!!(base&&activeDraft?.id===base.id&&photoPath&&!photoChanged&&photoReady&&includesStock());
            const photo=includesStock()&&photoReady&&!reuse?$('preview').src:'';
            const response=await qaApi('save',{code:transferCode,revision:base?.revision??null,
                payload:{...payload,analyst:portalName().toUpperCase()},photo,reuse_photo:reuse,estado:finalize?'FINALIZADO':'BORRADOR'});
            const row=response.row;
            if(!row||row.owner_id!==qaOwner())throw Error('No se confirmó el avance remoto.');
            activeDraft=row;remoteDraft=row;pendingDraftId=null;photoPath=row.photo_path||null;photoChanged=false;draftDirty=false;legacyDraft=null;
            rememberCode(transferCode,expiresAt(row));
            $('transferRecover').hidden=true;
            draftStatus((finalize?'Cierre finalizado':'Avance guardado')+' en la nube · '+formatDraftDate(row.updated_at),'saved');
            notify(finalize?'Cierre finalizado. Ya puedes exportarlo.':'Avance guardado. Copia el código si vas a cambiar de equipo.','success');
            return;
        }
        const ownerId=draftOwnerId(),id=base?.id||(pendingDraftId||=crypto.randomUUID());
        if(isAdmin()&&managedDraft&&base?.photo_path&&!photoReady&&includesStock())throw Error('La foto original no pudo recuperarse. Vuelve a cargarla antes de guardar.');
        let newPath=base&&activeDraft?.id===base.id?photoPath:null;
        if(!includesStock()||!photoReady)newPath=null;
        else if(photoChanged||!newPath){
            // Nombre plano; NO se crean carpetas y nunca se elimina evidencia
            // automáticamente. Solo se sube una foto cuando cambia la captura.
            newPath=ownerId+'_'+id+'_'+crypto.randomUUID()+'.jpg';
            const blob=await(await fetch($('preview').src)).blob();
            const {error}=await cloudClient.storage.from(PHOTO_BUCKET).upload(newPath,blob,{contentType:'image/jpeg',upsert:false});
            if(error)throw Error('No se pudo guardar la foto: '+error.message);
        }
        const fields={analyst:isAdmin()?(managedDraft?managedDraft.analyst:portalName()):payload.analyst,turno:payload.shift,area:payload.area,inicio:payload.start,fin:payload.end,payload,photo_path:newPath,estado:finalize?'FINALIZADO':'BORRADOR'};
        const result=base?
            await cloudClient.from(DRAFT_TABLE).update(fields).eq('id',id).eq('owner_id',ownerId).eq('revision',base.revision).select('*').maybeSingle():
            await cloudClient.from(DRAFT_TABLE).insert({...fields,id,owner_id:ownerId,owner_name:isAdmin()?portalName():cloudUser.app_metadata.analyst_name}).select('*').single();
        if(result.error)throw result.error;
        if(!result.data)throw Error('Tu avance cambió o venció. Recupéralo antes de guardar nuevamente.');
        activeDraft=result.data;remoteDraft=result.data;pendingDraftId=null;
        photoPath=newPath;photoChanged=!!(photoReady&&!newPath);draftDirty=false;
        draftStatus((finalize?'Cierre finalizado':'Avance guardado')+' · '+formatDraftDate(activeDraft.updated_at),'saved');
        notify(finalize?'Cierre finalizado y guardado durante 4 horas.':'Avance guardado durante 4 horas.','success');
    }catch(e){
        draftStatus('No confirmado: '+e.message+'. Los datos siguen en esta pantalla.','error');
        notify('No se confirmó el guardado. Revisa el mensaje antes de salir.');
    }finally{
        if (hasExportCheckpoint()) saveExportCheckpoint().catch(()=>{});
        setCloudBusy(false);
    }
}
function initCloudDrafts(stopCamera) {
    setCloudControls();
    const onChange=e=>{
        if(e.target.closest('#draftPanel')||draftRestoring) return;
        if(e.target.matches('input,select,textarea,[contenteditable=true]')) {
            invalidateExport(); markDraftDirty();
        }
    };
    $('app').addEventListener('input',onChange);
    $('app').addEventListener('change',onChange);
    $('lot').closest('section').addEventListener('click',e=>{
        if(e.target.closest('button')) { invalidateExport(); markDraftDirty(); }
    });
    $('recoverDraft').onclick=()=>recoverOwnDraft(stopCamera);
    $('transferRecover').onsubmit=e=>{e.preventDefault();recoverOwnDraft(stopCamera,normalizeCode($('transferCodeInput').value));};
    $('transferCancel').onclick=()=>{$('transferRecover').hidden=true;$('transferCodeInput').value='';};
    $('copyTransferCode').onclick=async()=>{
        const field=$('transferCodeView');field.focus();field.select();
        try{if(!navigator.clipboard?.writeText)throw Error('No disponible');await navigator.clipboard.writeText(field.value);notify('Código copiado. Guárdalo en privado.','success');}
        catch{let copied=false;try{copied=document.execCommand('copy');}catch{}notify(copied?'Código copiado.':'Mantén presionado el código y selecciona Copiar.',copied?'success':'error');}
    };
    $('newDraft').onclick=()=>newClosure(stopCamera);
    if(isAdmin()){
        const manage=document.createElement('button');manage.type='button';manage.className='draft-secondary';manage.textContent='Administrar avances de todos';
        $('newDraft').parentElement.append(manage);
        manage.onclick=async()=>{
            if(!isAdmin()||cloudBusy||!cloudUser){notify('Conecta Dashboards antes de administrar avances.');return;}
            if(draftDirty&&!confirm('¿Seleccionar otro avance? Los cambios de esta pantalla todavía no están guardados.'))return;
            const d=document.createElement('dialog');d.style.cssText='width:min(680px,92vw);max-height:85vh;overflow:auto;background:#fff;color:#152b44;border:1px solid #bbc7d4;border-radius:10px;padding:20px';
            const close=document.createElement('button');close.textContent='Cerrar';close.onclick=()=>d.close();d.append(close);
            const title=document.createElement('h2');title.textContent='Avances de todos los analistas';d.append(title);
            const msg=document.createElement('p');msg.textContent='Consultando…';d.append(msg);
            document.body.append(d);d.onclose=()=>d.remove();d.showModal();
            try{
                const rows=[];
                for(let n=0;;){
                    const {data,error}=await cloudClient.from(DRAFT_TABLE).select('id,owner_id,analyst,estado,updated_at,revision,turno,area').order('updated_at',{ascending:false}).order('id').range(n,n+499);
                    if(error)throw error;if(!data?.length)break;rows.push(...data);n+=data.length;
                }
                const valid=rows.filter(r=>!expired(r));msg.textContent=valid.length?'Selecciona un avance vigente para editarlo directamente.':'No hay avances vigentes.';
                for(const r of valid){
                    const a=document.createElement('div');a.style.cssText='padding:10px 0;border-bottom:1px solid #ddd';
                    const info=document.createElement('div');info.textContent=[r.analyst,r.turno,r.area,r.estado,formatDraftDate(r.updated_at)].filter(Boolean).join(' · ');a.append(info);
                    const b=document.createElement('button');b.textContent='Abrir y editar';a.append(b);d.append(a);
                    b.onclick=async()=>{
                        if(!isAdmin()||!cloudUser||cloudBusy)return;b.disabled=true;setCloudBusy(true);
                        const previous=managedDraft;
                        try{
                            const {data,error}=await cloudClient.from(DRAFT_TABLE).select('*').eq('id',r.id).eq('owner_id',r.owner_id).eq('revision',r.revision).maybeSingle();
                            if(error)throw error;if(!data||expired(data))throw Error('El avance cambió o venció. Busca nuevamente.');
                            managedDraft=data.owner_id===cloudUser.id?null:{id:data.id,owner_id:data.owner_id,analyst:data.analyst};
                            await restoreDraft(data,stopCamera);d.close();
                        }catch(e){managedDraft=previous;msg.textContent='No se pudo abrir: '+e.message;b.disabled=false;}
                        finally{setCloudBusy(false);}
                    };
                }
            }catch(e){msg.textContent='No se pudo consultar: '+e.message;}
        };
    }
    $('saveDraft').onclick=$('saveDraftBottom').onclick=()=>persistDraft(false,stopCamera);
    $('finishDraft').onclick=()=>persistDraft(true,stopCamera);
    setInterval(()=>{
        if(!cloudBusy)setCloudControls();
        if(qaMode()&&localReady&&!cloudBusy)localCleanup().catch(()=>{});
    },30000);
    window.addEventListener('beforeunload',e=>{if(draftDirty||cloudBusy){e.preventDefault();e.returnValue='';}});
    // La inicialización del almacenamiento no bloquea la consulta ni la
    // exportación. Incluso si el navegador no permite guardar, el cierre funciona.
    connectCloud().catch(e=>{
        if(qaMode()){localReady=false;qaRemoteReady=false;}else cloudUser=null;
        draftStatus('Guardado no disponible: '+e.message+'. Puedes consultar y exportar.','error');
    }).finally(()=>{initializingDraft=false;setCloudControls();});
}
