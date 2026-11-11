import { useEffect, useState } from 'react';
import type { datosUsuario, datosEmpresa } from '../hooks/datosFormulario';
import { supabase, setUsuarioFijo } from '../hooks/usuarioFijo';

export default function LoginForm({ onLogin }: { onLogin: (user: datosUsuario) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [usuario, setUsuario] = useState<datosUsuario | null>(null);
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState<string>('');
  const [empresas, setEmpresas] = useState<datosEmpresa[]>([]);
  const [cargando, setCargando] = useState(false);
  const [enviandoRecuperacion, setEnviandoRecuperacion] = useState(false);
  const [recuperacionEnviada, setRecuperacionEnviada] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem('planner.empresa-bloqueada') === 'true') {
      setError('El acceso a las empresas de esta cuenta está bloqueado. Contacta con el administrador.');
      sessionStorage.removeItem('planner.empresa-bloqueada');
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setCargando(true);

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError || !authData.user?.email) {
      const invalidCredentials = authError?.message === 'Invalid login credentials';
      setError(invalidCredentials
        ? 'Supabase Auth no reconoce este email y contraseña. Si la cuenta solo existe en Usuarios, un administrador debe crearla o invitarla en Supabase Auth antes de poder acceder.'
        : authError?.message || 'No se pudo iniciar sesión.');
      setCargando(false);
      return;
    }

    const { data: usuarioDB, error: perfilError } = await supabase
      .from('Usuarios')
      .select('id,email,rol,empresa_id,permisos')
      .eq('email', authData.user.email)
      .maybeSingle();

    if (perfilError || !usuarioDB) {
      await supabase.auth.signOut();
      setError('La cuenta no tiene un perfil de Planner asociado. Contacta con el administrador.');
      setCargando(false);
      return;
    }

    const permisos: string[] = usuarioDB.permisos || [];
    const esSuperAdmin = usuarioDB.rol === 'SUPERADMIN';
    let empresasQuery = supabase
      .from('Empresas')
      .select('id,nombre,logo,ubicacion,bloqueada');
    if (!esSuperAdmin) {
      if (permisos.length === 0) {
        await supabase.auth.signOut({ scope: 'local' });
        setError('Esta cuenta no tiene empresas autorizadas. Contacta con el administrador.');
        setCargando(false);
        return;
      }
      empresasQuery = empresasQuery.in('id', permisos);
    }

    const { data: empresasData, error: empresasError } = await empresasQuery;
    const empresasActivas = (empresasData ?? []).filter((empresa) => !empresa.bloqueada);

    if (empresasError || (!empresasActivas.length && !esSuperAdmin)) {
      await supabase.auth.signOut();
      setError('No hay empresas activas disponibles para esta cuenta.');
      setCargando(false);
      return;
    }

    const userConEmpresas: datosUsuario = {
      ...usuarioDB,
      permisos,
      empresa_id: empresasActivas.length === 1 ? empresasActivas[0].id : ''
    };

    setUsuario(userConEmpresas);
    setEmpresas(empresasActivas);

    if (empresasActivas.length <= 1) {
      setUsuarioFijo(userConEmpresas);
      onLogin(userConEmpresas);
    }
    setCargando(false);
  };

  const handleEmpresaSeleccion = async (empresaId: string) => {
    if (!usuario) return;

    setEmpresaSeleccionada(empresaId);

    const userActualizado = { ...usuario, empresa_id: empresaId };
    setUsuario(userActualizado);
    setUsuarioFijo(userActualizado);
    onLogin(userActualizado);
  };

  const handleRecuperacion = async () => {
    if (!email) {
      setError('Introduce tu email para recuperar el acceso.');
      return;
    }
    if (enviandoRecuperacion || recuperacionEnviada) return;

    setError('');
    setEnviandoRecuperacion(true);
    try {
      const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/update-password`,
      });
      if (recoveryError) {
        setError(recoveryError.message.includes('rate limit')
          ? 'Supabase ha limitado temporalmente los correos de recuperación. Espera antes de volver a intentarlo.'
          : recoveryError.message);
      } else {
        setRecuperacionEnviada(true);
      }
    } catch (recoveryError) {
      setError(recoveryError instanceof Error ? recoveryError.message : 'No se pudo solicitar la recuperación.');
    } finally {
      setEnviandoRecuperacion(false);
    }
  };

  if (usuario && empresas.length > 1) {
    return (
      <main className="auth-page">
        <section className="login-container company-picker">
          <a className="auth-back" href="/" aria-label="Volver a la portada">← Portada</a>
          <div className="auth-brand-mark">P</div>
          <p className="auth-eyebrow">PLANNER · BAQI STUDIO</p>
          <h1>Elige tu empresa</h1>
          <p className="auth-subtitle">Tienes acceso a varias empresas. Selecciona dónde vas a planificar.</p>
          <label className="company-picker-label" htmlFor="company-picker-select">Empresa</label>
          <select
            id="company-picker-select"
            className="login-select"
            value={empresaSeleccionada}
            onChange={(e) => handleEmpresaSeleccion(e.target.value)}
          >
            <option value="">Selecciona una empresa</option>
            {empresas.map((empresa) => (
              <option key={empresa.id} value={empresa.id}>
                {empresa.nombre}
              </option>
            ))}
          </select>
          <p className="company-picker-hint">La planificación y los datos se mostrarán para la empresa seleccionada.</p>
        </section>
        <footer className="auth-footer">© 2026 Planner · Baqi Studio</footer>
      </main>
    );
  }

  return (
    <main className="auth-page">
      <div className="login-container">
        <a className="auth-back" href="/" aria-label="Volver a la portada">← Portada</a>
        <div className="auth-brand-mark">P</div>
        <p className="auth-eyebrow">PLANNER · BAQI STUDIO</p>
        <h1>Bienvenido de nuevo</h1>
        <p className="auth-subtitle">Accede a la planificación de tu equipo.</p>
        <form className="login-form" onSubmit={handleSubmit}>
        <input
          className="login-input"
          type="email"
          autoComplete="username"
          aria-label="Email"
          placeholder="Email"
          value={email}
          onChange={e => setEmail(e.target.value)}
        />
        <input
          className="login-input"
          type="password"
          autoComplete="current-password"
          aria-label="Contraseña"
          placeholder="Contraseña"
          value={password}
          onChange={e => setPassword(e.target.value)}
        />
        <button className="login-button" type="submit" disabled={cargando}>{cargando ? 'Accediendo…' : 'Entrar'}</button>
        {error && <p className="login-error">{error}</p>}
        </form>
        <div className="recovery-action">
          <button className="recovery-button" type="button" onClick={handleRecuperacion} disabled={enviandoRecuperacion || recuperacionEnviada}>
            {enviandoRecuperacion ? 'Enviando…' : recuperacionEnviada ? 'Solicitud enviada' : '¿Has olvidado tu contraseña?'}
          </button>
          {recuperacionEnviada && <p className="recovery-note">Si el email está registrado, recibirás instrucciones. Revisa también el correo no deseado.</p>}
        </div>
      </div>
      <footer className="auth-footer">© 2026 Planner · Baqi Studio</footer>
    </main>
  );
}

export function PasswordRecoveryForm() {
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleUpdate = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (updateError) setError(updateError.message);
    else setMessage('Contraseña actualizada. Ya puedes iniciar sesión.');
  };

  return (
    <main className="auth-page">
    <div className="login-container">
      <a className="auth-back" href="/login">← Volver al acceso</a>
      <div className="auth-brand-mark">P</div>
      <p className="auth-eyebrow">PLANNER · BAQI STUDIO</p>
      <h2>Crear nueva contraseña</h2>
      <form className="login-form" onSubmit={handleUpdate}>
        <input className="login-input" type="password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Nueva contraseña" />
        <button className="login-button" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Actualizar contraseña'}</button>
        {error && <p className="login-error">{error}</p>}
        {message && <p>{message}</p>}
      </form>
    </div>
    </main>
  );
}
