import React  from "react";
import "../styles/componentsStyle.css";

type Props = {
  descripcion: string;
  value: string; 
  onSubmit: (texto: string) => void;
};

function TextComponent({ onSubmit, descripcion, value  }: Props) {
  

  const manejarCambio = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSubmit(e.target.value);
  };

  return (
    <input
      type="text"
      value={value}
      onChange={manejarCambio}
      className="campoTexto"
      placeholder={descripcion}
    />
  );
}

export default TextComponent;
