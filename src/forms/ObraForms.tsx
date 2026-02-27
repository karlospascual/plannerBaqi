import React, { useEffect, useState } from "react";
import "../styles/formsStyle.css";
import TextComponent from "../components/text";
import AccionBoton from "../components/button";
import SelectorFecha from "../components/dates";
import SelectorDesplegable from "../components/dropdown";
import { getUsuarioFijo, supabase } from "../hooks/usuarioFijo";
import { DatosFormulario, type datosObra } from "../hooks/datosFormulario";

type Props = {
  initialData?: datosObra | null;
  onSaved?: () => void;
  onCancel?: () => void;
};

const ObraForm: React.FC<Props> = ({ initialData, onSaved, onCancel }) => {
  const usuario = getUsuarioFijo();
  const { estados } = DatosFormulario(usuario.empresa_id);

  const [nombre, setNombre] = useState("");
  const [ubicacion, setUbicacion] = useState("");
  const [etiqueta, setEtiqueta] = useState(""); // ID de la etiqueta
  const [estado, setEstado] = useState("");     // Valor local (Activo, Finalizado, Pausado)
  const [inicio, setFechaInicio] = useState<Date | null>(null);
  const [inicioFin, setFechaFin] = useState<Date | null>(null);
  const [descripcion, setDescripcion] = useState("");

  const ESTADOS_OBRA = ["Activo", "Finalizada", "Pausada"];

  useEffect(() => {
    if (initialData) {
      setNombre(initialData.nombre);
      setUbicacion(initialData.direccion);
      setFechaInicio(new Date(initialData.inicio));
      setFechaFin(initialData.fin ? new Date(initialData.fin) : null);
      setEstado(initialData.estado);     
      setEtiqueta(initialData.etiqueta_defecto); 
      setDescripcion(initialData.descripcion || "");
    }
  }, [initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();

  if (!nombre || !ubicacion || !inicio || !estado || !etiqueta) {
    alert("Completa todos los campos obligatorios.");
    return;
  }

  const datosObra = {
    nombre,
    direccion: ubicacion,
    inicio: inicio.toISOString(),
    fin: inicioFin ? inicioFin.toISOString() : null,
    estado,
    etiqueta_defecto: etiqueta,
    descripcion: descripcion || null,
    empresa_id: usuario.empresa_id,
  };

  try {
    let error;
    if (initialData) {
      ({ error } = await supabase
        .from("Obras")
        .update(datosObra)
        .eq("id", initialData.id));

      if (!error) {
        const empleadosAsignados = await supabase
          .from("AsignacionObra")
          .select("empleado_id")
          .eq("obra_id", initialData.id);

        if (!empleadosAsignados.error && empleadosAsignados.data.length > 0) {
          await supabase
            .from("Empleados")
            .update({ estado_id: etiqueta })
            .in(
              "id",
              empleadosAsignados.data.map((a) => a.empleado_id)
            );
        }

        if (onSaved) onSaved();   // ✅ se llama en update
      }
    } else {
      ({ error } = await supabase.from("Obras").insert([datosObra]));
      if (!error && onSaved) onSaved();   // ✅ ahora también en insert
    }
  } catch (err) {
    console.error("Error inesperado:", err);
    alert("Error inesperado al guardar.");
  }
};


  return (
    <div className="form-container">
      <h2>{initialData ? "Editar Obra" : "Nueva Obra"}</h2>
      <p>{initialData ? "Modifica los datos de la obra" : "Completa la información"}</p>

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Nombre de la Obra *</label>
          <TextComponent descripcion="ej: Construcción A2" value={nombre} onSubmit={setNombre} />
        </div>

        <div className="form-group">
          <label>Ubicación *</label>
          <TextComponent descripcion="ej: Madrid" value={ubicacion} onSubmit={setUbicacion} />
        </div>

        <div className="form-group">
          <label>Etiqueta (se asigna automaticamente a empleados) *</label>
         <SelectorDesplegable
          opciones={estados.map((s) => s.etiqueta)}
          value={estados.find(e => e.id === etiqueta)?.etiqueta ?? ""}
          onChange={(nuevoValor) => {
            const estadoSeleccionado = estados.find(e => e.etiqueta === nuevoValor);
            if (estadoSeleccionado) setEtiqueta(estadoSeleccionado.id);
          }}
        />

        </div>

        <div className="form-group-row">
          <div className="form-group">
            <label>Fecha de Inicio *</label>
            <SelectorFecha value={inicio} onChange={setFechaInicio} />
          </div>
          <div className="form-group">
            <label>Fecha de Fin </label>
            <SelectorFecha value={inicioFin} onChange={setFechaFin} />
          </div>
        </div>

        <div className="form-group">
          <label>Estado de la Obra *</label>
          <SelectorDesplegable
            opciones={ESTADOS_OBRA}
            value={estado}
            onChange={setEstado}
          />
        </div>

        <div className="form-group">
          <label>Descripción (opcional)</label>
          <TextComponent descripcion="Detalles adicionales" value={descripcion} onSubmit={setDescripcion} />
        </div>

        <div className="action-buttons-container">
          <AccionBoton action="save" aux="" />
          <AccionBoton action="cancel" aux="" onClick={onCancel} />
        </div>
      </form>
    </div>
  );
};

export default ObraForm;
