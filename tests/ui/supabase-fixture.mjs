// Confirmaciones automáticas solo en esta página de pruebas descartables.
window.confirm = () => true;
const estado = { id: 'estado-test', empresa_id: 'empresa-test', valor: 'obra', etiqueta: 'En obra', color: '#123456' };
const empleado = { id: 'empleado-test', nombre: 'Persona', apellido: 'Prueba', estado,
  empresa_id: 'empresa-test', activo: true };
const obra = { id: 'obra-test', nombre: 'Obra de prueba', empresa_id: 'empresa-test' };
const plan = { id: 'plan-test', semana_iso: 44, año: new Date().getFullYear(), empresa_id: 'empresa-test' };
const tables = { Empleados: [empleado], Empresas: [{ id: 'empresa-test', nombre: 'Empresa de prueba' }],
  Obras: [obra], Estados: [estado], Planificaciones: [plan], AsignacionObra: [] };
const operaciones = [];
export const snapshot = () => JSON.stringify({ filas: tables.AsignacionObra, operaciones }, null, 2);
export const getUsuarioFijo = () => ({ id: 'usuario-test', rol: 'ADMIN', empresa_id: 'empresa-test' });

export const supabase = {
  from(table) {
    let method = 'select'; let payload; let single = false;
    const filters = [];
    const builder = {
      select() { return builder; },
      eq(key, value) { filters.push(row => row[key] === value); return builder; },
      neq(key, value) { filters.push(row => row[key] !== value); return builder; },
      single() { single = true; return builder; },
      maybeSingle() { single = true; return builder; },
      insert(value) { method = 'insert'; payload = value; return builder; },
      update(value) { method = 'update'; payload = value; return builder; },
      delete() { method = 'delete'; return builder; },
      then(resolve, reject) {
        try {
          let rows = tables[table].filter(row => filters.every(matches => matches(row)));
          if (method === 'insert') {
            rows = (Array.isArray(payload) ? payload : [payload]).map(row => ({ id: 'asignacion-test', ...row }));
            tables[table].push(...rows);
          } else if (method === 'update') rows.forEach(row => Object.assign(row, payload));
          else if (method === 'delete') tables[table] = tables[table].filter(row => !rows.includes(row));
          if (method !== 'select') {
            operaciones.push({ table, method, payload: payload ?? null });
            window.dispatchEvent(new Event('fixture-change'));
          }
          const data = rows.map(row => table === 'AsignacionObra'
            ? { ...row, empleado, obra, planificacion: plan } : { ...row });
          return Promise.resolve({ data: single ? data[0] ?? null : data, error: null }).then(resolve, reject);
        } catch (error) { return Promise.reject(error).then(resolve, reject); }
      },
    };
    return builder;
  },
};
