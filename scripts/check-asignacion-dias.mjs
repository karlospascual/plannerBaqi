// BAQ-233: inspección REST de solo lectura, sin mostrar credenciales ni filas.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split(/\r?\n/)
  .filter(line => /^[A-Za-z_][A-Za-z0-9_]*=/.test(line))
  .map(line => {
    const i = line.indexOf('=');
    return [line.slice(0, i), line.slice(i + 1).trim().replace(/^(['"])(.*)\1$/, '$2')];
  }));
const client = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } });
const calendario = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
let leidas = 0;
let total;
do {
  const { data, error, count } = await client.from('AsignacionObra')
    .select('dias', { count: 'exact' }).range(leidas, leidas + 499);
  if (error) throw new Error(`Consulta REST fallida: ${error.code}`);
  total = count;
  assert.ok(data.length > 0 || leidas === total, 'Paginación incompleta');
  for (const { dias } of data) {
    assert.ok(Array.isArray(dias), 'La API devuelve un valor distinto de array');
    assert.deepEqual(dias, calendario.filter(d => dias.includes(d)), 'Días fuera del contrato canónico');
  }
  leidas += data.length;
} while (leidas < total);
console.log(JSON.stringify({ filasVisibles: leidas, arraysCanonicos: leidas, invalidas: 0 }));
