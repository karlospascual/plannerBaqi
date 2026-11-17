import React, { useEffect, useMemo, useState } from "react";
import "../styles/formsStyle.css";
import TextComponent from "../components/text";
import ColorCard from "../components/coloresEstado";
import AccionBoton from "../components/button";
import { getUsuarioFijo, supabase } from "../hooks/usuarioFijo";
import { type datosEstado } from "../hooks/datosFormulario";

type Props = {
  initialData?: datosEstado;   // estado para edición
  onSaved?: () => void;
  onCancel?: () => void;
};

const EstadoForm: React.FC<Props> = ({ initialData, onSaved, onCancel }) => {
  const usuario = getUsuarioFijo();

  const [valor, setValor] = useState("");
  const [etiqueta, setEtiqueta] = useState("");
  const [color, setColor] = useState("");
  const [descripcion, setDescripcion] = useState("");

  const colores = useMemo(() => [
    { nombre: "Azul", valor: "#0000FF" },
    { nombre: "Verde", valor: "#008000" },
    { nombre: "Rojo", valor: "#FF0000" },
    { nombre: "Naranja", valor: "#FFA500" },
    { nombre: "Púrpura", valor: "#9c019cff" },
    { nombre: "Amarillo", valor: "#FFFF00" },
    { nombre: "Rosa", valor: "#FFC0CB" },
    { nombre: "Índigo", valor: "#5502b3ff" },
    { nombre: "Verde azulado", valor: "#008B8B" },
    { nombre: "Gris", valor: "#808080" },
  ], []);

  useEffect(() => {
    if (initialData) {
      setValor(initialData.valor);
      setEtiqueta(initialData.etiqueta);
      const colorEncontrado = colores.find(c => c.valor === initialData.color)
        ? initialData.color
        : colores.find(c => c.nombre === initialData.color)?.valor || "";
      setColor(colorEncontrado);
      setDescripcion(initialData.descripcion || "");
    }
  }, [initialData, colores]);

  const handleColorChange = (_nombre: string, valorHex: string) => {
    setColor(valorHex);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!valor || !color) {
      alert("Debes completar al menos el valor y el color.");
      return;
    }

    const dataToSave = {
      valor,
      etiqueta,
      color,
      descripcion: descripcion || null,
      empresa_id: usuario.empresa_id,
    };

    try {
      if (initialData) {
        const { error } = await supabase
          .from("Estados")
          .update(dataToSave)
          .eq("id", initialData.id);

        if (error) throw error;
      } else {
        const { error } = await supabase.from("Estados").insert([dataToSave]);
        if (error) throw error;
      }

      onSaved?.();
    } catch (error) {
      console.error("Error al guardar el estado:", error);
      alert(error instanceof Error ? error.message : "Ocurrió un error al guardar.");
    }
  };

  const handleCancel = () => {
    setValor("");
    setEtiqueta("");
    setColor("");
    setDescripcion("");
    onCancel?.();
  };

  return (
    <div className="form-container">
      <h2>{initialData ? "Editar Estado" : "Nuevo Estado"}</h2>
      <p>
        {initialData
          ? `Edita el estado "${initialData.valor}"`
          : "Define un nuevo estado para clasificar empleados."}
      </p>

      <form onSubmit={handleSubmit}>
        <div className="form-group-row">
          <div className="form-group">
            <label>Valor (ID) *</label>
            <TextComponent
              descripcion="ej: obra, vacaciones"
              onSubmit={setValor}
              value={valor}
            />
          </div>

          <div className="form-group">
            <label>Etiqueta</label>
            <TextComponent
              descripcion="ej: En obra"
              onSubmit={setEtiqueta}
              value={etiqueta}
            />
          </div>
        </div>

        <div className="form-group">
          <label>Color *</label>
          <div className="color-selection">
            {colores.map((colorOption) => (
              <ColorCard
                key={colorOption.nombre}
                nombre={colorOption.nombre}
                color={colorOption.valor}
                isSelected={color === colorOption.valor}
                onClick={handleColorChange}
              />
            ))}
          </div>
        </div>

        <div className="form-group">
          <label>Descripción</label>
          <TextComponent
            descripcion="Descripción opcional"
            onSubmit={setDescripcion}
            value={descripcion}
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

export default EstadoForm;
