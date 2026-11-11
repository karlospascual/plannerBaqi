import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { DatosFormulario } from "../hooks/datosFormulario";
import { FaSignOutAlt } from "react-icons/fa";
import { getUsuarioFijo } from "../hooks/usuarioFijo";

type Props = {
  semanaActual: number;
  anioActual: number;
  setSemanaActual: (semana: number) => void;
  setAnioActual: (anio: number) => void;
  onLogout: () => void;
};

const semanasEntre = (fechaInicio: Date, fechaFin: Date) => {
  const msPorSemana = 7 * 24 * 60 * 60 * 1000;
  return Math.round((fechaFin.getTime() - fechaInicio.getTime()) / msPorSemana);
};

const getSemanaAnio = (fecha: Date) => {
  const primerDiaAnio = new Date(fecha.getFullYear(), 0, 1);
  return semanasEntre(primerDiaAnio, fecha) + 1;
};

const HeaderPanel: React.FC<Props> = ({
  semanaActual,
  anioActual,
  setSemanaActual,
  setAnioActual,
  onLogout,
}) => {
  const fechaHoy = new Date();
  const [fechaActual, setFechaActual] = useState(new Date());
  const usuario = getUsuarioFijo();
  const { empleados, estados, recargarDatos } = DatosFormulario(usuario.empresa_id);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const nuevaSemana = getSemanaAnio(fechaActual);
    setSemanaActual(nuevaSemana);
    setAnioActual(fechaActual.getFullYear());
  }, [fechaActual, setSemanaActual, setAnioActual]);

  // Opciones según rol
  const todasGestiones = [
    { id: 1, nombre: "Planificación", ruta: "/planificacion" },
    { id: 2, nombre: "Obras", ruta: "/obras" },
    { id: 3, nombre: "Estados", ruta: "/estados" },
    { id: 4, nombre: "Empleados", ruta: "/empleados" },
    { id: 5, nombre: "Usuarios", ruta: "/usuarios" },
  ];

  if (usuario.rol === "SUPERADMIN") {
    todasGestiones.push({ id: 6, nombre: "Empresas", ruta: "/empresas" });
  }

  const gestiones =
    ["ADMIN", "SUPERADMIN"].includes(usuario.rol)
      ? todasGestiones
      : todasGestiones.filter((g) => g.ruta === "/planificacion");

  const [gestionSeleccionada, setGestionSeleccionada] = useState<string>(location.pathname);

  useEffect(() => {
    setGestionSeleccionada(location.pathname);
  }, [location.pathname]);

  const cambiarSemana = (dir: number) => {
    const nuevaFecha = new Date(fechaActual);
    nuevaFecha.setDate(fechaActual.getDate() + dir * 7);
    setFechaActual(nuevaFecha);
  };

  const volverAHoy = () => {
    setFechaActual(new Date(fechaHoy));
  };

  const recuentoEstados = {
    baja: empleados.filter((e) => e.estado?.valor === "baja").length,
    obra: empleados.filter((e) => e.estado?.valor === "obra").length,
    disponibles: empleados.filter((e) => e.estado?.valor === "disponible").length,
    vacaciones: empleados.filter((e) => e.estado?.valor === "vacaciones").length,
    permiso: empleados.filter((e) => e.estado?.valor === "permiso").length,
  };

  const estadosFiltrados = Object.entries(recuentoEstados)
    .filter(([, cantidad]) => cantidad > 0) // solo los que tienen cantidad
  .map(([valor, cantidad]) => {
    const estadoBD = estados.find((e) => e.valor === valor);
    return {
      valor,
      nombre: estadoBD?.etiqueta || valor,
      cantidad,
      color: estadoBD?.color || "#999999",
    };
  });


  const onGestionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const ruta = e.target.value;
    if (ruta === "/logout") {
      onLogout();
      navigate("/logout");
    } else {
      recargarDatos();
      navigate(ruta);
    }
    setGestionSeleccionada(ruta);
  };

  const esSemanaHoy =
    getSemanaAnio(fechaActual) === getSemanaAnio(fechaHoy) &&
    fechaActual.getFullYear() === fechaHoy.getFullYear();

  return (
    <header className="header-panel">
      <div className="header-left">
        <h1>Panel de Planificación</h1>
        <div className="semana-selector">
          <button onClick={() => cambiarSemana(-1)}>◀</button>
          <span>
            S{semanaActual} / {anioActual} / {fechaActual.toLocaleDateString("es-ES", { 
              weekday: "long", 
              day: "numeric", 
              month: "long", 
              year: "numeric" 
            })}
          </span>
          <button onClick={() => cambiarSemana(1)}>▶</button>
          {!esSemanaHoy && <button onClick={volverAHoy}>Hoy</button>}
        </div>
      </div>

      <div className="header-right">
        <div className="recuento-estados">
          {estadosFiltrados.length>0 && estadosFiltrados.map(({ valor, nombre, cantidad, color }) => (
            <span
              key={valor}
              className="estado"
              style={{ backgroundColor: color }}
              data-cantidad={cantidad}
              title={`${nombre}: ${cantidad}`}
            >
              <span>{nombre}</span>
            </span>
          ))}
        </div>

        <select
          className="gestion-select"
          value={gestionSeleccionada}
          onChange={onGestionChange}
        >
          {gestiones.map((g) => (
            <option key={g.id} value={g.ruta}>
              {g.nombre}
            </option>
          ))}
        </select>

        <button onClick={onLogout} className="btn-logout">
          <FaSignOutAlt style={{ marginRight: 6, color: "#FF0000" }} />
        </button>
      </div>
    </header>
  );
};

export default HeaderPanel;
