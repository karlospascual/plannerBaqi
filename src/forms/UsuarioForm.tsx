import React, { useEffect, useState } from "react";
import "../styles/formsStyle.css";
import TextComponent from "../components/text";
import AccionBoton from "../components/button";
import { type datosUsuario, type datosEmpresa } from "../hooks/datosFormulario";
import { supabase } from "../hooks/usuarioFijo";

type Props = {
  initialData?: datosUsuario;
  onSaved?: () => void;
  onCancel?: () => void;
};

const UsuarioForm: React.FC<Props> = ({ initialData, onCancel, onSaved }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rol, setRol] = useState<string>("USER");
  const [empresasSeleccionadas, setEmpresasSeleccionadas] = useState<string[]>([]);
  const [empresas, setEmpresas] = useState<datosEmpresa[]>([]);

  // Cargar todas las empresas
  useEffect(() => {
    const cargarEmpresas = async () => {
      const { data, error } = await supabase
        .from("Empresas")
        .select("*")
        .order("nombre");

      if (error) {
        console.error("Error cargando empresas:", error);
        alert("Error al cargar empresas");
      } else {
        setEmpresas(data || []);
      }
    };

    cargarEmpresas();
  }, []);

  // Cargar datos iniciales si estamos editando
  useEffect(() => {
    if (initialData) {
      setEmail(initialData.email);
      setRol(initialData.rol || "USER");
      setEmpresasSeleccionadas(initialData.permisos || []);
      // No cargamos la contraseña por seguridad
    } else {
      setEmail("");
      setPassword("");
      setRol("USER");
      setEmpresasSeleccionadas([]);
    }
  }, [initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email) {
      alert("El email es obligatorio.");
      return;
    }

    if (!initialData && !password) {
      alert("La contraseña es obligatoria para nuevos usuarios.");
      return;
    }

    if (empresasSeleccionadas.length === 0) {
      alert("Debes seleccionar al menos una empresa.");
      return;
    }

    try {
      if (initialData) {
        // Actualizar usuario existente
        const updateData: any = {
          email,
          rol,
          permisos: empresasSeleccionadas,
        };

        // Solo actualizar contraseña si se proporcionó una nueva
        if (password) {
          updateData.password_hash = password;
        }

        const { error } = await supabase
          .from("Usuarios")
          .update(updateData)
          .eq("id", initialData.id);

        if (error) throw error;
      } else {
        // Crear nuevo usuario
        const { error } = await supabase
          .from("Usuarios")
          .insert([
            {
              email,
              password_hash: password,
              rol,
              permisos: empresasSeleccionadas,
              empresa_id: empresasSeleccionadas[0] || null, // Primera empresa como default
            },
          ]);

        if (error) throw error;
      }

      onSaved?.();
    } catch (error: any) {
      console.error("Error guardando usuario:", error);
      alert(`Error al guardar usuario: ${error.message || "Error desconocido"}`);
    }
  };

  const toggleEmpresa = (empresaId: string) => {
    if (empresasSeleccionadas.includes(empresaId)) {
      setEmpresasSeleccionadas(empresasSeleccionadas.filter((id) => id !== empresaId));
    } else {
      setEmpresasSeleccionadas([...empresasSeleccionadas, empresaId]);
    }
  };

  const opcionesRol = ["USER", "ADMIN"];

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
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="campoTexto"
          placeholder={initialData ? "Nueva Contraseña (dejar vacío para mantener)" : "Contraseña *"}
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
        <label className="form-label">Empresas * (selecciona al menos una)</label>
        <div className="checkbox-group" style={{ maxHeight: '200px', overflowY: 'auto', padding: '10px', border: '1px solid #ddd', borderRadius: '4px' }}>
          {empresas.map((empresa) => (
            <label key={empresa.id} className="checkbox-label">
              <input
                type="checkbox"
                value={empresa.id}
                checked={empresasSeleccionadas.includes(empresa.id)}
                onChange={() => toggleEmpresa(empresa.id)}
              />
              {empresa.nombre}
            </label>
          ))}
        </div>
        {empresas.length === 0 && (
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
