import React, { useState, useEffect } from "react";
import GestionEstadosRow from "./gestionEstadosRow";
import "../styles/gestionesStyle.css";
import AccionBoton from "../components/button";
import {DatosFormulario, type datosEstado } from "../hooks/datosFormulario";
import EstadoForm from "../forms/EstadoForms";
import { supabase, getUsuarioFijo } from "../hooks/usuarioFijo";


const GestionEstados: React.FC = () => {
  // Obtener estados y función para recargar
  const usuario = getUsuarioFijo();
  const { estados: datosOriginales, recargarDatos } = DatosFormulario(usuario.empresa_id);

  const [formVisible, setFormVisible] = useState(false);
  const [estadoEditando, setEstadoEditando] = useState<datosEstado | undefined>(undefined);

  const onEdit = (valor: string) => {
    const estado = datosOriginales.find((e) => e.valor === valor);
    if (estado) {
      setEstadoEditando(estado);
      setFormVisible(true);
    }
  };

  const onDelete = async (valor: string) => {
    if (!window.confirm(`¿Eliminar el estado "${valor}"?`)) return;

    try {
      const { error } = await supabase.from("Estados").delete().eq("valor", valor);
      if (error) {
        alert(`Error al eliminar: ${error.message}`);
        return;
      }
      await recargarDatos(); // Recarga lista tras eliminar
    } catch (error) {
      alert("Error eliminando el estado");
      console.error(error);
    }
  };

  const onNuevo = () => {
    setEstadoEditando(undefined);
    setFormVisible(true);
  };

  const onGuardar = async () => {
    setFormVisible(false);
    setEstadoEditando(undefined);
    await recargarDatos(); // Recarga lista tras guardar
  };

  const onCancelar = () => {
    setFormVisible(false);
    setEstadoEditando(undefined);
  };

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

  return (
    <div className="gestion-estados-container">
      <div className="header">
        <h2>Gestión de Estados</h2>
        <AccionBoton action="new" aux="Estado" onClick={onNuevo} />
      </div>

      <div className="tabla-estados">
        <GestionEstadosRow data={datosOriginales} onEdit={onEdit} onDelete={onDelete} />
      </div>

      {formVisible && (
        <div className="modal-form-container" onClick={handleModalClick}>
          <div className="modal-content">
            <EstadoForm initialData={estadoEditando} onSaved={onGuardar} onCancel={onCancelar} />
          </div>
        </div>
      )}
    </div>
  );
};

export default GestionEstados;
