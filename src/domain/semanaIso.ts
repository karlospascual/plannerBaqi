export type SemanaIso = { semana: number; anio: number };

/** Devuelve la semana y el año ISO de una fecha local. */
export const obtenerSemanaIso = (fecha: Date): SemanaIso => {
  const jueves = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  jueves.setDate(jueves.getDate() + 3 - ((jueves.getDay() + 6) % 7));
  const anio = jueves.getFullYear();
  const primerJueves = new Date(anio, 0, 4);
  primerJueves.setDate(primerJueves.getDate() + 3 - ((primerJueves.getDay() + 6) % 7));
  const semana = 1 + Math.round((jueves.getTime() - primerJueves.getTime()) / (7 * 24 * 60 * 60 * 1000));
  return { semana, anio };
};

/** Devuelve los siete días de una semana ISO, empezando por el lunes. */
export const obtenerDiasSemanaIso = (anio: number, semana: number): Date[] => {
  const cuatroEnero = new Date(anio, 0, 4);
  const lunesPrimeraSemana = new Date(cuatroEnero);
  lunesPrimeraSemana.setDate(cuatroEnero.getDate() - ((cuatroEnero.getDay() + 6) % 7));
  const lunes = new Date(lunesPrimeraSemana);
  lunes.setDate(lunes.getDate() + (semana - 1) * 7);
  return Array.from({ length: 7 }, (_, indice) => {
    const dia = new Date(lunes);
    dia.setDate(lunes.getDate() + indice);
    return dia;
  });
};
