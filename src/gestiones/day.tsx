import { useState, useEffect } from "react";
import EmpleadoSimpleRow from "./visualizadorEmpleado";
import { type datosEmpleado, type datosAsignaciones } from "../hooks/datosFormulario";
import AsignacionForm from "../forms/AsignacionForms";
import "../styles/gestionesStyle.css";
import { supabase, getUsuarioFijo } from "../hooks/usuarioFijo";

type Props = {
  diaNombre: string;
  diaNumero: string;
  semanaActual: number;
  añoActual?: number;
  asignaciones: datosAsignaciones[];
  recargarDatos: () => Promise<void>;
};

const DiaSemana: React.FC<Props> = ({
  diaNombre,
  diaNumero,
  semanaActual,
  añoActual,
  asignaciones,
  recargarDatos,
}) => {
  const usuario = getUsuarioFijo();
  const esSoloUser = usuario.rol === "USER";

  const [formVisible, setFormVisible] = useState(false);
  const [asignacionEditando, setAsignacionEditando] = useState<datosAsignaciones | undefined>(undefined);

  const onDropEmpleado = async (empleadoId: string, jefeId: string) => {
    if (esSoloUser) return;

    const { error: errorJefe } = await supabase
      .from("Empleados")
      .update({ jefe_equipo_id: jefeId })
      .eq("id", jefeId);

    const { error } = await supabase
      .from("Empleados")
      .update({ jefe_equipo_id: jefeId })
      .eq("id", empleadoId);

    if (errorJefe) console.error("Error actualizando jefe_equipo_id en el jefe:", errorJefe);
    if (error) console.error("Error actualizando jefe_equipo_id:", error);
    recargarDatos?.();
  };

  const quitarJefeEmpleado = async (empleadoId: string) => {
    if (esSoloUser) return;

    try {
      const { data: empleadoData, error: errorFetch } = await supabase
        .from("Empleados")
        .select("jefe_equipo_id")
        .eq("id", empleadoId)
        .single();
      if (errorFetch) return;

      const jefeId = empleadoData?.jefe_equipo_id;

      await supabase.from("Empleados").update({ jefe_equipo_id: null }).eq("id", empleadoId);

      if (jefeId != null) {
        const { data: otros } = await supabase
          .from("Empleados")
          .select("id")
          .eq("jefe_equipo_id", jefeId)
          .neq("id", jefeId);

        if (!otros || otros.length === 0) {
          await supabase.from("Empleados").update({ jefe_equipo_id: null }).eq("id", jefeId);
        }
      }

      recargarDatos?.();
    } catch (err) {
      console.error("Error general en quitarJefeEmpleado:", err);
    }
  };

  const asignacionesDelDia = asignaciones.filter(
    (asignacion) =>
      asignacion.dias?.includes(diaNombre) &&
      asignacion.planificacion?.semana_iso === semanaActual &&
      (añoActual ? asignacion.planificacion?.año === añoActual : true)
  );

  const empleadoObrasMap = new Map<string, { empleado: datosEmpleado; obras: datosAsignaciones[] }>();
  for (const asignacion of asignacionesDelDia) {
    const id = asignacion.empleado?.id;
    if (!id) continue;
    if (!empleadoObrasMap.has(id)) {
      empleadoObrasMap.set(id, { empleado: asignacion.empleado, obras: [] });
    }
    empleadoObrasMap.get(id)!.obras.push(asignacion);
  }
  const empleadosConObras = Array.from(empleadoObrasMap.values());


const onDelete = async (nombre: string, apellido: string, id: string) => {
  if (esSoloUser) return;

  const seguro = window.confirm(
    `¿Seguro que quieres eliminar la asignación de "${nombre} ${apellido}" para el día ${diaNombre}?\nEsta acción no se puede deshacer.`
  );
  if (!seguro) return;

  const { data: asignacionActual, error: fetchError } = await supabase
    .from("AsignacionObra")
    .select("dias")
    .eq("id", id)
    .single();

  if (fetchError || !asignacionActual) {
    alert("Error al obtener la asignación");
    return;
  }

  // Convertir a array robusto
  let diasArray: string[] = [];
  if (Array.isArray(asignacionActual.dias)) {
    diasArray = asignacionActual.dias;
  } else if (typeof asignacionActual.dias === "string") {
    try {
      const parsed = JSON.parse(asignacionActual.dias);
      if (Array.isArray(parsed)) diasArray = parsed;
    } catch {
      const trimmed = asignacionActual.dias.trim();
      if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
        diasArray = trimmed.slice(1, -1).split(",").map(d => d.trim());
      } else {
        diasArray = trimmed.split(",").map(d => d.trim());
      }
    }
  }

  const diasActualizados = diasArray.filter((d) => d !== diaNombre);

  if (diasActualizados.length > 0) {
    const nuevoValor =
      Array.isArray(asignacionActual.dias) ? diasActualizados : `{${diasActualizados.join(",")}}`;

    const { error: updateError } = await supabase
      .from("AsignacionObra")
      .update({ dias: nuevoValor })
      .eq("id", id);

    if (updateError) {
      alert(`Error al actualizar: ${updateError.message}`);
      return;
    }
  } else {
    const { error: deleteError } = await supabase
      .from("AsignacionObra")
      .delete()
      .eq("id", id);

    if (deleteError) {
      alert(`Error al eliminar: ${deleteError.message}`);
      return;
    }
  }

  await recargarDatos();
};


  const handleClickEmpleado = (empleadoId: string) => {
    if (esSoloUser) return;
    const asignacion = asignacionesDelDia.find((a) => a.empleado?.id === empleadoId);
    if (asignacion) {
      setAsignacionEditando(asignacion);
      setFormVisible(true);
    }
  };

  const handleNuevaAsignacion = () => {
    if (esSoloUser) return;
    setAsignacionEditando(undefined);
    setFormVisible(true);
  };

  const onGuardar = async () => {
    setFormVisible(false);
    setAsignacionEditando(undefined);
    await recargarDatos();
  };

  const onCancelar = () => {
    setFormVisible(false);
    setAsignacionEditando(undefined);
  };

  const handleModalClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onCancelar();
  };

  useEffect(() => {
    document.body.classList.toggle("modal-open", formVisible);
    return () => document.body.classList.remove("modal-open");
  }, [formVisible]);

  return (
    <div
      className="dia-semana"
      onDragOver={(e) => !esSoloUser && e.preventDefault()}
      onDrop={(e) => {
        if (!esSoloUser) {
          const draggedId = e.dataTransfer.getData("empleadoId");
          if (draggedId) quitarJefeEmpleado(draggedId);
        }
      }}
    >
      <div className="dia-titulo">
        <h4>
          {diaNombre} ({diaNumero})
        </h4>
      </div>

      {empleadosConObras.length === 0 ? (
        <p className="sin-empleados">Sin asignaciones</p>
      ) : (
        empleadosConObras.map(({ empleado, obras }) =>
          obras.map((asignacion) => (
            <div
              key={asignacion.id}
              onClick={() => handleClickEmpleado(empleado.id)}
              style={{ cursor: esSoloUser ? "default" : "pointer" }}
            >
              <EmpleadoSimpleRow
                empleado={empleado}
                obras={[asignacion.obra].filter(Boolean)}
                asignacion={asignacion}
                onDelete={!esSoloUser ? onDelete : undefined}
                onDropEmpleado={!esSoloUser ? onDropEmpleado : undefined}
              />
            </div>
          ))
        )
      )}

      {!esSoloUser && (
        <button className="boton-anadir" onClick={handleNuevaAsignacion}>
          + Añadir
        </button>
      )}

      {formVisible && !esSoloUser && (
        <div className="modal-form-container" onClick={handleModalClick}>
          <div className="modal-content">
            <AsignacionForm
              initialData={asignacionEditando}
              semanaActual={semanaActual}
              dia={diaNombre}
              onSaved={onGuardar}
              onCancel={onCancelar}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default DiaSemana;
