import React from "react";
import '../styles/gestionesStyle.css';
import AccionBoton from "../components/button";
import { type datosUsuario, type datosEmpresa } from "../hooks/datosFormulario";
import { FaEnvelope, FaUserShield, FaUser, FaBuilding } from "react-icons/fa";

type Props = {
  data: datosUsuario[];
  empresas?: datosEmpresa[];
  onEdit?: (usuario: datosUsuario) => void;
  onDelete?: (usuario: datosUsuario) => void;
};

const GestionUsuariosRow: React.FC<Props> = ({ data, empresas = [], onEdit, onDelete }) => {
  const obtenerNombreEmpresa = (empresaId: string) => {
    const empresa = empresas.find((e) => e.id === empresaId);
    return empresa?.nombre || empresaId;
  };
  return (
    <div className="empleados-wrapper">
      <h3 className="seccion-titulo">Usuarios ({data.length})</h3>

      {data.map((usuario) => (
        <div 
          className="empleado-fila" 
          key={usuario.id}
        >
          <div className="info-principal">
            <strong>
              <span>
                {usuario.rol === "ADMIN" ? (
                  <FaUserShield style={{ marginRight: 6, color: '#f59e0b' }} />
                ) : (
                  <FaUser style={{ marginRight: 6, color: '#5ba4f1ff' }} />
                )}
                {usuario.email}
              </span>
            </strong>

            <div className="estado-botones">   
              <div className="estado-tag" style={{ 
                backgroundColor: usuario.rol === "ADMIN" ? "#f59e0b" : "#5ba4f1ff",
                color: "white"
              }}>
                {usuario.rol === "ADMIN" ? "Administrador" : "Usuario"}
              </div>

              <div className="acciones">
                <AccionBoton
                  action="edit"
                  aux={null}
                  onClick={() => onEdit?.(usuario)}
                />
                <AccionBoton
                  action="delete"
                  aux={null}
                  onClick={() => onDelete?.(usuario)}
                />
              </div>
            </div>
          </div>
          <div className="info-secundaria">
            <span>
              <FaEnvelope style={{ marginRight: 6 }} /> {usuario.email}
            </span>
            <span>
              <FaBuilding style={{ marginRight: 6 }} /> 
              Empresas: {usuario.permisos?.length || 0}
            </span>
            {usuario.permisos && usuario.permisos.length > 0 && (
              <div style={{ marginTop: 8, fontSize: '0.9em', color: '#666' }}>
                <strong>Acceso a empresas:</strong>
                <ul style={{ margin: '4px 0', paddingLeft: '20px' }}>
                  {usuario.permisos.map((empresaId, idx) => (
                    <li key={idx}>{obtenerNombreEmpresa(empresaId)}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

export default GestionUsuariosRow;
