import React from "react";
import { FaBuilding, FaTrash } from "react-icons/fa";
import type { datosAsignaciones, datosEmpleado, datosObra } from "../hooks/datosFormulario";
import "../styles/gestionesStyle.css";
import { getUsuarioFijo } from "../hooks/usuarioFijo";

type Props = {
  empleado: datosEmpleado;
  obras: datosObra[];
  asignacion: datosAsignaciones;
  onDelete?: (nombre: string, apellido: string, telefono: string) => void;
  onDropEmpleado?: (empleadoId: string, jefeId: string) => void;
};

const EmpleadoSimpleRow: React.FC<Props> = ({ empleado, obras, onDelete, asignacion, onDropEmpleado }) => {
  const usuario = getUsuarioFijo();
  const esSoloUser = usuario.rol === "USER";

  const esSubordinado = empleado.jefe_equipo_id && empleado.jefe_equipo_id !== empleado.id;
  
  const estadoColor = empleado.estado?.color || "#999";
  
  // Convertir color hex a rgba para aplicar opacidad
  const hexToRgba = (hex: string, opacity: number) => {
    // Remover el # si existe
    const cleanHex = hex.replace('#', '');
    
    // Manejar formato de 3 dígitos
    const fullHex = cleanHex.length === 3 
      ? cleanHex.split('').map(char => char + char).join('')
      : cleanHex;
    
    const r = parseInt(fullHex.slice(0, 2), 16);
    const g = parseInt(fullHex.slice(2, 4), 16);
    const b = parseInt(fullHex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  };

  const backgroundColor = hexToRgba(estadoColor, 0.25);
  const borderColor = hexToRgba(estadoColor, 0.8);

  return (
    <div
      className={`empleado-simple-row ${esSubordinado ? "subordinado" : ""}`}
      style={{
        backgroundColor: backgroundColor,
        borderTop: `1px solid ${borderColor}`,
        borderRight: `1px solid ${borderColor}`,
        borderBottom: `1px solid ${borderColor}`,
        borderLeft: `4px solid ${borderColor}`,
      }}
      draggable={!esSoloUser}
      onDragStart={(e) => {
        if (esSoloUser) return;
        e.dataTransfer.setData("empleadoId", empleado.id);
      }}
      onDragOver={(e) => !esSoloUser && e.preventDefault()}
      onDrop={(e) => {
        if (esSoloUser) return;
        const draggedId = e.dataTransfer.getData("empleadoId");
        if (draggedId && draggedId !== empleado.id) {
          onDropEmpleado?.(draggedId, empleado.id);
        }
      }}
    >
      <div className="empleado-contenido">
        <div className="empleado-linea-nombre">
          {empleado.nombre} {empleado.apellido}
        </div>
        <div className="empleado-linea-obra">
          <FaBuilding className="icono-edificio" />
          {obras.length > 0 ? obras.map((o) => o.nombre).join(", ") : "Sin obra"}
        </div>
        <div className="empleado-linea-estado">
          <span
            className="empleado-estado"
            style={{ backgroundColor: estadoColor }}
          >
            {empleado.estado?.etiqueta || "Sin estado"}
          </span>
        </div>
        {!esSoloUser && (
          <button
            className="boton-eliminar-pequeño"
            onClick={(e) => {
              e.stopPropagation();
              onDelete?.(empleado.nombre, empleado.apellido, asignacion.id);
            }}
          >
            <FaTrash />
            <span>Eliminar</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default EmpleadoSimpleRow;
