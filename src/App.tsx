import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import './styles/componentsStyle.css';

import Footer from './headers/footer';
import HeaderPanel from './headers/headerGeneral';
import HeaderView from './headers/headerView';

import GestionObras from './gestiones/gestionObras';
import GestionEmpleados from './gestiones/gestionEmpleados';
import GestionEstados from './gestiones/gestionEstados';
import GestionUsuarios from './gestiones/gestionUsuarios';
import GestionEmpresas from './gestiones/gestionEmpresas';
import Visualizador from './visualizador';
import { obtenerSemanaIso } from './domain/semanaIso';

import LoginForm, { PasswordRecoveryForm } from './components/loginForm';
import type { datosUsuario } from './hooks/datosFormulario';
import { clearUsuarioFijo, loadAuthenticatedUser, setUsuarioFijo, supabase } from './hooks/usuarioFijo';

const AppContent: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [{ semana: semanaInicial, anio: anioInicial }] = useState(() => obtenerSemanaIso(new Date()));
  const [semanaActual, setSemanaActual] = useState<number>(semanaInicial);
  const [anioActual, setAnioActual] = useState<number>(anioInicial);
  const [usuario, setUsuario] = useState<datosUsuario | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    loadAuthenticatedUser().then((user) => {
      if (active) {
        setUsuario(user);
        setAuthLoaded(true);
      }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        clearUsuarioFijo();
        setUsuario(null);
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // RLS corta inmediatamente el acceso a una empresa bloqueada. Esta
  // comprobación limpia también los datos ya cargados en la SPA y revoca
  // refresh sessions cuando el usuario vuelve al navegador.
  useEffect(() => {
    const empresaId = usuario?.empresa_id;
    if (!authLoaded || !empresaId) return;

    let active = true;
    let checking = false;
    const comprobarAccesoEmpresa = async () => {
      if (checking) return;
      checking = true;
      const { data, error } = await supabase
        .from('Empresas')
        .select('id')
        .eq('id', empresaId)
        .eq('bloqueada', false)
        .maybeSingle();
      checking = false;

      if (!active || error || data) return;

      sessionStorage.setItem('planner.empresa-bloqueada', 'true');
      const { error: logoutError } = await supabase.auth.signOut({ scope: 'global' });
      if (logoutError) await supabase.auth.signOut({ scope: 'local' });
      clearUsuarioFijo();
      if (active) {
        setUsuario(null);
        navigate('/', { replace: true });
      }
    };

    const interval = window.setInterval(() => void comprobarAccesoEmpresa(), 10_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void comprobarAccesoEmpresa();
    };
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [authLoaded, usuario?.empresa_id, navigate]);

  const handleLogin = (user: datosUsuario) => {
    setUsuario(user);
  };

  const handleLogout = () => {
    void supabase.auth.signOut();
    clearUsuarioFijo();
    setUsuario(null);
    // Forzar navegación inmediata a login
    navigate('/login', { replace: true });
  };

  const handleEmpresaChange = (empresaId: string) => {
    if (!usuario || !empresaId || usuario.empresa_id === empresaId) return;

    const puedeAcceder = usuario.rol === 'SUPERADMIN' || usuario.permisos.includes(empresaId);
    if (!puedeAcceder) return;

    const usuarioActualizado = { ...usuario, empresa_id: empresaId };
    setUsuarioFijo(usuarioActualizado);
    setUsuario(usuarioActualizado);
  };

  useEffect(() => {
    if (!authLoaded) return;
    if (!usuario) {
      if (!['/', '/login', '/update-password'].includes(location.pathname)) {
        navigate('/', { replace: true });
      }
    } else {
      if (location.pathname === '/' || location.pathname === '/login') {
        navigate(usuario.rol === 'SUPERADMIN' && !usuario.empresa_id ? '/empresas' : '/planificacion', { replace: true });
      }
    }
  }, [authLoaded, usuario, location.pathname, navigate]);

  console.log(usuario?.rol);
  const canAccessManagement = usuario ? ["ADMIN", "SUPERADMIN"].includes(usuario.rol) : false;

  return (
    authLoaded ?
    <Routes>
      <Route path="/" element={usuario ? <Navigate to={usuario.rol === 'SUPERADMIN' && !usuario.empresa_id ? '/empresas' : '/planificacion'} replace /> : <main className="welcome-page"><section className="welcome-card"><div className="welcome-mark">P</div><p className="welcome-eyebrow">PLANNER · BAQI STUDIO</p><h1>Tu equipo, en todas tus obras.</h1><p className="welcome-copy">Planifica personas y jornadas por ubicación, semana a semana.</p><a className="welcome-cta" href="/login">Entrar a Planner <span aria-hidden="true">→</span></a></section><footer className="welcome-footer">Planificación clara para equipos en movimiento</footer></main>} />
      <Route path="/update-password" element={<PasswordRecoveryForm />} />
      <Route
        path="/login"
        element={usuario ? <Navigate to={usuario.rol === 'SUPERADMIN' && !usuario.empresa_id ? '/empresas' : '/planificacion'} replace /> : <LoginForm onLogin={handleLogin} />}
      />

      {usuario ? (
        <Route
          path="/*"
          element={
            <div>
              <HeaderView usuario={usuario} onEmpresaChange={handleEmpresaChange} />
              <HeaderPanel
                semanaActual={semanaActual}
                anioActual={anioActual}
                setSemanaActual={setSemanaActual}
                setAnioActual={setAnioActual}
                onLogout={handleLogout}
              />

              <Routes>
                <Route
                  path="/planificacion"
                  element={
                    <Visualizador
                      semanaActual={semanaActual}
                      anioActual={anioActual}
                    />
                  }
                />
                <Route path="/" element={<Navigate to="/planificacion" replace />} />

                {canAccessManagement && (
                  <>
                    <Route path="/obras" element={<GestionObras />} />
                    <Route path="/estados" element={<GestionEstados />} />
                    <Route path="/empleados" element={<GestionEmpleados semanaActual={semanaActual} anioActual={anioActual} />} />
                    <Route path="/usuarios" element={<GestionUsuarios />} />
                  </>
                )}

                {usuario.rol === 'SUPERADMIN' && (
                  <Route path="/empresas" element={<GestionEmpresas />} />
                )}

                <Route
                  path="/logout"
                  element={<h2>Has cerrado sesión correctamente</h2>}
                />
                <Route
                  path="*"
                  element={<h2>404 - Página no encontrada</h2>}
                />
              </Routes>

              <Footer />
            </div>
          }
        />
      ) : (
        <Route path="*" element={<Navigate to="/" replace />} />
      )}
    </Routes> : (
      <main className="session-check-page" role="status" aria-live="polite">
        <div className="session-check-card">
          <span className="session-check-spinner" aria-hidden="true" />
          <span>Comprobando sesión…</span>
        </div>
      </main>
    )
  );
};

const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
};

export default App;
