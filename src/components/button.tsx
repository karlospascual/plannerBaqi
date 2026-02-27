import React from 'react';
import '../styles/componentsStyle.css';
import { FaSave, FaTimes, FaEdit, FaTrash, FaPlus } from 'react-icons/fa';

type Props = {
  action: 'save' | 'cancel' | 'edit' | 'delete' | 'new';
  aux: string | null; 
  onClick?: (e: React.MouseEvent) => void;
};

const getIcon = (action: Props['action']) => {
  switch (action) {
    case 'save': return <FaSave />;
    case 'cancel': return <FaTimes />;
    case 'edit': return <FaEdit />;
    case 'delete': return <FaTrash />;
    case 'new': return <FaPlus />;
  }
};

const getLabel = (action: Props['action'], aux: Props['aux']) => {
  switch (action) {
    case 'save': return 'Guardar';
    case 'cancel': return 'Cancelar';
    case 'edit': return ;
    case 'delete': return ;
    case 'new': return `Nuevo ${aux ?? ''}`; 
  }
};

const AccionBoton: React.FC<Props> = ({ action, aux, onClick }) => {
  return (
    <button
      type={action === 'save' ? 'submit' : 'button'}
      className={`action-button ${action}`}
      onClick={onClick}
    >
      <span className="icon">{getIcon(action)}</span>
      {getLabel(action, aux)}
    </button>
  );
};

export default AccionBoton;
