import React, { useEffect } from "react";
import "../styles/formsStyle.css";
import SelectorDesplegable from "../components/dropdown";
import CheckboxGroup from "../components/check";
import AccionBoton from "../components/button";
import dayjs from "dayjs";
import isoWeek from "dayjs/plugin/isoWeek";
dayjs.extend(isoWeek);
import { getUsuarioFijo, supabase } from "../hooks/usuarioFijo";
import { DatosFormulario, type datosAsignaciones } from "../hooks/datosFormulario";

type Props = {
  initialData?: datosAsignaciones;
  semanaActual: number;
  dia: string;
  onSaved?: () => void;
  onCancel?: () => void;
};

const AsignacionForm: React.FC<Props> = ({
  initialData,
  onSaved,
  onCancel,
  semanaActual,
  dia,
}) => {
  const usuario = getUsuarioFijo();
  const añoActual = dayjs().year();
  const fechaActual = new Date().toISOString();
  const { empleados, obras, estados } = DatosFormulario(usuario.empresa_id);

  const [empleadoNombre, setEmpleadoNombre] = React.useState<string>("");
  const [obraNombre, setObraNombre] = React.useState<string>("");
  const [estadoEtiqueta, setEstadoEtiqueta] = React.useState<string>("");
  const [dias, setDias] = React.useState<string[]>([]);

  useEffect(() => {
    if (initialData) {
      setEmpleadoNombre(`${initialData.empleado.nombre} ${initialData.empleado.apellido}`);
      setObraNombre(initialData.obra.nombre);
      setEstadoEtiqueta(initialData.empleado.estado?.etiqueta);
      
      // Normalizar los días a un array
      let diasArray: string[] = [];
      const diasData = initialData.dias;
      
      if (Array.isArray(diasData)) {
        diasArray = diasData.map((d: string) => d.toLowerCase().trim()).filter(Boolean);
      } else if (diasData) {
        const diasStr = String(diasData);
        try {
          const parsed = JSON.parse(diasStr);
          if (Array.isArray(parsed)) {
            diasArray = parsed.map((d: string) => String(d).toLowerCase().trim()).filter(Boolean);
          } else {
            // Si es un string con formato {lunes,martes,...}
            const trimmed = diasStr.trim();
            if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
              diasArray = trimmed.slice(1, -1).split(",").map((d: string) => d.trim().toLowerCase()).filter(Boolean);
            } else {
              diasArray = trimmed.split(",").map((d: string) => d.trim().toLowerCase()).filter(Boolean);
            }
          }
        } catch {
          // Si falla el parse, intentar como string simple
          const trimmed = diasStr.trim();
          if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
            diasArray = trimmed.slice(1, -1).split(",").map((d: string) => d.trim().toLowerCase()).filter(Boolean);
          } else {
            diasArray = trimmed.split(",").map((d: string) => d.trim().toLowerCase()).filter(Boolean);
          }
        }
      }
      setDias(diasArray);
    } else {
      setDias([dia]); 
    }
  }, [initialData, dia]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!empleadoNombre || !obraNombre || !estadoEtiqueta || dias.length === 0) {
      alert("Completa todos los campos obligatorios.");
      return;
    }

    const empleadoSeleccionado = empleados.find(
      (e) => `${e.nombre} ${e.apellido}` === empleadoNombre
    );
    const obraSeleccionada = obras.find((o) => o.nombre === obraNombre);
    const estadoSeleccionado = estados.find((s) => s.etiqueta === estadoEtiqueta);

    if (!empleadoSeleccionado || !obraSeleccionada || !estadoSeleccionado) {
      alert("Selección inválida, revisa los campos.");
      return;
    }

    const { data: planificaciones, error: planError } = await supabase
      .from("Planificaciones")
      .select("*")
      .eq("semana_iso", semanaActual)
      .eq("año", añoActual);

    if (planError) {
      alert("Error al consultar la planificación.");
      return;
    }

    let planificacion = planificaciones?.[0];
    if (!planificacion) {
      const { data: nuevaPlanificacion, error: insertPlanError } = await supabase
        .from("Planificaciones")
        .insert([
          {
            semana_iso: semanaActual,
            fecha: fechaActual,
            año: añoActual,
            empresa_id: usuario.empresa_id,
          },
        ])
        .select();
      if (insertPlanError) {
        alert("Error al crear la planificación.");
        return;
      }
      planificacion = nuevaPlanificacion?.[0];
    }

    const payload = {
      planificacion_id: planificacion.id,
      empleado_id: empleadoSeleccionado.id,
      obra_id: obraSeleccionada.id,
      empresa_id: usuario.empresa_id,
      dias,
    };

    if (initialData?.id) {
      const { error } = await supabase
        .from("AsignacionObra")
        .update(payload)
        .eq("id", initialData.id);
      if (error) {
        alert("Error al actualizar asignación.");
        return;
      }

      console.log( estadoSeleccionado.id, empleadoSeleccionado.id);
      const{error: empleadoError } = await supabase
        .from("Empleados")
        .update({estado_id: estadoSeleccionado.id})
        .eq ("id", empleadoSeleccionado.id);
      if (empleadoError) {
        alert("Error al actualizar el estado del empleado.");
        return;
      }
    } else {
      const { error } = await supabase.from("AsignacionObra").insert([payload]);
      if (error) {
        alert("Error al guardar asignación.");
        return;
      }
    }

    onSaved?.();
    handleCancel();
  };

  const handleCancel = () => {
    setEmpleadoNombre("");
    setObraNombre("");
    setEstadoEtiqueta("");
    setDias([]);
    onCancel?.();
  };

  return (
    <div className="form-container">
      <h2>{initialData ? "Editar Asignación" : "Nueva Asignación"}</h2>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Empleado</label>
          <SelectorDesplegable
            opciones={empleados.map((e) => `${e.nombre} ${e.apellido}`)}
            value={empleadoNombre}
            onChange={setEmpleadoNombre}
          />
        </div>

        <div className="form-group">
          <label>Obra</label>
          <SelectorDesplegable
            opciones={obras.map((o) => o.nombre)}
            value={obraNombre}
            onChange={setObraNombre}
          />
        </div>

        <div className="form-group">
          <label>Estado</label>
          <SelectorDesplegable
            opciones={estados.map((s) => s.etiqueta)}
            value={estadoEtiqueta}
            onChange={setEstadoEtiqueta}
          />
        </div>

        <div className="form-group">
          <label>Días de la Semana (S{semanaActual})</label>
          <CheckboxGroup
            opciones={[
              "lunes",
              "martes",
              "miércoles",
              "jueves",
              "viernes",
              "sábado",
              "domingo",
            ]}
            value={dias}
            onChange={setDias}
          />
        </div>

        <div className="action-buttons-container">
          <AccionBoton action="save" aux="" />
          <AccionBoton action="cancel" aux="" onClick={handleCancel} />
        </div>
      </form>
    </div>
  );
};

export default AsignacionForm;
