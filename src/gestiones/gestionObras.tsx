import React, { useEffect, useState } from "react";
import GestionObrasBox from "./gestionObrasBox";
import "../styles/gestionesStyle.css";
import AccionBoton from "../components/button";
import { DatosFormulario, type datosObra } from "../hooks/datosFormulario";
import ObraForm from "../forms/ObraForms"; 
import { supabase , getUsuarioFijo} from "../hooks/usuarioFijo";
import TextComponent from "../components/text";

const GestionObras: React.FC = () => {
  const usuario = getUsuarioFijo();
  const { obras: datosOriginales, recargarDatos } = DatosFormulario(usuario.empresa_id);

  const [searchTerm, setSearchTerm] = useState("");
  const [formVisible, setFormVisible] = useState(false);
  const [obraEditando, setObraEditando] = useState<datosObra | undefined>(undefined);

  const onEdit = (obra: datosObra) => {
    setObraEditando(obra);
    setFormVisible(true);
  };

  // Eliminar obra y recargar datos
  const onDelete = async (obra: datosObra) => {
    if (!window.confirm(`¿Eliminar la obra "${obra.nombre}" "${obra.direccion}"?`)) return;

    try {
       await supabase
      .from("AsignacionObra")
      .delete()
      .eq("obra_id", obra.id);
      
      const { error } = await supabase
        .from("Obras")
        .delete()
        .eq("nombre", obra.nombre)
        .eq("direccion", obra.direccion);

      if (error) {
        alert(`Error al eliminar: ${error.message}`);
        return;
      }

      await recargarDatos(); // Recarga lista tras borrar
    } catch (error) {
      alert("Error eliminando la obra");
      console.error(error);
    }
  };

  // Nuevo obra: abrir formulario vacío
  const onNuevo = () => {
    setObraEditando(undefined);
    setFormVisible(true);
  };

  // Al guardar, cerrar formulario y recargar
  const onGuardar = async () => {
    setFormVisible(false);
    setObraEditando(undefined);
    await recargarDatos();
  };

  // Cancelar formulario
  const onCancelar = () => {
    setFormVisible(false);
    setObraEditando(undefined);
  };

  // Cerrar modal si clicas fuera del formulario
  const handleModalClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onCancelar();
    }
  };

  // Bloquear scroll al abrir modal
  useEffect(() => {
    if (formVisible) {
      document.body.classList.add("modal-open");
    } else {
      document.body.classList.remove("modal-open");
    }
    return () => {
      document.body.classList.remove("modal-open");
    };
  }, [formVisible]);

  // Filtrar obras según el buscador
  const obrasFiltradas = datosOriginales.filter(
    (obra) =>
      obra.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      obra.direccion.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Estadísticas
  const totalActivas = datosOriginales.filter((o) => o.estado === "Activo").length;
  const totalPausadas = datosOriginales.filter((o) => o.estado === "Pausada").length;
  const totalFinalizadas = datosOriginales.filter((o) => o.estado === "Finalizada").length;

 return (
  <div className="gestion-estados-container"> 
        <div className="header">
        <h2>Gestión de Obras</h2>
        <AccionBoton action="new" aux="Obra" onClick={onNuevo} />
        </div>

        <div className="busqueda-conteo-container">
        <div>
            <TextComponent
            descripcion="Buscar obras..."
            value={searchTerm}
            onSubmit={setSearchTerm}
            />
        </div>

        <div className="recuento-contenedor">
            <div className="recuento-caja">
            <div className="recuento-numero">{totalActivas}</div>
            <div>Obras Activas</div>
            </div>
            <div className="recuento-caja">
            <div className="recuento-numero">{totalPausadas}</div>
            <div>Obras Pausadas</div>
            </div>
            <div className="recuento-caja">
            <div className="recuento-numero">{totalFinalizadas}</div>
            <div>Obras Finalizadas</div>
            </div>
        </div>
        </div>

        <div className="tabla-estados">
        <GestionObrasBox data={obrasFiltradas} onEdit={onEdit} onDelete={onDelete} />
        </div>

        {formVisible && (
        <div className="modal-form-container" onClick={handleModalClick}>
            <div className="modal-content">
            <ObraForm initialData={obraEditando} onSaved={onGuardar} onCancel={onCancelar} />
            </div>
        </div>
        )}
    </div>
    );

};

export default GestionObras;
