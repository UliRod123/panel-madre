"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requerirCuenta } from "@/lib/sesion";
import { conMensaje, mensajeDeError, textoRequerido } from "@/lib/formulario";
import { contestarCambioOC, type AccionOC } from "@/lib/solicitudes";

/** Autorizar, no autorizar o deshacer un cambio de orden de compra de Producción. */
export async function contestarCambioOCAccion(datos: FormData) {
  const cuenta = await requerirCuenta();
  const accion = String(datos.get("accion") ?? "");
  let mensaje: string;
  try {
    if (accion !== "autorizar" && accion !== "rechazar" && accion !== "deshacer") throw new Error(`Acción desconocida: ${accion}`);
    mensaje = await contestarCambioOC({
      id: textoRequerido(datos, "solicitudId", "la solicitud", 40),
      accion: accion as AccionOC,
      nota: String(datos.get("nota") ?? ""),
      cuenta,
    });
  } catch (error) {
    redirect(conMensaje("/panel", "error", mensajeDeError(error)));
  }
  revalidatePath("/panel");
  redirect(conMensaje("/panel", "ok", mensaje));
}
