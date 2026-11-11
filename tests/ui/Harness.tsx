import { useEffect, useState } from 'react';
import DiaSemana from '../../src/gestiones/day';
import { DatosFormulario } from '../../src/hooks/datosFormulario';
import { DIAS_SEMANA } from '../../src/domain/dias';
import { snapshot } from './supabase-fixture.mjs';

export default function Harness() {
  const { asignaciones, recargarDatos } = DatosFormulario('empresa-test');
  const [registro, setRegistro] = useState(snapshot());
  useEffect(() => {
    const listener = () => setRegistro(snapshot());
    window.addEventListener('fixture-change', listener);
    return () => window.removeEventListener('fixture-change', listener);
  }, []);
  return <>
    <style>{'body .semana-grid { height: 240px; } pre { font-size: 11px; white-space: pre-wrap; }'}</style>
    <h1>BAQ-233 · Prueba local con datos en memoria</h1>
    <div className="semana-grid">{DIAS_SEMANA.map((dia, i) => <DiaSemana key={dia}
      diaNombre={dia} diaNumero={String(i + 1)} semanaActual={44}
      añoActual={new Date().getFullYear()} asignaciones={asignaciones} recargarDatos={recargarDatos} />)}</div>
    <h2>Operaciones y días enviados</h2><pre>{registro}</pre>
  </>;
}
