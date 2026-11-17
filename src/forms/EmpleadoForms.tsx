import React, { useEffect, useState } from "react";
import "../styles/formsStyle.css";
import TextComponent from "../components/text";
import CheckboxGroup from "../components/check";
import AccionBoton from "../components/button";
import SelectorDesplegable from "../components/dropdown";
import { DatosFormulario, type datosEmpleado } from "../hooks/datosFormulario";
import { getUsuarioFijo, supabase } from "../hooks/usuarioFijo";

type Props = {
  initialData?: datosEmpleado;
  semanaActual: number;
  anioActual: number;
  onSaved?: () => void;
  onCancel?: () => void;
};

const EmpleadoForm: React.FC<Props> = ({ initialData, onCancel, onSaved, semanaActual, anioActual }) => {
  const usuario = getUsuarioFijo();
  const { obras, estados } = DatosFormulario(usuario.empresa_id);

  const estadoDisponibleValor = estados.find(e => e.valor === "disponible")?.valor ?? "";

  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [email, setEmail] = useState("");
  const [telefono, setTelefono] = useState("");
  const [obra, setObra] = useState<string>("");
  const [ubicacion, setUbicacion] = useState("");
  const [estado, setEstado] = useState<string>(estadoDisponibleValor);
  const [checks, setCheck] = useState<string[]>([]);

  useEffect(() => {
    if (initialData) {
      setNombre(initialData.nombre);
      setApellido(initialData.apellido);
      setEmail(initialData.email);
      setTelefono(initialData.telefono);
      setEstado(initialData.estado?.valor || estadoDisponibleValor);
      setUbicacion(initialData.ubicacion || "");
      setObra(initialData.asignaciones?.[0]?.obra?.nombre ?? "");
      const nuevosChecks = [];
      if (initialData.jefe_equipo_id) nuevosChecks.push("♛ Jefe de Equipo");
      if (initialData.activo === false) nuevosChecks.push("Desactivar");
      setCheck(nuevosChecks);
    } else {
      setEstado(estadoDisponibleValor);
    }
  }, [initialData, estadoDisponibleValor]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nombre || !apellido) {
      alert("Completa todos los campos obligatorios.");
      return;
    }

    let empleadoGuardado = false;
    try {
      let empleadoId = initialData?.id;

      const estadoFinalId = estados.find(e => e.valor === estado)?.id ?? null;
      if (!estadoFinalId) {
        alert("Estado seleccionado no válido.");
        return;
      }

      if (empleadoId) {
        const { error } = await supabase
          .from("Empleados")
          .update({
            nombre,
            apellido,
            email,
            telefono,
            ubicacion,
            estado_id: estadoFinalId,
            activo: !checks.includes("Desactivar"),
          })
          .eq("id", empleadoId);

        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from("Empleados")
          .insert([
            {
              nombre,
              apellido,
              email,
              telefono,
              ubicacion,
              estado_id: estadoFinalId,
              empresa_id: usuario.empresa_id,
              activo: !checks.includes("Desactivar"),
            },
          ])
          .select();

        if (error || !data) throw error;

        empleadoId = data[0].id;
      }
      empleadoGuardado = true;

      // Actualizar jefe de equipo
      const { error: jefeError } = await supabase
        .from("Empleados")
        .update({
          jefe_equipo_id: checks.includes("♛ Jefe de Equipo") ? empleadoId : null,
        })
        .eq("id", empleadoId);
      if (jefeError) throw new Error(`Empleado guardado, pero no se pudo actualizar el jefe de equipo: ${jefeError.message}`);

      // 📌 Lógica para obra con planificación
      if (obra && obra !== "Sin asignar") {
        const obraObj = obras.find(o => o.nombre === obra)?.id;
        if (obraObj) {
          const fechaActual = new Date().toISOString();

          // Buscar planificacion de esta semana
          const { data: planificaciones, error: planError } = await supabase
            .from("Planificaciones")
            .select("*")
            .eq("empresa_id", usuario.empresa_id)
            .eq("semana_iso", semanaActual)
            .eq("año", anioActual);

          if (planError) throw planError;

          let planificacion = planificaciones?.[0];
          if (!planificacion) {
            const { data: nuevaPlan, error: insertPlanError } = await supabase
              .from("Planificaciones")
              .insert([
                {
                  semana_iso: semanaActual,
                  fecha: fechaActual,
                  año: anioActual,
                  empresa_id: usuario.empresa_id,
                },
              ])
              .select();

            if (insertPlanError) throw insertPlanError;
            planificacion = nuevaPlan?.[0];
          }
          if (!planificacion) {
            throw new Error("No se pudo obtener o crear la planificación de la semana seleccionada.");
          }

          // Buscar asignación existente
          const { data: asignacionExistente, error: fetchError } = await supabase
            .from("AsignacionObra")
            .select("id")
            .eq("empleado_id", empleadoId)
            .maybeSingle();

          if (fetchError) throw fetchError;

          if (asignacionExistente) {
            const { error: updateError } = await supabase
              .from("AsignacionObra")
              .update({
                obra_id: obraObj,
                planificacion_id: planificacion.id,
              })
              .eq("id", asignacionExistente.id);

            if (updateError) throw updateError;
          } else {
            const { error: insertError } = await supabase
              .from("AsignacionObra")
              .insert([
                {
                  empleado_id: empleadoId,
                  obra_id: obraObj,
                  empresa_id: usuario.empresa_id,
                  planificacion_id: planificacion.id,
                  dias: [], // lo dejamos vacío aquí
                },
              ]);

            if (insertError) throw insertError;
          }
        }
      }

      if (onSaved) onSaved();
      handleCancel();
    } catch (err) {
      console.error("Error:", err);
      const mensaje = err instanceof Error ? err.message : "Ocurrió un error al guardar el empleado.";
      const mensajeFinal = empleadoGuardado && !mensaje.startsWith("Empleado guardado,")
        ? `Empleado guardado, pero no se pudo completar la operación: ${mensaje}`
        : mensaje;
      alert(mensajeFinal);
    }
  };

  const handleCancel = () => {
    setNombre("");
    setApellido("");
    setEmail("");
    setTelefono("");
    setObra("");
    setUbicacion("");
    setEstado(estadoDisponibleValor);
    setCheck([]);
    if (onCancel) onCancel();
  };

  return (
    <div className="form-container">
      <h2>{initialData ? "Editar Empleado" : "Nuevo Empleado"}</h2>
      <p>Completa la información del empleado</p>

      <form onSubmit={handleSubmit}>
        <h3>Información Personal</h3>
        <div className="form-group">
          <label>Nombre Completo*</label>
          <div className="etiqueta-obra">
            <TextComponent descripcion="Nombre" value={nombre} onSubmit={setNombre} />
            <TextComponent descripcion="Apellidos" value={apellido} onSubmit={setApellido} />
          </div>
        </div>

        <div className="form-group-row">
          <div className="form-group">
            <label>Email</label>
            <TextComponent descripcion="ej: juan@empresa.com" value={email} onSubmit={setEmail} />
          </div>

          <div className="form-group">
            <label>Teléfono</label>
            <TextComponent descripcion="ej: 666 777 888" value={telefono} onSubmit={setTelefono} />
          </div>
        </div>

        <h3>Información Laboral</h3>
        <div className="form-group">
          <label>Obra</label>
          <SelectorDesplegable
            opciones={["Sin asignar", ...obras.map(o => o.nombre)]}
            value={obra}
            onChange={setObra}
          />
        </div>

        <div className="form-group">
          <label>Ubicación</label>
          <TextComponent descripcion="ej: Madrid Centro" value={ubicacion} onSubmit={setUbicacion} />
        </div>

        <div className="form-group">
          <div className="etiqueta-obra">
            <label>Estado</label>
            <p>Auto: Disponible</p>
          </div>
          <SelectorDesplegable
            opciones={estados.map(e => e.valor)}
            value={estado}
            onChange={setEstado}
          />
        </div>

        <div className="form-group">
          <CheckboxGroup
            opciones={["♛ Jefe de Equipo", "Desactivar"]}
            value={checks}
            onChange={setCheck}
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

export default EmpleadoForm;
