import { type datosEmpresa } from '../hooks/datosFormulario';

type SelectorEmpresaProps = {
  empresas: datosEmpresa[];
  empresaActiva: datosEmpresa | null;
  onSelect: (empresa: datosEmpresa) => void;
};

export const SelectorEmpresa = ({ empresas, empresaActiva, onSelect }: SelectorEmpresaProps) => {
  return (
    <select
      value={empresaActiva?.id || ''}
      onChange={(e) => {
        const seleccionada = empresas.find((emp) => emp.id === e.target.value);
        if (seleccionada) {
          onSelect(seleccionada);
          localStorage.setItem('empresaActiva', JSON.stringify(seleccionada));
        }
      }}
    >
      {empresas.map((e) => (
        <option key={e.id} value={e.id}>
          {e.nombre}
        </option>
      ))}
    </select>
  );
};
