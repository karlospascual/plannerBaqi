import { type datosEmpresa } from '../hooks/datosFormulario';

type SelectorEmpresaProps = {
  empresas: datosEmpresa[];
  empresaActiva: datosEmpresa | null;
  onSelect: (empresa: datosEmpresa) => void;
};

export const SelectorEmpresa = ({ empresas, empresaActiva, onSelect }: SelectorEmpresaProps) => {
  return (
    <select
      id="empresa-activa"
      className="empresa-select"
      aria-label="Empresa activa"
      value={empresaActiva?.id || ''}
      onChange={(e) => {
        const seleccionada = empresas.find((emp) => emp.id === e.target.value);
        if (seleccionada) onSelect(seleccionada);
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
