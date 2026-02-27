import { useState, useEffect } from 'react';
import type { datosUsuario, datosEmpresa } from '../hooks/datosFormulario';
import { supabase, setUsuarioFijo, getUsuarioFijo } from '../hooks/usuarioFijo';

export default function LoginForm({ onLogin }: { onLogin: (user: datosUsuario) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [usuario, setUsuario] = useState<datosUsuario | null>(null);
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState<string>('');
  const [empresas, setEmpresas] = useState<datosEmpresa[]>([]);

  // Al cargar el componente, intenta usar el usuario guardado
  useEffect(() => {
    const usuarioGuardado = getUsuarioFijo();
    if (usuarioGuardado) {
      setUsuario(usuarioGuardado);
      onLogin(usuarioGuardado);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const { data: usuarioDB, error: errUsuario } = await supabase
      .from('Usuarios')
      .select('*')
      .eq('email', email)
      .single();

    if (errUsuario || !usuarioDB) {
      setError('Usuario no encontrado');
      return;
    }

    if (usuarioDB.password_hash !== password) {
      setError('Contraseña incorrecta');
      return;
    }

    const empresasIds: string[] = usuarioDB.permisos || [];
    const { data: empresasData } = await supabase
      .from('Empresas')
      .select('*')
      .in('id', empresasIds);

    setEmpresas(empresasData || []);

    const userConEmpresas: datosUsuario = {
      ...usuarioDB,
      permisos: usuarioDB.permisos || [],
      empresa_id: empresasData && empresasData.length === 1 ? empresasData[0].id : ''
    };

    setUsuario(userConEmpresas);

    if (empresasData && empresasData.length === 1) {
      setUsuarioFijo(userConEmpresas); // Guarda en localStorage
      onLogin(userConEmpresas);
    }
  };

  const handleEmpresaSeleccion = async (empresaId: string) => {
    if (!usuario) return;

    setEmpresaSeleccionada(empresaId);

    const { data, error } = await supabase
      .from('Usuarios')
      .update({ empresa_id: empresaId })
      .eq('email', usuario.email)
      .select()
      .single(); 

    if (error || !data) {
      console.error('Error al actualizar empresa:', error);
      return;
    }

    const userActualizado = { ...usuario, empresa_id: empresaId };
    setUsuario(userActualizado);
    setUsuarioFijo(userActualizado); // Actualiza en localStorage
    onLogin(userActualizado); 
  };

  if (usuario && usuario.permisos.length > 1) {
    return (
      <div className="login-container">
        <h2>Selecciona la empresa</h2>
        <select
          className="login-select"
          value={empresaSeleccionada}
          onChange={(e) => handleEmpresaSeleccion(e.target.value)}
        >
          <option value="">--Selecciona--</option>
          {empresas.map((empresa) => (
            <option key={empresa.id} value={empresa.id}>
              {empresa.nombre}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div className="login-container">
      <h2>Iniciar sesión</h2>
      <form className="login-form" onSubmit={handleSubmit}>
        <input
          className="login-input"
          placeholder="Email"
          value={email}
          onChange={e => setEmail(e.target.value)}
        />
        <input
          className="login-input"
          type="password"
          placeholder="Contraseña"
          value={password}
          onChange={e => setPassword(e.target.value)}
        />
        <button className="login-button" type="submit">Entrar</button>
        {error && <p className="login-error">{error}</p>}
      </form>
    </div>
  );
}
