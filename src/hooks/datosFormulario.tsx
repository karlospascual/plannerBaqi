import { sonDiasCanonicos, type DiaSemana } from "../domain/dias";
import { useCallback, useEffect, useState } from "react";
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


  const recargarDatos = useCallback(async () => {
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

    let empleadosData: datosEmpleado[] = empRes.data ?? [];
    const asignacionesData: datosAsignaciones[] = asignacionesRes.data ?? [];
    if (asignacionesData.some(a => !sonDiasCanonicos(a.dias))) {
      alert("Las asignaciones contienen días inválidos. Revisa la migración de datos.");
      throw new Error("AsignacionObra.dias no cumple el contrato text[] canónico");
    }

    // Asocia las asignaciones a cada empleado
    empleadosData = empleadosData.map(emp => ({
      ...emp,
      asignaciones: asignacionesData.filter(a => a.empleado?.id === emp.id)
    }));

    setEmpleados(empleadosData);

    if (emprRes.error) console.error("Error cargando empresa:", emprRes.error);
    else setEmpresa(emprRes.data?.[0] ?? null);
    
    if (obrasRes.error) console.error("Error cargando obras:", obrasRes.error);
    else setObras(obrasRes.data ?? []);

    if (estadosRes.error) console.error("Error cargando estados:", estadosRes.error);
    else setEstados(estadosRes.data ?? []);

    if (asignacionesRes.error) console.error("Error cargando asignaciones:", asignacionesRes.error);
    else setAsignaciones(asignacionesData);
  }, [empresaId]);

  useEffect(() => {
    if (empresaId) recargarDatos();
  }, [empresaId, recargarDatos]);

  return { empleados, empresa, obras, estados, asignaciones, recargarDatos };
};
