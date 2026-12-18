"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requerirCuenta } from "@/lib/sesion";
import { conMensaje, mensajeDeError, textoRequerido } from "@/lib/formulario";
import {
  contestarCambioOC,
  contestarEspecialista,
  contestarRuta,
  darClaveTemporal,
  type AccionOC,
  type AccionRuta,
  type DecisionEspecialista,
} from "@/lib/solicitudes";

/** A dónde se regresa después de contestar: solo pantallas del panel conocidas. */
const PANTALLAS = ["/panel", "/panel/especialistas"] as const;

async function contestarYVolver(accion: () => Promise<string>, volver: (typeof PANTALLAS)[number] = "/panel") {
  let mensaje: string;
  try {
    mensaje = await accion();
  } catch (error) {
    redirect(conMensaje(volver, "error", mensajeDeError(error)));
  }
  revalidatePath(volver);
  redirect(conMensaje(volver, "ok", mensaje));
}

/** Autorizar, no autorizar o deshacer un cambio de orden de compra de Producción. */
export async function contestarCambioOCAccion(datos: FormData) {
  const cuenta = await requerirCuenta();
  const accion = String(datos.get("accion") ?? "");
  await contestarYVolver(async () => {
    if (accion !== "autorizar" && accion !== "rechazar" && accion !== "deshacer") throw new Error(`Acción desconocida: ${accion}`);
    return contestarCambioOC({
      id: textoRequerido(datos, "solicitudId", "la solicitud", 40),
      accion: accion as AccionOC,
      nota: String(datos.get("nota") ?? ""),
      cuenta,
    });
  });
}

/** Autorizar (y publicar al chofer) o no una ruta de Rastreo. */
export async function contestarRutaAccion(datos: FormData) {
  const cuenta = await requerirCuenta();
  const accion = String(datos.get("accion") ?? "");
  await contestarYVolver(async () => {
    if (accion !== "autorizar" && accion !== "rechazar") throw new Error(`Acción desconocida: ${accion}`);
    return contestarRuta({
      id: textoRequerido(datos, "rutaId", "la ruta", 40),
      accion: accion as AccionRuta,
      nota: String(datos.get("nota") ?? ""),
      cuenta,
    });
  });
}

/**
 * Aprobar o no a quien se registró en la web de especialistas, quitarle el
 * acceso o devolvérselo. Se usa desde Hoy (los botones de "Aprobar" y "No
 * aprobar", que mandan `autorizar`/`rechazar`) y desde Especialistas.
 */
export async function contestarEspecialistaAccion(datos: FormData) {
  const cuenta = await requerirCuenta();
  const pedida = String(datos.get("volver") ?? "");
  const volver = PANTALLAS.find((pantalla) => pantalla === pedida) ?? "/panel";
  const accion = String(datos.get("accion") ?? "");
  const decision: DecisionEspecialista | null =
    accion === "aprobar" || accion === "autorizar" ? "aprobar" : accion === "rechazar" ? "rechazar" : accion === "retirar" ? "retirar" : null;
  await contestarYVolver(async () => {
    if (!decision) throw new Error(`Acción desconocida: ${accion}`);
    return contestarEspecialista({
      id: textoRequerido(datos, "especialistaId", "el registro", 40),
      decision,
      nota: String(datos.get("nota") ?? ""),
      cuenta,
    });
  }, volver);
}

/** Lo que ve quien pidió la contraseña temporal. La contraseña vive solo en su pantalla. */
export type EstadoClaveTemporal =
  | { estado: "inicio" }
  | { estado: "lista"; mensaje: string; clave: string; n: number }
  | { estado: "error"; mensaje: string; n: number };

/**
 * Una contraseña temporal para un especialista que olvidó la suya. No va por
 * la URL como los demás avisos (se quedaría en el historial): regresa directo a
 * la pantalla de quien la pidió, que la enseña una vez.
 */
export async function claveTemporalAccion(_antes: EstadoClaveTemporal, datos: FormData): Promise<EstadoClaveTemporal> {
  const cuenta = await requerirCuenta();
  try {
    const { mensaje, clave } = await darClaveTemporal({ id: textoRequerido(datos, "especialistaId", "el registro", 40), cuenta });
    return { estado: "lista", mensaje, clave, n: Date.now() };
  } catch (error) {
    return { estado: "error", mensaje: mensajeDeError(error), n: Date.now() };
  }
}
