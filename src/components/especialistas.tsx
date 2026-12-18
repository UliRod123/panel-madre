import type { ReactNode } from "react";
import type { Especialista } from "@/lib/paneles";
import { fechaCorta, hora } from "@/lib/fechas";
import { claveTemporalAccion, contestarEspecialistaAccion } from "@/server/solicitudes";
import { BotonEnviar } from "@/components/interacciones";
import { Autorizar, NoAutorizar, haceCuanto } from "@/components/solicitudes";
import { ClaveTemporal } from "@/components/ClaveTemporal";
import { IconoEquis, IconoTelefono } from "@/components/iconos";

/* ============================================================================
   Especialistas de la web: la ficha de cada quien y sus botones

   Lo justo para decidir si se aprueba: quién es, de qué negocio, su cédula y
   cómo contactarlo. Los botones mandan la respuesta a Pedidos
   (`contestarEspecialistaAccion`) y regresan a esta misma pantalla.
   ========================================================================== */

const VOLVER = <input type="hidden" name="volver" value="/panel/especialistas" />;

/** "811 234 5678" para un teléfono de 10 dígitos; los demás, tal cual. */
function telefonoLegible(telefono: string): string {
  const numeros = telefono.replace(/\D/g, "");
  return numeros.length === 10 ? `${numeros.slice(0, 3)} ${numeros.slice(3, 6)} ${numeros.slice(6)}` : telefono;
}

/** El enlace de WhatsApp: a 10 dígitos se les pone la lada de México. */
function enlaceWhatsApp(telefono: string): string | null {
  const numeros = telefono.replace(/\D/g, "");
  if (numeros.length === 10) return `https://wa.me/52${numeros}`;
  if (numeros.length >= 11 && numeros.length <= 13) return `https://wa.me/${numeros}`;
  return null;
}

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-bold tracking-[0.08em] text-slate-500 uppercase">{etiqueta}</dt>
      <dd className="truncate text-sm text-slate-900">{children}</dd>
    </div>
  );
}

/** Sus datos, como los escribió al registrarse. */
export function DatosEspecialista({ especialista }: { especialista: Especialista }) {
  const whatsapp = enlaceWhatsApp(especialista.telefono);
  return (
    <dl className="grid gap-x-4 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
      <Dato etiqueta="Profesión">{especialista.profesion}</Dato>
      <Dato etiqueta="Óptica o consultorio">{especialista.negocio}</Dato>
      <Dato etiqueta="Cédula profesional">
        <span className="font-semibold tabular-nums">{especialista.cedula}</span>
      </Dato>
      <Dato etiqueta="Teléfono">
        <span className="inline-flex flex-wrap items-center gap-x-2">
          <a href={`tel:${especialista.telefono}`} className="font-semibold tabular-nums">
            {telefonoLegible(especialista.telefono)}
          </a>
          {whatsapp ? (
            <a href={whatsapp} target="_blank" rel="noopener" className="text-xs font-bold text-emerald-700">
              WhatsApp
            </a>
          ) : null}
        </span>
      </Dato>
      <Dato etiqueta="Correo">
        <a href={`mailto:${especialista.correo}`}>{especialista.correo}</a>
      </Dato>
      <Dato etiqueta="Ciudad">
        {especialista.ciudad}, {especialista.entidad}
      </Dato>
    </dl>
  );
}

/** "Quitar acceso": abre una notita opcional (la verá en la web) y el botón de confirmar. */
function QuitarAcceso({ especialista }: { especialista: Especialista }) {
  return (
    <details className="no-autorizar relative">
      <summary className="capsula capsula-sm capsula-normal list-none text-rose-700 [&::-webkit-details-marker]:hidden">Quitar acceso</summary>
      <form
        action={contestarEspecialistaAccion}
        className="absolute top-full right-0 z-30 mt-2 w-[min(20rem,calc(100vw-2.5rem))] space-y-2 rounded-xl border border-slate-200 bg-white p-3 shadow-[0_18px_40px_-20px_rgb(11_30_49/0.5)]"
      >
        <input type="hidden" name="especialistaId" value={especialista.id} />
        <input type="hidden" name="accion" value="retirar" />
        {VOLVER}
        <p className="text-xs text-slate-600">Ya no podrá pedir en la web y se le cierra la sesión. Se le puede volver a dar acceso después.</p>
        <label className="block text-xs font-bold text-slate-700" htmlFor={`retirar-${especialista.id}`}>
          ¿Por qué? <span className="font-normal text-slate-500">(opcional, lo verá en la web)</span>
        </label>
        <input id={`retirar-${especialista.id}`} name="nota" className="campo" maxLength={160} placeholder="Escríbelo en pocas palabras" />
        <BotonEnviar className="capsula capsula-sm capsula-peligro w-full" icono={<IconoEquis tam={13} />} textoGuardando="Guardando…">
          Quitar acceso
        </BotonEnviar>
      </form>
    </details>
  );
}

const ESPERA = <span className="text-xs font-semibold text-amber-800">Lo contesta quien autoriza cambios</span>;

