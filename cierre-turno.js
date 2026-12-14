'use strict';
const $ = id => document.getElementById(id);
const defs = [
    ['done', 'left', 'Actividades realizadas embarque', ['Cortina', 'UE', 'Destino / cliente', 'Requerimiento'], 'done'],
    ['pending', 'left', 'Pendientes embarque', ['Cortina', 'UE', 'Destino / cliente', 'Requerimiento'], 'pending'],
    ['reject', 'left', 'Rechazos', ['Cortina', 'UE', 'Destino / cliente', 'ECO', 'Desviación']],
    ['repair', 'left', 'Reparaciones / incidencias', ['Cortina', 'UE', 'Destino / cliente', 'ECO', 'Desviación', 'Estatus']],
    ['stock', 'left', 'Insumos', ['Item', 'Unidad de medida proveedor', 'Punto reorden', 'Stock actual']],
    ['receipt', 'right', 'Recibos auditados', ['Cortina', 'STO', 'Origen', 'Folio'], 'done'],
    ['incident', 'right', 'Incidencias en recibo', ['Cortina', 'STO', 'Origen', 'Desviación']],
    ['collapse', 'right', 'Colapsos', ['Cortina', 'STO', 'Origen', 'Estatus'], 'pending'],
    ['medical', 'right', 'Dispositivos médicos', ['Cortina', 'STO', 'Producto', 'Estatus']],
    ['maquila', 'right', 'Maquilados', ['Cortina', 'STO', 'Origen', 'Estatus']],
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
const manual = new Set(['medical', 'maquila', 'lot']);
let stream = null;
let photoStamp = "";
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
        const group = ['done','pending','reject','repair'].includes(id) ? 'shipping' : ['receipt','incident','collapse','alerts','totals'].includes(id) ? 'receiving' : id === 'stock' ? 'supplies' : id === 'lot' ? 'lotPanel' : 'extra';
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
const db = () => window.supabase.createClient('https://wpitemofrqzjcsetmmim.supabase.co', 'sb_publishable_lHlAJ8Q2lThBAd9oDy69cw_QkSTlJLu');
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
async function load() {
    if (busy)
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
            fetchRows(c, 'auditorias_embarques', 'updated_at', null, end, 'id,estado,datos,payload,auditor,resultado,fecha_cierre,updated_at'),
            fetchRows(c, 'Auditoria_Recibo', 'created_at', start, end, 'cortina,sto,origen,folio,nombre,created_at,etapa_auditoria,codigos'),
            fetchRows(c, 'incidencias_recibo', 'created_at', start, end, 'cortina,sto,origen,desviaciones,nombre,created_at'),
            fetchRows(c, 'Reportes', 'fecha_hora_evento', $('start').value + ':00', $('end').value + ':00', 'folio,area,hallazgo,nombre,fecha_hora_evento')
        ]);
        const selected = isAdmin() ? $('analyst').value : (session.nombre || localStorage.getItem('usuarioPortal') || '');
        const mine = selected !== '*', name = selected.trim().toUpperCase(), own = r => !mine || String(r.nombre || r.auditor || '').toUpperCase() === name || r.datos?.historial_turnos?.some(h => String(h.nombre).toUpperCase() === name && Date.parse(h.fecha) >= +a && Date.parse(h.fecha) < +b);
        $('meta').querySelector('[data-key=Analista]').textContent = selected === '*' ? 'Todos los analistas' : selected;
        const final = closed.filter(own), open = updated.filter(r => own(r) && ['BORRADOR', 'EN PROCESO', 'PENDIENTE DE CONTINUIDAD'].includes(r.estado));
        const rejected = final.filter(r => String(r.resultado).toUpperCase() === 'RECHAZADO');
        replace('done', final.filter(r => r.estado === 'FINALIZADA' && !rejected.includes(r)).map(r => [...ship(r), req(r)]));
        replace('pending', open.map(r => [...ship(r), req(r)]));
        replace('reject', rejected.map(r => [...ship(r), r.datos?.eco, findings(r)]));
        replace('repair', [...open, ...final.filter(r => !rejected.includes(r))].flatMap(r => (r.payload?.hallazgos || []).filter(h => h.descripcion).map(h => [...ship(r), r.datos?.eco, h.descripcion, h.reparacion === 'SÍ' ? 'REPARACIÓN SOLICITADA' : h.reparacion === 'NO' ? 'NO SOLICITADA' : h.reparacion || 'SIN REGISTRO'])));
        replace('receipt', receipts.filter(r => own(r) && r.etapa_auditoria === 'TIEMPO_REAL').map(r => [r.cortina, r.sto, r.origen, r.folio]));
        replace('collapse', receipts.filter(r => own(r) && r.etapa_auditoria === 'TIEMPO_REAL').flatMap(r => {
            const codes = Array.isArray(r.codigos) ? r.codigos : [];
            const matches = codes.filter(c => (c.hallazgos_bloque || []).some(h => /^(colapso(s)?( de (carga|tarima))?|carga colapsada|tarima colapsada)$/i.test(String(h.tipo || '').trim())));
            return matches.length ? [[r.cortina, r.sto, r.origen, 'Registrado · ' + r.folio]] : [];
        }));
        replace('incident', incidents.filter(own).map(r => [r.cortina, r.sto, r.origen, r.desviaciones]));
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
const shippingIds = new Set(['done', 'pending', 'reject', 'repair']);
const receivingIds = new Set(['receipt', 'incident', 'collapse']);
function includeBlock(id) {
    if (id === 'stock') return includesStock();
    if (shippingIds.has(id)) return areaValue() !== 'RECIBO';
    if (receivingIds.has(id)) return areaValue() !== 'EMBARQUE';
    return true;
}
function applyArea() {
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
if (!photoReady) {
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
function reportText() { const meta = [...$('meta').querySelectorAll('[data-key]')].map(e => e.dataset.key + ': ' + e.textContent).join('\n'); return '*CIERRE DE TURNO*\n' + meta + '\nPeriodo: ' + $('start').value + ' — ' + $('end').value + '\n' + defs.filter(([id]) => includeBlock(id)).map(([id, , title, cols]) => '\n*' + title.toUpperCase() + '*\n' + ([...$(id).rows].map(r => [...r.cells].slice(0, cols.length).map((c, i) => cols[i] + ': ' + cellValue(c)).join(' | ')).join('\n') || (!consulted && !manual.has(id) && id !== 'stock' ? 'Pendiente de consulta' : 'Sin registros capturados'))).join('\n') + '\n' + operationsLabel + ': ' + operationsValue() + '\n*Comentarios y seguimientos puntuales*\n' + ($('comments').innerText.trim() || 'Sin comentarios') + (includesStock() ? '\nEvidencia de insumos: ' + (photoReady ? 'capturada · ' + photoStamp : 'no capturada') : ''); }
async function capture() {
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
    const meta = el('div', root, null, 'display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-bottom:9px;');
    for (const field of $('meta').querySelectorAll('[data-key]')) {
        const cell = el('div', meta, null, 'background:#edf1f5;padding:5px;');
        el('div', cell, field.dataset.key, 'font-size:9px;color:#526170;');
        el('div', cell, field.textContent.trim() || '—', 'font-weight:bold;overflow-wrap:anywhere;');
    }
    const blocks = [];
    function section(id, parent) {
        if (!includeBlock(id)) return;
        const [, , title, cols] = defs.find(d => d[0] === id);
        const box = el('div', parent, null, 'margin-bottom:6px;min-width:0;');
        el('div', box, title, 'background:#ffcc00;padding:4px 5px;font-weight:bold;');
        if (id === 'alerts') el('div', box, operationsLabel + ': ' + operationsValue(), 'padding:5px;border:1px solid #cbd3dc;color:#172b40;font-weight:bold;');
        const rows = [...$(id).rows].map(r => [...r.cells].slice(0, cols.length).map(c => cellValue(c)));
        if (!rows.length) {
            el('div', box, !consulted && !manual.has(id) && id !== 'stock' ? 'Pendiente de consulta' : 'Sin registros', 'padding:4px 5px;background:#f2f4f6;color:#536171;');
            return;
        }
        const table = el('table', box, null, 'width:100%;border-collapse:collapse;table-layout:fixed;font-size:10px;line-height:1.2;');
        const ratios = {stock:[28,38,17,17],lot:[23,24,24,29],alerts:[27,19,54],receipt:[15,29,34,22],repair:[13,16,23,11,23,14]};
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
                const img = el('img', evidence, null, 'display:block;width:100%;max-height:220px;object-fit:contain;');
                img.src = $('preview').src;
            } else {
                el('div', evidence, 'No capturada', 'color:#536171;');
            }
        }
    }
    function pair(left,right,ratio='1fr 1fr') {
        left = left.filter(includeBlock);
        right = right.filter(includeBlock);
        if (!left.length && !right.length) return;
        if (!left.length || !right.length) {
            const row = el('div', root);
            [...left, ...right].forEach(id => section(id, row));
            blocks.push(row);
            return;
        }
        const row = el('div', root, null, 'display:grid;grid-template-columns:'+ratio+';gap:8px;align-items:start;');
        const a = el('div',row), b = el('div',row);
        left.forEach(id=>section(id,a)); right.forEach(id=>section(id,b));
        blocks.push(row);
    }
    pair(['done','pending','reject','repair'],['receipt','incident','collapse']);
    pair(['medical','maquila','totals'],['alerts']);
    pair(['lot'],['stock'],'0.85fr 1.15fr');
    const comments = el('div',root,null,'margin-top:2px;');
    el('div',comments,'Comentarios y seguimientos puntuales','background:#ffcc00;padding:4px 5px;font-weight:bold;');
    el('div',comments,$('comments').innerText.trim() || 'Sin comentarios','padding:6px;border:1px solid #cbd3dc;white-space:pre-wrap;overflow-wrap:anywhere;');
    blocks.push(comments);
    document.body.appendChild(root);
    try {
        await Promise.all([...root.querySelectorAll('img')].map(img => typeof img.decode === 'function' ? img.decode() : Promise.resolve()));
        const canvas = await html2canvas(root,{scale:2,backgroundColor:'#ffffff',windowWidth:1000});
        const top = root.getBoundingClientRect().top;
        canvas.reportBreaks = blocks.map(block => Math.round((block.getBoundingClientRect().top-top)*2));
        canvas.reportBreaks.push(canvas.height);
        return canvas;
    } finally {
        root.remove();
    }
}
function save(blob, name) { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 3000); }
const filename = () => 'Cierre-turno-' + $('start').value.replace(/:/g, '-');
async function output(kind) { if (!ready(kind))
    return; try {
    if (kind === 'text') {
        const t = reportText();
        try {
            await navigator.clipboard.writeText(t);
            notify('Texto copiado.', 'success');
        }
        catch {
            $('fallback').hidden = false;
            $('fallback').value = t;
            $('fallback').select();
        }
        return;
    }
    if (kind === 'copy') {
        if (!navigator.clipboard?.write || !window.ClipboardItem)
            throw Error('Portapapeles de imagen no disponible; descarga la imagen.');
        const promise = capture().then(c => new Promise(resolve => c.toBlob(resolve, 'image/png')));
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': promise })]);
        notify('Imagen copiada.', 'success');
        return;
    }
    if (kind === 'pdf') { await generatePdf(); return; }
    const canvas = await capture();
    if (kind === 'png') {
        canvas.toBlob(b => save(b, filename() + '.png'));
        return;
    }

}
catch (e) {
    notify('No se pudo exportar: ' + e.message);
} }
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
        $('analyst').onchange = () => { invalidate(); load(); };
    }
    applyArea();
    const syncArea = () => {
        if (!includesStock()) stopCamera();
        applyArea();
    };
    $('workArea').addEventListener('change', syncArea);
    $('workArea').addEventListener('input', syncArea);
    window.addEventListener('pageshow', syncArea);
    $('app').hidden = false;
    $('load').onclick = load;
    for (const id of ['start', 'end'])
        $(id).onchange = () => { invalidate(); $('status').textContent = 'Periodo modificado. Consulta nuevamente.'; };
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
            const font = Math.max(16, Math.round(c.width / 48));
            ctx.fillStyle = 'rgba(0,0,0,0.78)';
            ctx.fillRect(0, c.height - font * 3.2, c.width, font * 3.2);
            ctx.fillStyle = '#fff';
            ctx.font = font + 'px Arial';
            ctx.fillText('QA | SMO · ' + stamp, font / 2, c.height - font * 1.9, c.width - font);
            ctx.fillText('Capturó: ' + (session.nombre || localStorage.getItem('usuarioPortal') || ''), font / 2, c.height - font * 0.55, c.width - font);
            const image = c.toDataURL('image/jpeg', 0.9);
            if (!image.startsWith('data:image/jpeg')) throw new Error('No se pudo guardar la fotografía.');
            $('preview').src = image;
            $('preview').hidden = false;
            photoStamp = stamp;
            photoReady = true;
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
    $('copyImage').onclick = () => output('copy');
    $('copyText').onclick = () => output('text');
})();

