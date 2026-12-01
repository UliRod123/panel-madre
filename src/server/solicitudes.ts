"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requerirCuenta } from "@/lib/sesion";
import { conMensaje, mensajeDeError, textoRequerido } from "@/lib/formulario";
import { contestarCambioOC, contestarRuta, type AccionOC, type AccionRuta } from "@/lib/solicitudes";

async function contestarYVolver(accion: () => Promise<string>) {
  let mensaje: string;
  try {
    mensaje = await accion();
  } catch (error) {
    redirect(conMensaje("/panel", "error", mensajeDeError(error)));
  }
  revalidatePath("/panel");
  redirect(conMensaje("/panel", "ok", mensaje));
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
