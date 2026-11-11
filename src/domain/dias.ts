export const DIAS_SEMANA = [
  "lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo",
] as const;

export type DiaSemana = typeof DIAS_SEMANA[number];

export function esDiaSemana(valor: unknown): valor is DiaSemana {
  return typeof valor === "string" && DIAS_SEMANA.some(dia => dia === valor);
}

// Solo arrays de días válidos; no interpreta representaciones heredadas.
export function diasCanonicos(valor: readonly string[]): DiaSemana[] {
  if (!valor.every(esDiaSemana)) throw new Error("Día de semana inválido");
  return DIAS_SEMANA.filter(dia => valor.includes(dia));
}

export function sonDiasCanonicos(valor: unknown): valor is DiaSemana[] {
  return Array.isArray(valor) && valor.every(esDiaSemana)
    && valor.length === DIAS_SEMANA.filter(dia => valor.includes(dia)).length
    && DIAS_SEMANA.filter(dia => valor.includes(dia)).every((dia, i) => dia === valor[i]);
}
