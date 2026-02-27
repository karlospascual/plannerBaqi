import React from "react";
import DiaSemana from "./gestiones/day";
import { DatosFormulario } from "./hooks/datosFormulario";
import { getUsuarioFijo } from "./hooks/usuarioFijo";
import "./styles/gestionesStyle.css";

type Props = {
  semanaActual: number;
  anioActual: number;
};

const obtenerFechaLunesSemana = (anio: number, semana: number): Date => {
  const primerJueves = new Date(anio, 0, 4);
  const diaSemana = primerJueves.getDay();
  const diaISO = diaSemana === 0 ? 7 : diaSemana;
  const primerLunes = new Date(primerJueves);
  primerLunes.setDate(primerJueves.getDate() - (diaISO - 1));
  const diasDesdePrimerLunes = (semana - 1) * 7;
  const lunesSemana = new Date(primerLunes);
  lunesSemana.setDate(primerLunes.getDate() + diasDesdePrimerLunes);
  return lunesSemana;
};

const obtenerDiasSemana = (anio: number, semana: number): Date[] => {
  const lunes = obtenerFechaLunesSemana(anio, semana);
  const dias: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const dia = new Date(lunes);
    dia.setDate(lunes.getDate() + i);
    dias.push(dia);
  }
  return dias;
};

const Visualizador: React.FC<Props> = ({ semanaActual, anioActual }) => {
  const diasSemana = obtenerDiasSemana(anioActual, semanaActual);
  const usuario = getUsuarioFijo();
  const { asignaciones, recargarDatos } = DatosFormulario(usuario.empresa_id); 

  return (
    <div>
      <div className="semana-grid">
        {diasSemana.map((dia, i) => (
          <DiaSemana
            key={i}
            diaNombre={dia.toLocaleDateString("es-ES", { weekday: "long" })}
            diaNumero={`${dia.getDate()} ${dia.toLocaleDateString("es-ES", { month: "short" }).toLowerCase()}`}
            semanaActual={semanaActual}
            añoActual={anioActual}
            asignaciones={asignaciones}
            recargarDatos={recargarDatos}
          />
        ))}
      </div>
    </div>
  );
};

export default Visualizador;
