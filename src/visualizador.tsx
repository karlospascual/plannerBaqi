import React from "react";
import DiaSemana from "./gestiones/day";
import { DatosFormulario } from "./hooks/datosFormulario";
import { getUsuarioFijo } from "./hooks/usuarioFijo";
import "./styles/gestionesStyle.css";
import { obtenerDiasSemanaIso } from "./domain/semanaIso";

type Props = {
  semanaActual: number;
  anioActual: number;
};

const Visualizador: React.FC<Props> = ({ semanaActual, anioActual }) => {
  const diasSemana = obtenerDiasSemanaIso(anioActual, semanaActual);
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
