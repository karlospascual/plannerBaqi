import React from 'react';
import '../styles/componentsStyle.css';

type Props = {
  opciones: string[];
  value: string; 
  onChange: (valor: string) => void;
};

const SelectorDesplegable: React.FC<Props> = ({ opciones, value, onChange }) => {
  const manejarCambio = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange(e.target.value);
  };

  const claseEstilo = value === '' ? 'dropdown placeholder' : 'dropdown selected';

  return (
    <div>
      <select
        id="dropdown"
        value={value}
        onChange={manejarCambio}
        className={claseEstilo}
      >
        <option value="" disabled>
          -- Elige una opción --
        </option>
        {opciones.map((opcion) => (
          <option key={opcion} value={opcion}>
            {opcion}
          </option>
        ))}
      </select>
    </div>
  );
};

export default SelectorDesplegable;
