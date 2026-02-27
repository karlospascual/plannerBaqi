import React from "react";
import "../styles/componentsStyle.css";

interface Props {
  nombre: string;
  color: string;
  isSelected: boolean;
  onClick: (nombre: string, colorHex: string) => void;
}

const ColorCard: React.FC<Props> = ({ nombre, color, isSelected, onClick }) => {
  return (
    <div
      className={`color-box ${isSelected ? "selected" : ""}`}
      onClick={() => onClick(nombre, color)}
      style={{ cursor: "pointer" }}
    >
      <div className="color-circle" style={{ backgroundColor: color }}></div>
      <div className="color-name">{nombre}</div>
    </div>
  );
};

export default ColorCard;
