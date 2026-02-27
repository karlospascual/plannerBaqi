import React from "react";
import '../styles/componentsStyle.css';
import AccionBoton from "../components/button";
import type { datosEstado } from "../hooks/datosFormulario";

type Props = {
  data: datosEstado[];
  onEdit?: (key: string) => void;
  onDelete?: (key: string) => void;
};

const GestionEstadosRow: React.FC<Props> = ({ data, onEdit, onDelete }) => {
  return (
    <div className="tabla-estados-wrapper">

      <table className="estado-table">
        <thead>
          <tr>
            <th>Estado</th>
            <th>Valor</th>
            <th>Color</th>
            <th>Descripción</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {data.map(item => (
            <tr key={item.valor}>
              <td>
                <div className="estado-tag" style={{ backgroundColor: item.color }}>
                  {item.etiqueta}
                </div>
              </td>
              <td><span className="valor-type">{item.valor}</span></td>
              <td>
                <div className="color-display">
                  <span className="color-circle" style={{ backgroundColor: item.color }} />
                  <span>{item.color}</span>
                </div>
              </td>
              <td>{item.descripcion || '-'}</td>
              <td className="acciones">
                <AccionBoton action="edit" aux={null} onClick={() => onEdit?.(item.valor)} />
                <AccionBoton action="delete" aux={null} onClick={() => onDelete?.(item.valor)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default GestionEstadosRow;
