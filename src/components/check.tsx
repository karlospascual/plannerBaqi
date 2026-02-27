import React from 'react';
import '../styles/componentsStyle.css';

type Props = {
  opciones: string[];
  value: string[]; 
  onChange: (seleccionados: string[]) => void;
};

const CheckboxGroup: React.FC<Props> = ({ opciones, value, onChange }) => {
  const manejarCambio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const valor = e.target.value;
    const seleccionado = e.target.checked;

    let nuevosSeleccionados: string[];

    if (seleccionado) {
      // Evitar duplicados
      if (!value.includes(valor)) {
        nuevosSeleccionados = [...value, valor];
      } else {
        nuevosSeleccionados = value;
      }
    } else {
      // Filtrar el valor exacto (case-sensitive para mantener consistencia)
      nuevosSeleccionados = value.filter((item) => item !== valor);
    }

    onChange(nuevosSeleccionados); 
  };

  return (
    <fieldset className="checkbox-group">
      {opciones.map((opcion) => (
        <label key={opcion} className="checkbox-label">
          <input
            type="checkbox"
            id={`checkbox-${opcion}`}
            value={opcion}
            checked={value.includes(opcion)} 
            onChange={manejarCambio}
          />
          {opcion}
        </label>
      ))}
    </fieldset>
  );
};

export default CheckboxGroup;
