import React from "react";
import '../styles/gestionesStyle.css';
import AccionBoton from "../components/button";
import { type datosObra } from "../hooks/datosFormulario";
import { FaBuilding, FaMapMarkerAlt, FaCalendarAlt } from "react-icons/fa";

type Props = {
  data: datosObra[];
  onEdit?: (obra: datosObra) => void;
  onDelete?: (obra: datosObra) => void;
};

const getClaseEstado = (estado: string) => {
  switch (estado.toLowerCase()) {
    case "activo":
      return "estado-activo";
    case "pausada":
      return "estado-pausada";
    case "finalizada":
      return "estado-finalizada";
    default:
      return "estado-otro";
  }
};

const GestionObrasBox: React.FC<Props> = ({ data, onEdit, onDelete }) => {
  return (
    <div className="obras-list">
      {data.map((obra) => (
        <div className="obra-box" key={obra.id}>
          <div className="obra-info">
            <div className="header">
                <div className="obra-nombre">
                <FaBuilding style={{ marginRight: 6, color: '#5ba4f1ff' }} />
                {obra.nombre}
                </div>
                <div className="acciones-obras">
                <AccionBoton action="edit" aux={null} onClick={() => onEdit?.(obra)} />
                <AccionBoton action="delete" aux={null} onClick={() => onDelete?.(obra)} />
            </div>
          </div>
           <div className={`estado-tag ${getClaseEstado(obra.estado)}`}>
              {obra.estado}
            </div>
            
            <div className="obra-direccion">
              <FaMapMarkerAlt style={{ marginRight: 4 }} /> {obra.direccion}
            </div>
            {obra.inicio && (
              <div className="obra-fechas">
                <FaCalendarAlt style={{ marginRight: 4 }} /> {obra.inicio.toString().split('T')[0]} 
                {obra.fin && ` - ${obra.fin.toString().split('T')[0]}`}
              </div>
            )}
            {obra.descripcion && <div className="obra-desc">{obra.descripcion}</div>}
          </div>

        
        </div>
      ))}
    </div>
  );
};

export default GestionObrasBox;
