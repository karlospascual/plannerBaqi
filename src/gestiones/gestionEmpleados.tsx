import React, { useEffect, useState } from "react";
import GestionEmpleadosRow from "./gestionEmpleadosRow";
import "../styles/gestionesStyle.css";
import AccionBoton from "../components/button";
import { DatosFormulario, type datosEmpleado } from "../hooks/datosFormulario";
import EmpleadoForm from "../forms/EmpleadoForms";
import { supabase , getUsuarioFijo} from "../hooks/usuarioFijo";
import TextComponent from "../components/text";

type Props = { semanaActual: number; anioActual: number };

const GestionEmpleados: React.FC<Props> = ({ semanaActual, anioActual }) => {
  const usuario = getUsuarioFijo();
  const { empleados: datosOriginales, recargarDatos } = DatosFormulario(usuario.empresa_id);

  const [searchTerm, setSearchTerm] = useState("");
  const [formVisible, setFormVisible] = useState(false);
  const [empleadoEditando, setEmpleadoEditando] = useState<datosEmpleado | undefined>(undefined);

  const onEdit = (empleado: datosEmpleado) => {
    setEmpleadoEditando(empleado);
    setFormVisible(true);
  };

  const onDelete = async (empleado: datosEmpleado) => {
  if (!window.confirm(`¿Eliminar el empleado "${empleado.nombre}" "${empleado.apellido}"?\nSe eliminarán también todas sus asignaciones.`)) return;

  try {
    const empleadoId = empleado.id;

    // Elimina todas las asignaciones relacionadas
    const { error: errorAsignacion } = await supabase
      .from("AsignacionObra")
      .delete()
      .eq("empleado_id", empleadoId);

    if (errorAsignacion) {
      alert(`Error al eliminar asignaciones: ${errorAsignacion.message}`);
      return;
    }

    // Elimina el empleado
    const { error } = await supabase
      .from("Empleados")
      .delete()
      .eq("id", empleadoId);

    if (error) {
      alert(`Error al eliminar empleado: ${error.message}`);
      return;
    }

    await recargarDatos();
  } catch (error) {
    alert("Error eliminando el empleado");
    console.error(error);
  }
};

  const onNuevo = () => {
    setEmpleadoEditando(undefined);
    setFormVisible(true);
  };

  const onGuardar = async () => {
    setFormVisible(false);
    setEmpleadoEditando(undefined);
    await recargarDatos();
  };

  const onCancelar = () => {
    setFormVisible(false);
    setEmpleadoEditando(undefined);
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

  const empleadosFiltrados = datosOriginales.filter(
    (e) =>
      e.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.apellido.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalEmpleados = datosOriginales.length;
  const totalIndependientes = datosOriginales.filter(
    (e) => e.jefe_equipo_id === null 
  ).length;
  const totalJefes = totalEmpleados - totalIndependientes;

  return (
    <div className="gestion-estados-container">
      <div className="header">
        <h2>Gestión de Empleados</h2>
        <AccionBoton action="new" aux="Empleado" onClick={onNuevo} />
      </div>

      <div className="busqueda-conteo-container">
        <div>
          <TextComponent
            descripcion="Buscar empleados..."
            value={searchTerm}
            onSubmit={setSearchTerm}
          />
        </div>

        <div className="recuento-contenedor">
          <div className="recuento-caja">
            <div className="recuento-numero">{totalEmpleados}</div>
            <div>Total empleados</div>
          </div>
          <div className="recuento-caja">
            <div className="recuento-numero">{totalJefes}</div>
            <div>Jefes de equipo</div>
          </div>
          <div className="recuento-caja">
            <div className="recuento-numero">{totalIndependientes}</div>
            <div>Independientes</div>
          </div>
        </div>
      </div>

      <div className="tabla-estados">
        <GestionEmpleadosRow data={empleadosFiltrados} onEdit={onEdit} onDelete={onDelete} />
      </div>

      {formVisible && (
        <div className="modal-form-container" onClick={handleModalClick}>
          <div className="modal-content">
            <EmpleadoForm initialData={empleadoEditando} semanaActual={semanaActual} anioActual={anioActual} onSaved={onGuardar} onCancel={onCancelar} />
          </div>
        </div>
      )}
    </div>
  );
};

export default GestionEmpleados;
