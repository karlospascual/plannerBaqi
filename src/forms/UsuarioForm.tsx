import React, { useEffect, useMemo, useState } from "react";
import "../styles/formsStyle.css";
import TextComponent from "../components/text";
import AccionBoton from "../components/button";
import { type datosUsuario, type datosEmpresa } from "../hooks/datosFormulario";
import { supabase } from "../hooks/usuarioFijo";

type Props = {
  initialData?: datosUsuario;
  onSaved?: () => void;
  onCancel?: () => void;
  allowedCompanyIds?: string[];
};

const UsuarioForm: React.FC<Props> = ({ initialData, onCancel, onSaved, allowedCompanyIds }) => {
  const [email, setEmail] = useState("");
  const [rol, setRol] = useState<string>("USER");
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState<string>("");
  const [empresas, setEmpresas] = useState<datosEmpresa[]>([]);
  const canUseAnyCompany = !allowedCompanyIds || allowedCompanyIds.length === 0;

  const empresasDisponibles = useMemo(() => {
    if (canUseAnyCompany) return empresas;
    return empresas.filter((empresa) => allowedCompanyIds.includes(empresa.id));
  }, [empresas, allowedCompanyIds, canUseAnyCompany]);

  // Cargar todas las empresas
  useEffect(() => {
    const cargarEmpresas = async () => {
      let query = supabase
        .from("Empresas")
        .select("*")
        .order("nombre");
      if (!canUseAnyCompany && allowedCompanyIds && allowedCompanyIds.length > 0) {
        query = query.in("id", allowedCompanyIds);
      }
      const { data, error } = await query;

      if (error) {
        console.error("Error cargando empresas:", error);
        alert("Error al cargar empresas");
      } else {
        setEmpresas(data || []);
      }
    };

    cargarEmpresas();
  }, [allowedCompanyIds, canUseAnyCompany]);

  // Cargar datos iniciales si estamos editando
  useEffect(() => {
    if (initialData) {
      setEmail(initialData.email);
      setRol(initialData.rol || "USER");
      setEmpresaSeleccionada(initialData.permisos?.[0] || initialData.empresa_id || "");
      // No cargamos la contraseña por seguridad
    } else {
      setEmail("");
      setRol("USER");
      setEmpresaSeleccionada("");
    }
  }, [initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email) {
      alert("El email es obligatorio.");
      return;
    }

    if (!initialData) {
      alert("Las cuentas nuevas deben crearse mediante el flujo seguro de Supabase Auth.");
      return;
    }

    if (!empresaSeleccionada) {
      alert("Debes seleccionar una empresa.");
      return;
    }

    if (!canUseAnyCompany && allowedCompanyIds && !allowedCompanyIds.includes(empresaSeleccionada)) {
      alert("No tienes permisos para asignar usuarios a esa empresa.");
      return;
    }

    try {
      const updateData: Partial<datosUsuario> = {
        email,
        rol,
        permisos: [empresaSeleccionada],
        empresa_id: empresaSeleccionada,
      };

      const { error } = await supabase
        .from("Usuarios")
        .update(updateData)
        .eq("id", initialData.id);

      if (error) throw error;

      onSaved?.();
    } catch (error) {
      console.error("Error guardando usuario:", error);
      alert(`Error al guardar usuario: ${error instanceof Error ? error.message : "Error desconocido"}`);
    }
  };

  return (
    <form className="form-container" onSubmit={handleSubmit}>
      <h2>{initialData ? "Editar Usuario" : "Nuevo Usuario"}</h2>

      <div className="form-group">
        <TextComponent
          descripcion="Email *"
          value={email}
          onSubmit={setEmail}
        />
      </div>

      <div className="form-group">
        <label className="form-label">Rol *</label>
        <select
          value={rol}
          onChange={(e) => setRol(e.target.value)}
          className="campoTexto"
        >
          <option value="USER">Usuario (Solo lectura)</option>
          <option value="ADMIN">Administrador (Gestión completa)</option>
        </select>
      </div>

      <div className="form-group">
        <label className="form-label">Empresa *</label>
        <select
          value={empresaSeleccionada}
          onChange={(e) => setEmpresaSeleccionada(e.target.value)}
          className="campoTexto"
        >
          <option value="">Selecciona una empresa</option>
          {empresasDisponibles.map((empresa) => (
            <option key={empresa.id} value={empresa.id}>
              {empresa.nombre}
            </option>
          ))}
        </select>
        {empresasDisponibles.length === 0 && (
          <p className="form-help">No hay empresas disponibles. Crea empresas primero.</p>
        )}
      </div>

      <div className="action-buttons-container">
        <AccionBoton action="save" aux={null} onClick={handleSubmit} />
        <AccionBoton action="cancel" aux={null} onClick={onCancel} />
      </div>
    </form>
  );
};

export default UsuarioForm;
