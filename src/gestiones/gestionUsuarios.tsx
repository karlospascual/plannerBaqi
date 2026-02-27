import React, { useEffect, useState } from "react";
import GestionUsuariosRow from "./gestionUsuariosRow";
import "../styles/gestionesStyle.css";
import AccionBoton from "../components/button";
import UsuarioForm from "../forms/UsuarioForm";
import { supabase } from "../hooks/usuarioFijo";
import TextComponent from "../components/text";
import { type datosUsuario, type datosEmpresa } from "../hooks/datosFormulario";

const GestionUsuarios: React.FC = () => {
  const [usuarios, setUsuarios] = useState<datosUsuario[]>([]);
  const [empresas, setEmpresas] = useState<datosEmpresa[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [formVisible, setFormVisible] = useState(false);
  const [usuarioEditando, setUsuarioEditando] = useState<datosUsuario | undefined>(undefined);

  const recargarDatos = async () => {
    // Cargar usuarios
    const { data: usuariosData, error: usuariosError } = await supabase
      .from("Usuarios")
      .select("*")
      .order("email");

    if (usuariosError) {
      console.error("Error cargando usuarios:", usuariosError);
      alert("Error al cargar usuarios");
    } else {
      setUsuarios(usuariosData || []);
    }

    // Cargar empresas
    const { data: empresasData, error: empresasError } = await supabase
      .from("Empresas")
      .select("*")
      .order("nombre");

    if (empresasError) {
      console.error("Error cargando empresas:", empresasError);
    } else {
      setEmpresas(empresasData || []);
    }
  };

  useEffect(() => {
    recargarDatos();
  }, []);

  const onEdit = (usuario: datosUsuario) => {
    setUsuarioEditando(usuario);
    setFormVisible(true);
  };

  const onDelete = async (usuario: datosUsuario) => {
    if (!window.confirm(`¿Eliminar el usuario "${usuario.email}"?\nEsta acción no se puede deshacer.`)) return;

    try {
      const { error } = await supabase
        .from("Usuarios")
        .delete()
        .eq("id", usuario.id);

      if (error) {
        alert(`Error al eliminar: ${error.message}`);
        return;
      }

      await recargarDatos();
    } catch (error) {
      alert("Error eliminando el usuario");
      console.error(error);
    }
  };

  const onNuevo = () => {
    setUsuarioEditando(undefined);
    setFormVisible(true);
  };

  const onGuardar = async () => {
    setFormVisible(false);
    setUsuarioEditando(undefined);
    await recargarDatos();
  };

  const onCancelar = () => {
    setFormVisible(false);
    setUsuarioEditando(undefined);
  };

  const handleModalClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onCancelar();
    }
  };

  useEffect(() => {
    document.body.classList.toggle("modal-open", formVisible);
    return () => document.body.classList.remove("modal-open");
  }, [formVisible]);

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
        <AccionBoton action="new" aux="Usuario" onClick={onNuevo} />
      </div>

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
          onEdit={onEdit} 
          onDelete={onDelete} 
        />
      </div>

      {formVisible && (
        <div className="modal-form-container" onClick={handleModalClick}>
          <div className="modal-content">
            <UsuarioForm 
              initialData={usuarioEditando} 
              onSaved={onGuardar} 
              onCancel={onCancelar} 
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default GestionUsuarios;
