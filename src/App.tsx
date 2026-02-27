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
import Visualizador from './visualizador';

import LoginForm from './components/loginForm';
import type { datosUsuario } from './hooks/datosFormulario';
import { getUsuarioFijo, clearUsuarioFijo } from './hooks/usuarioFijo';

const AppContent: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [semanaActual, setSemanaActual] = useState<number>(0);
  const [anioActual, setAnioActual] = useState<number>(0);
  const [usuario, setUsuario] = useState<datosUsuario | null>(getUsuarioFijo());

  const handleLogin = (user: datosUsuario) => {
    setUsuario(user);
  };

  const handleLogout = () => {
    clearUsuarioFijo();
    setUsuario(null);
    // Forzar navegación inmediata a login
    navigate('/login', { replace: true });
  };

  useEffect(() => {
    if (!usuario) {
      if (location.pathname !== '/login') {
        navigate('/login', { replace: true });
      }
    } else {
      // Si hay usuario y está en /login, redirigir a home
      if (location.pathname === '/login') {
        navigate('/', { replace: true });
      }
    }
  }, [usuario, location.pathname, navigate]);

  console.log(usuario?.rol);

  return (
    <Routes>
      <Route
        path="/login"
        element={usuario ? <Navigate to="/" /> : <LoginForm onLogin={handleLogin} />}
      />

      {usuario ? (
        <Route
          path="/*"
          element={
            <div>
              <HeaderView />
              <HeaderPanel
                semanaActual={semanaActual}
                anioActual={anioActual}
                setSemanaActual={setSemanaActual}
                setAnioActual={setAnioActual}
                onLogout={handleLogout}
              />

              <Routes>
                <Route
                  path="/"
                  element={
                    <Visualizador
                      semanaActual={semanaActual}
                      anioActual={anioActual}
                    />
                  }
                />

                {usuario.rol === 'ADMIN' && (
                  <>
                    <Route path="/obras" element={<GestionObras />} />
                    <Route path="/estados" element={<GestionEstados />} />
                    <Route path="/empleados" element={<GestionEmpleados />} />
                    <Route path="/usuarios" element={<GestionUsuarios />} />
                  </>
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
        <Route path="*" element={<Navigate to="/login" />} />
      )}
    </Routes>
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
