import React, { useCallback, useEffect, useMemo, useState } from "react";
import GestionUsuariosRow from "./gestionUsuariosRow";
import "../styles/gestionesStyle.css";
import { getUsuarioFijo, supabase } from "../hooks/usuarioFijo";
import TextComponent from "../components/text";
import { type datosUsuario, type datosEmpresa } from "../hooks/datosFormulario";

const GestionUsuarios: React.FC = () => {
  const usuarioActual = getUsuarioFijo();
  const esSuperAdmin = usuarioActual?.rol === "SUPERADMIN";
  const empresasPermitidas = useMemo(() => usuarioActual?.permisos || [], [usuarioActual?.permisos]);

  const [usuarios, setUsuarios] = useState<datosUsuario[]>([]);
  const [empresas, setEmpresas] = useState<datosEmpresa[]>([]);
  const [searchTerm, setSearchTerm] = useState("");

  const recargarDatos = useCallback(async () => {
    const { data: usuariosData, error: usuariosError } = await supabase
      .from("Usuarios")
      .select("id,created_at,rol,empresa_id,email,permisos")
      .order("email");

    if (usuariosError) {
      console.error("Error cargando usuarios:", usuariosError);
      alert("Error al cargar usuarios");
    } else {
      // RLS aplica el alcance del usuario en el servidor.
      setUsuarios(usuariosData || []);
    }

    let empresasQuery = supabase.from("Empresas").select("*").order("nombre");
    if (!esSuperAdmin) {
      const ids = empresasPermitidas.length ? empresasPermitidas : [usuarioActual?.empresa_id].filter(Boolean) as string[];
      empresasQuery = empresasQuery.in("id", ids);
    }
    const { data: empresasData, error: empresasError } = await empresasQuery;

    if (empresasError) {
      console.error("Error cargando empresas:", empresasError);
    } else {
      setEmpresas(empresasData || []);
    }
  }, [esSuperAdmin, empresasPermitidas, usuarioActual?.empresa_id]);

  useEffect(() => {
    recargarDatos();
  }, [recargarDatos]);

  const usuariosFiltrados = usuarios.filter(
    (u) =>
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.rol.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalUsuarios = usuarios.length;
  const totalAdmins = usuarios.filter((u) => u.rol === "ADMIN").length;
  const totalUsers = usuarios.filter((u) => u.rol === "USER").length;

  return (
    <div className="gestion-estados-container">
      <div className="header">
        <h2>Gestión de Usuarios</h2>
      </div>

      <p role="note">
        Las altas, cambios de rol y bajas se habilitarán mediante el flujo seguro de administración de cuentas.
        La edición directa desde el navegador está desactivada.
      </p>

      <div className="busqueda-conteo-container">
        <div>
          <TextComponent
            descripcion="Buscar usuarios..."
            value={searchTerm}
            onSubmit={setSearchTerm}
          />
        </div>

        <div className="recuento-contenedor">
          <div className="recuento-caja">
            <div className="recuento-numero">{totalUsuarios}</div>
            <div>Total usuarios</div>
          </div>
          <div className="recuento-caja">
            <div className="recuento-numero">{totalAdmins}</div>
            <div>Administradores</div>
          </div>
          <div className="recuento-caja">
            <div className="recuento-numero">{totalUsers}</div>
            <div>Usuarios</div>
          </div>
        </div>
      </div>

      <div className="tabla-estados">
          <GestionUsuariosRow
          data={usuariosFiltrados}
          empresas={empresas}
        />
      </div>
    </div>
  );
};

export default GestionUsuarios;
