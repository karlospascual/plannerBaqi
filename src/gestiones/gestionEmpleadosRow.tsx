import React from "react";
import '../styles/gestionesStyle.css';
import AccionBoton from "../components/button";
import { type datosEmpleado } from "../hooks/datosFormulario";
import { FaBuilding, FaMapMarkerAlt, FaEnvelope, FaPhone, FaUser } from "react-icons/fa";

type Props = {
  data: datosEmpleado[];
  onEdit?: (nombre: string, apellido: string, telefono: string) => void;
  onDelete?: (nombre: string, apellido: string, telefono: string) => void;
};

const GestionEmpleadosRow: React.FC<Props> = ({ data, onEdit, onDelete }) => {
  return (
    <div className="empleados-wrapper">
      <h3 className="seccion-titulo">Empleados ({data.length})</h3>

     {data.map((empleado) => (
        <div 
          className="empleado-fila" 
          key={empleado.id}
          style={{ backgroundColor: empleado.activo === false ? '#ffcccc73' : 'transparent' }}
        >
          <div className="info-principal">
            <strong>
              <span><FaUser style={{ marginRight: 6 , color: '#5ba4f1ff' }} /> {empleado.nombre} {empleado.apellido}</span>
              {empleado.jefe_equipo_id == empleado.id && (
                <span title="Jefe de Equipo" className="icon-corona" role="img" aria-label="corona">
                  ♛
                </span>
              )}
            </strong>

            <div className="estado-botones">   
                  <div className="estado-tag" style={{ backgroundColor: empleado.estado.color }}>
                    {empleado.estado.etiqueta}
                  </div>

              <div className="acciones">
                <AccionBoton
                  action="edit"
                  aux={null}
                  onClick={() => onEdit?.(empleado.nombre, empleado.apellido, empleado.telefono)}
                />
                <AccionBoton
                  action="delete"
                  aux={null}
                  onClick={() => onDelete?.(empleado.nombre, empleado.apellido, empleado.telefono)}
                />
              </div>
            </div>
          </div>
        <div className="info-secundaria">
          {empleado.asignaciones && empleado.asignaciones.length > 0 ? (
            empleado.asignaciones.map((asig) => (
              <div key={asig.id} style={{ marginBottom: 4 }}>
                <span>
                  <FaBuilding style={{ marginRight: 6 }} />
                  {asig.obra?.nombre ?? "Sin obra"}
                </span>
                <span>
                  <FaMapMarkerAlt style={{ marginRight: 6 }} />
                  {asig.obra?.direccion ?? ""}
                </span>
              </div>
            ))
          ) : (
            <span>
              <FaBuilding style={{ marginRight: 6 }} /> Sin obra
            </span>
          )}
          <span><FaEnvelope style={{ marginRight: 6 }} /> {empleado.email}</span>
          <span><FaPhone style={{ marginRight: 6 }} /> {empleado.telefono}</span>
        </div>
        </div>
      ))}
    </div>
  );
};

export default GestionEmpleadosRow;
