"use client";

import { useActionState, useState } from "react";
import type { EstadoClaveTemporal } from "@/server/solicitudes";
import { BotonEnviar } from "@/components/interacciones";
import { IconoCandado } from "@/components/iconos";

/**
 * "Contraseña temporal" para un especialista que olvidó la suya.
 *
 * Primero pregunta (la de antes deja de servir). La contraseña nueva llega
 * directo a esta pantalla —no por la URL, donde se quedaría en el historial—
 * y se enseña una sola vez, con un botón para copiarla y dársela por WhatsApp.
 */
export function ClaveTemporal({
  accion,
  id,
  nombre,
}: {
  accion: (antes: EstadoClaveTemporal, datos: FormData) => Promise<EstadoClaveTemporal>;
  id: string;
  nombre: string;
}) {
  const [estado, enviar] = useActionState(accion, { estado: "inicio" });
  // El número de la contraseña que ya se ocultó: con "Listo" desaparece de la pantalla.
  const [oculta, setOculta] = useState<number | null>(null);
  const [copiada, setCopiada] = useState<number | null>(null);
  const primerNombre = nombre.split(/\s+/)[0] || "esta persona";

  if (estado.estado === "lista" && oculta !== estado.n) {
    const copiar = async () => {
      try {
        await navigator.clipboard.writeText(estado.clave);
        setCopiada(estado.n);
      } catch {
        // Sin permiso para copiar: se selecciona a mano (el texto se deja seleccionar).
      }
    };
    return (
      <div role="status" className="w-full space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
        <p className="font-semibold">{estado.mensaje}</p>
        <p className="rounded-lg bg-white px-3 py-2 text-center font-mono text-2xl font-bold tracking-[0.12em] text-slate-900 ring-1 ring-emerald-200 select-all">
          {estado.clave}
        </p>
        <p className="text-xs text-emerald-900/80">Dile que al entrar la cambie por una suya.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={copiar} className="capsula capsula-sm capsula-exito">
            {copiada === estado.n ? "Copiada" : "Copiar"}
          </button>
          <button type="button" onClick={() => setOculta(estado.n)} className="capsula capsula-sm capsula-normal">
            Listo, ya se la di
          </button>
        </div>
      </div>
    );
  }

  return (
    <details className="no-autorizar relative">
      <summary className="capsula capsula-sm capsula-normal list-none [&::-webkit-details-marker]:hidden">
        <IconoCandado tam={13} />
        Contraseña temporal
      </summary>
      <form
        action={enviar}
        className="absolute top-full left-0 z-30 mt-2 w-[min(20rem,calc(100vw-2.5rem))] space-y-2 rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-[0_18px_40px_-20px_rgb(11_30_49/0.5)] sm:right-0 sm:left-auto"
      >
        <input type="hidden" name="especialistaId" value={id} />
        <p className="text-slate-700">
          Para cuando {primerNombre} olvidó su contraseña. La de antes deja de servir y se le cierra la sesión en la web.
        </p>
        {estado.estado === "error" ? (
          <p role="alert" className="rounded-lg bg-rose-50 px-2.5 py-2 text-xs font-semibold text-rose-900 ring-1 ring-rose-200">
            {estado.mensaje}
          </p>
        ) : null}
        <BotonEnviar className="capsula capsula-sm capsula-primaria w-full" icono={<IconoCandado tam={13} />} textoGuardando="Creando…">
          Darle una nueva
        </BotonEnviar>
      </form>
    </details>
  );
}
