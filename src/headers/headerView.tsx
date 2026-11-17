import React, { useEffect, useState } from "react";
import { supabase } from "../hooks/usuarioFijo";
import { SelectorEmpresa } from "../components/dropdownEmpresa";
import type { datosEmpresa, datosUsuario } from "../hooks/datosFormulario";

type Props = {
  usuario: datosUsuario;
  onEmpresaChange: (empresaId: string) => void;
};

export const HeaderView: React.FC<Props> = ({ usuario, onEmpresaChange }) => {
  const [empresas, setEmpresas] = useState<datosEmpresa[]>([]);
  const [cargandoEmpresas, setCargandoEmpresas] = useState(true);

  useEffect(() => {
    let active = true;
    setEmpresas([]);
    setCargandoEmpresas(true);

    const cargarEmpresas = async () => {
      let query = supabase
        .from("Empresas")
        .select("id,nombre,logo,ubicacion,telefono,bloqueada")
        .eq("bloqueada", false);

      if (usuario.rol !== "SUPERADMIN") {
        const empresasPermitidas = [...new Set(usuario.permisos)].filter(Boolean);
        if (empresasPermitidas.length === 0) {
          if (active) {
            setEmpresas([]);
            setCargandoEmpresas(false);
          }
          return;
        }
        query = query.in("id", empresasPermitidas);
      }

      const { data, error } = await query;
      if (!active) return;

      if (error) {
        console.error("Error cargando empresas permitidas:", error);
        setEmpresas([]);
      } else {
        setEmpresas(data ?? []);
      }
      setCargandoEmpresas(false);
    };

    void cargarEmpresas();
    return () => {
      active = false;
    };
  }, [usuario.id, usuario.rol, usuario.permisos]);

  const empresa = empresas.find((item) => item.id === usuario.empresa_id);
  const logoLimpio = empresa?.logo?.replace(/^"|"$/g, "");

  return (
    <header className="header-view">
      <div className="empresa-left">
        {logoLimpio && (
          <img
            src={`/${logoLimpio}.png`} 
            alt={empresa?.nombre ?? ""}
            className="empresa-logo"
          />
        )}

        <div className="empresa-info">
          <strong className="empresa-nombre">
            {empresa?.nombre ?? (cargandoEmpresas ? "Cargando empresa…" : "Empresa no disponible")}
          </strong>
          {empresa?.ubicacion && (
            <span className="empresa-ubicacion">📍 {empresa.ubicacion}</span>
          )}
          {empresas.length > 1 && empresa && (
            <div className="empresa-switcher">
              <SelectorEmpresa
                empresas={empresas}
                empresaActiva={empresa}
                onSelect={(seleccionada) => onEmpresaChange(seleccionada.id)}
              />
            </div>
          )}
        </div>
      </div>

      {empresa?.telefono && (
        <span className="empresa-telefono">📞 {empresa.telefono}</span>
      )}
    </header>
  );
};

export default HeaderView;
