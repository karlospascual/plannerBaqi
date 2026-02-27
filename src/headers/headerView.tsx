import React from "react";
import { DatosFormulario } from "../hooks/datosFormulario";
import { getUsuarioFijo } from "../hooks/usuarioFijo";
import type { datosEmpresa } from "../hooks/datosFormulario";

export const HeaderView: React.FC = () => {
  const { empresa } = DatosFormulario(getUsuarioFijo().empresa_id) as { 
    empresa: datosEmpresa & { telefono?: string } 
  };

  if (!empresa) return null;

  const logoLimpio = empresa.logo?.replace(/^"|"$/g, '');
  console.log("Logo limpio:", logoLimpio);

  return (
    <header className="header-view">
      <div className="empresa-left">
        {logoLimpio && (
          <img
            src={`/${logoLimpio}.png`} 
            alt={empresa.nombre}
            className="empresa-logo"
          />
        )}

        <div className="empresa-info">
          <strong className="empresa-nombre">{empresa.nombre}</strong>
          {empresa.ubicacion && (
            <span className="empresa-ubicacion">📍 {empresa.ubicacion}</span>
          )}
        </div>
      </div>

      {empresa.telefono && (
        <span className="empresa-telefono">📞 {empresa.telefono}</span>
      )}
    </header>
  );
};

export default HeaderView;
