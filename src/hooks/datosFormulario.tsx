import { sonDiasCanonicos, type DiaSemana } from "../domain/dias";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../../utils/supabase/client";


export type datosEmpleado = { 
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  telefono: string;
  ubicacion?: string;
  estado: datosEstado;
  asignaciones?: datosAsignaciones[];
  activo?: boolean;
  jefe_equipo_id?: string | null;
};
export type datosPlanificaciones= {id:string; fecha: Date; semana_iso: number; año: number }; 
export type datosObra = { id: string; nombre: string ; direccion:string ; inicio: Date; fin?: Date; descripcion?: string; estado: string; etiqueta_defecto?: string | null};
export type datosEstado = { id: string; valor: string; etiqueta: string; color: string; descripcion?: string };
export type datosAsignaciones = {
  id: string;
  empleado: datosEmpleado; 
  planificacion: datosPlanificaciones;
  obra: datosObra;
  dias: DiaSemana[];
};

export type datosUsuario = {
  id: string;
  email: string;
  rol: string;
  empresa_id: string;
  permisos: string[];
};

export type datosEmpresa = {
  id: string;
  nombre: string;
  logo?: string;
  ubicacion?: string;
  telefono?: string;
  bloqueada?: boolean;
  motivo_bloqueo?: string | null;
  bloqueada_en?: string | null;
};




export const DatosFormulario = (empresaId: string) => {
  const [empleados, setEmpleados] = useState<datosEmpleado[]>([]);
  const [empresa, setEmpresa] = useState<datosEmpresa | null>(null);
  const [obras, setObras] = useState<datosObra[]>([]);
  const [estados, setEstados] = useState<datosEstado[]>([]);
  const [asignaciones, setAsignaciones] = useState<datosAsignaciones[]>([]);
  const [resultadoEmpresaId, setResultadoEmpresaId] = useState<string | null>(null);
  const solicitudActual = useRef(0);

  const recargarDatos = useCallback(async () => {
    if (!empresaId) return;

    const solicitud = ++solicitudActual.current;
    const [empRes, emprRes, obrasRes, estadosRes, asignacionesRes] = await Promise.all([
      supabase
        .from("Empleados")
        .select(`*, estado:estado_id(*)`)
        .eq("empresa_id", empresaId),
      supabase
        .from("Empresas")
        .select("*")
        .eq("id", empresaId),
      supabase
        .from("Obras")
        .select("*")
        .eq("empresa_id", empresaId),
      supabase
        .from("Estados")
        .select("*")
        .eq("empresa_id", empresaId),
      supabase
        .from("AsignacionObra")
        .select(`
          *,
          empleado:empleado_id(
            *,
            estado:estado_id(*)
          ),
          obra:obra_id(*),
          planificacion:planificacion_id(*)
        `)
        .eq("empresa_id", empresaId),
    ]);

    if (solicitud !== solicitudActual.current) return;

    const asignacionesData: datosAsignaciones[] = asignacionesRes.data ?? [];
    if (!asignacionesRes.error && asignacionesData.some(a => !sonDiasCanonicos(a.dias))) {
      alert("Las asignaciones contienen días inválidos. Revisa la migración de datos.");
      throw new Error("AsignacionObra.dias no cumple el contrato text[] canónico");
    }

    const empleadosData: datosEmpleado[] = (empRes.data ?? []).map(emp => ({
      ...emp,
      asignaciones: asignacionesData.filter(a => a.empleado?.id === emp.id)
    }));

    if (empRes.error) console.error("Error cargando empleados:", empRes.error);
    if (emprRes.error) console.error("Error cargando empresa:", emprRes.error);
    if (obrasRes.error) console.error("Error cargando obras:", obrasRes.error);
    if (estadosRes.error) console.error("Error cargando estados:", estadosRes.error);
    if (asignacionesRes.error) console.error("Error cargando asignaciones:", asignacionesRes.error);

    setEmpleados(empRes.error ? [] : empleadosData);
    setEmpresa(emprRes.error ? null : emprRes.data?.[0] ?? null);
    setObras(obrasRes.error ? [] : obrasRes.data ?? []);
    setEstados(estadosRes.error ? [] : estadosRes.data ?? []);
    setAsignaciones(asignacionesRes.error ? [] : asignacionesData);
    setResultadoEmpresaId(empresaId);
  }, [empresaId]);

  useEffect(() => {
    solicitudActual.current += 1;
    setEmpleados([]);
    setEmpresa(null);
    setObras([]);
    setEstados([]);
    setAsignaciones([]);
    setResultadoEmpresaId(null);

    if (empresaId) void recargarDatos();

    return () => {
      solicitudActual.current += 1;
    };
  }, [empresaId, recargarDatos]);

  const datosDeLaEmpresaActiva = resultadoEmpresaId === empresaId;
  return {
    empleados: datosDeLaEmpresaActiva ? empleados : [],
    empresa: datosDeLaEmpresaActiva ? empresa : null,
    obras: datosDeLaEmpresaActiva ? obras : [],
    estados: datosDeLaEmpresaActiva ? estados : [],
    asignaciones: datosDeLaEmpresaActiva ? asignaciones : [],
    recargarDatos,
  };
};