// Indicadores visuales: no modifican los registros ni las consultas.
function refreshSummary() {
    for (const id of ['done', 'pending', 'receipt', 'incident', 'collapse', 'alerts']) {
        const target = $('kpi-' + id);
        const table = $(id);
        if (target) {
            target.textContent = consulted && !busy && table ? String(table.rows.length) : '—';
        }
    }
}
const summaryObserver = new MutationObserver(refreshSummary);
summaryObserver.observe($('status'), { childList: true, subtree: true, characterData: true });
$('load').addEventListener('click', () => queueMicrotask(refreshSummary));
for (const id of ['start', 'end']) {
    $(id).addEventListener('change', () => queueMicrotask(refreshSummary));
}

async function generatePdf() {
    const canvas = await capture();
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({orientation:'portrait',unit:'mm',format:'letter'});
    const width = doc.internal.pageSize.getWidth();
    const height = doc.internal.pageSize.getHeight();
    const pagePixels = Math.floor(canvas.width * height / width);
    // Normal reports use a single portrait page; longer reports retain readable size.
    if (canvas.height <= pagePixels * 1.12) {
        const scale = Math.min(width / canvas.width, height / canvas.height);
        doc.addImage(canvas,'PNG',(width-canvas.width*scale)/2,0,canvas.width*scale,canvas.height*scale);
    } else {
        let start = 0;
        while (start < canvas.height) {
            const limit = Math.min(canvas.height,start+pagePixels);
            const candidates = canvas.reportBreaks.filter(y=>y>start+pagePixels*0.35 && y<=limit);
            const end = limit === canvas.height ? limit : (candidates.at(-1) || limit);
            const page = document.createElement('canvas');
            page.width = canvas.width;
            page.height = end-start;
            page.getContext('2d').drawImage(canvas,0,start,canvas.width,page.height,0,0,canvas.width,page.height);
            if (start) doc.addPage();
            doc.addImage(page,'PNG',0,0,width,page.height*width/canvas.width);
            start=end;
        }
    }
    doc.save(filename()+'.pdf');
}