/** Quien se registró y espera respuesta: todos sus datos a la vista y los dos botones. */
export function PorAprobar({ especialista, puedeAutorizar, ahora }: { especialista: Especialista; puedeAutorizar: boolean; ahora: number }) {
  return (
    <li id={`especialista-${especialista.id}`} className="scroll-mt-24 space-y-3 bg-amber-50/50 px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-base font-bold text-slate-900">{especialista.nombre}</p>
        <p className="text-xs text-slate-500">
          {ahora - Date.parse(especialista.creadoEn) < 24 * 60 * 60_000
            ? `Se registró ${haceCuanto(especialista.creadoEn, ahora)} · `
            : "Se registró el "}
          {fechaCorta(especialista.creadoEn)}, {hora(especialista.creadoEn)}
        </p>
      </div>
      <DatosEspecialista especialista={especialista} />
      <div className="flex flex-wrap items-center gap-2">
        {puedeAutorizar ? (
          <>
            <Autorizar accion={contestarEspecialistaAccion} campo="especialistaId" id={especialista.id} texto="Aprobar" guardando="Aprobando…" ocultos={VOLVER} />
            <NoAutorizar
              accion={contestarEspecialistaAccion}
              campo="especialistaId"
              id={especialista.id}
              aviso="lo verá en la web"
              texto="No aprobar"
              ocultos={VOLVER}
            />
          </>
        ) : (
          ESPERA
        )}
        <span className="text-xs text-slate-500">Antes de aprobar, revisa su cédula en el buscador de cédulas de la SEP.</span>
      </div>
    </li>
  );
}

function cuantosPedidos(especialista: Especialista): string {
  if (especialista.pedidos === 0) return "Sin pedidos todavía";
  const cuantos = `${especialista.pedidos} ${especialista.pedidos === 1 ? "pedido" : "pedidos"}`;
  return especialista.ultimoPedido ? `${cuantos} · el último el ${fechaCorta(especialista.ultimoPedido)}` : cuantos;
}

/** Quien ya puede pedir: una línea, y al tocarla sus datos y los botones. */
export function ConAcceso({ especialista, puedeAutorizar }: { especialista: Especialista; puedeAutorizar: boolean }) {
  return (
    <li id={`especialista-${especialista.id}`} className="scroll-mt-24">
      <details className="group [&>summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-slate-50 sm:px-5">
          <span className="min-w-0 flex-1 basis-56">
            <span className="block truncate font-semibold text-slate-900">{especialista.nombre}</span>
            <span className="block truncate text-xs text-slate-500">
              {especialista.negocio} · {especialista.ciudad}, {especialista.entidad}
            </span>
          </span>
          <span className="text-xs font-semibold text-slate-600">{cuantosPedidos(especialista)}</span>
          <span className="text-slate-400 transition-transform duration-150 group-open:rotate-90" aria-hidden>
            ›
          </span>
        </summary>
        <div className="space-y-3 border-t border-slate-100 bg-slate-50/60 px-4 py-4 sm:px-5">
          <DatosEspecialista especialista={especialista} />
          <p className="text-xs text-slate-500">
            Se registró el {fechaCorta(especialista.creadoEn)}
            {especialista.revisadoPor ? ` · lo aprobó ${especialista.revisadoPor} el ${fechaCorta(especialista.revisadoEn)}` : ""}
            {especialista.nota ? ` · «${especialista.nota}»` : ""}
          </p>
          {puedeAutorizar ? (
            <div className="flex flex-wrap items-start gap-2">
              <ClaveTemporal accion={claveTemporalAccion} id={especialista.id} nombre={especialista.nombre} />
              <QuitarAcceso especialista={especialista} />
            </div>
          ) : null}
        </div>
      </details>
    </li>
  );
}

/** A quien no se aprobó o se le quitó el acceso: por qué, quién y cuándo; y "Dar acceso". */
export function SinAcceso({ especialista, puedeAutorizar }: { especialista: Especialista; puedeAutorizar: boolean }) {
  const que = especialista.estatus === "rechazado" ? "No se aprobó" : "Se le quitó el acceso";
  return (
    <li id={`especialista-${especialista.id}`} className="scroll-mt-24 flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-5">
      <div className="min-w-0 flex-1 basis-64">
        <p className="truncate font-semibold text-slate-800">
          {especialista.nombre} <span className="font-normal text-slate-500">· {especialista.negocio}</span>
        </p>
        <p className="text-xs text-slate-500">
          {que}
          {especialista.revisadoPor ? ` (${especialista.revisadoPor}, ${fechaCorta(especialista.revisadoEn)})` : ""}
          {especialista.nota ? ` · «${especialista.nota}»` : ""}
          {" · "}
          <a href={`tel:${especialista.telefono}`} className="inline-flex items-center gap-1 align-middle">
            <IconoTelefono tam={11} />
            {telefonoLegible(especialista.telefono)}
          </a>
        </p>
      </div>
      {puedeAutorizar ? (
        <Autorizar
          accion={contestarEspecialistaAccion}
          campo="especialistaId"
          id={especialista.id}
          texto="Dar acceso"
          guardando="Guardando…"
          ocultos={VOLVER}
        />
      ) : null}
    </li>
  );
}
