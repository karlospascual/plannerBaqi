import React from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import '../styles/componentsStyle.css';

interface SelectorFechaProps {
  onChange: (date: Date) => void; 
  value: Date | null; 
}

const SelectorFecha: React.FC<SelectorFechaProps> = ({ onChange , value}) => {

  const manejarCambioFecha = (date: Date |null ) => {
    if (date){
    onChange(date);
    }
  };

  return (
    <div className='textBox'>
      <DatePicker
        selected={value}
        onChange={manejarCambioFecha}
        dateFormat="dd/MM/yyyy"
        placeholderText="dd/MM/yyyy"
      />
    </div>
  );
};

export default SelectorFecha;
