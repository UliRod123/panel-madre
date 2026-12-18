import "server-only";

/* ============================================================================
   Los tres paneles

   El panel madre no tiene los datos del día: cada panel tiene su propia base.
   Aquí se le pide a cada uno su resumen —Producción y Rastreo en
   `/api/resumen`, Pedidos en la función `resumen-madre` de Supabase— con la
   clave que comparten (`RESUMEN_SECRETO_…` aquí = `RESUMEN_SECRETO` allá).

   Los tres se piden al mismo tiempo y cada uno por su lado: si Rastreo no
   contesta, Producción y Pedidos se ven igual y Rastreo dice qué pasó.

   Los tipos de abajo repiten lo que manda cada panel (su `src/lib/resumen.ts`
   y la migración 0058 de Pedidos). Si allá cambia algo, se cambia aquí.

   Además de los tres resúmenes, de Pedidos se lee la lista de especialistas
   que se registran en la web (función `especialistas-madre`, misma clave).

   Lo único que el panel madre contesta (no solo lee) está en
   `src/lib/solicitudes.ts`: cambios de OC, rutas y especialistas.
   ========================================================================== */

/**
 * Un cambio de orden de compra que pidieron en Producción (Marisol) y espera
 * que Meche lo autorice; o uno que se contestó hace unos minutos (se puede
 * deshacer).
 */
export type SolicitudOC = {
  id: string;
  pedido: number;
  marca: string;
  piezas: number;
  ocAntes: string | null;
  ocNueva: string;
  /** Breve: por qué se pide. */
  motivo: string;
  pedidaPor: string;
  creadaEn: string;
  /** Otros pedidos que ya tienen la OC nueva. */
  ocRepetidaEn: number[];
  estado: "pendiente" | "autorizada" | "rechazada";
  respondidaPor: string | null;
  respondidaEn: string | null;
  nota: string | null;
  sePuedeDeshacer: boolean;
};

export type ResumenProduccion = {
  panel: "produccion";
  dia: string;
  generadoEn: string;
  enCurso: {
    numero: number;
    folio: string | null;
    marca: string;
    color: string;
    piezas: number;
    urgente: boolean;
    etapa: number;
    nombreEtapa: string;
    hastaEtapa: number;
    piezasHechas: number;
    piezasDeLaEtapa: number;
    personasTrabajando: number;
  } | null;
  pedidos: {
    enCola: number;
    suspendidos: number;
    enEspera: number;
    retomar: number;
    terminadosHoy: number;
    piezasTerminadasHoy: number;
  };
  equipo: {
    total: number;
    trabajando: number;
    enPausa: number;
    suspendidas: number;
    piezasHoy: number;
    rendimientoPromedio: number | null;
  };
  personas: {
    nombre: string;
    estado: "trabajando" | "en pausa" | "por empezar" | "sin tarea" | "suspendida";
    etapa: number | null;
    piezasHoy: number;
    rendimientoHoy: number | null;
  }[];
  /** Opcional: una versión de Producción de antes de los cambios de OC no lo manda. */
  solicitudes?: SolicitudOC[];
};

export type ResumenRastreo = {
  panel: "rastreo";
  dia: string;
  generadoEn: string;
  folios: { total: number; entregados: number; porEntregar: number; conProblema: number; sinRuta: number };
  paradas: { total: number; cerradas: number; avance: number; vencidas: number; sinAcuse: number };
  borradores: number;
  enLaCalle: number;
  rezagadas: number;
  rutas: {
    chofer: string;
    estado: "PUBLICADA" | "EN_CURSO" | "CERRADA";
    total: number;
    cerradas: number;
    problemas: number;
    comiendo: boolean;
    iniciadaEn: string | null;
    cerradaEn: string | null;
  }[];
  incidencias: { chofer: string; titulo: string; estado: "FALLIDA" | "PARCIAL"; motivo: string | null; hora: string | null }[];
  /** Opcional: una versión de Rastreo de antes de las rutas por autorizar no lo manda. */
  rutasPorAutorizar?: RutaPorAutorizar[];
};

/** Una ruta que mandó Samuel en Rastreo y espera que Meche la autorice. */
export type RutaPorAutorizar = {
  id: string;
  /** "2026-12-02" */
  fecha: string;
  chofer: string;
  paradas: number;
  folios: number;
  pedidaPor: string | null;
  pedidaEn: string;
};

export type EtapaPedido = "nuevo" | "almacen" | "sinstock" | "proveedor" | "recibido" | "enviado" | "cancelado";

export type ResumenPedidos = {
  panel: "pedidos";
  dia: string;
  generadoEn: string;
  activos: number;
  porEtapa: Partial<Record<EtapaPedido, number>>;
  entraronHoy: number;
  enviadosHoy: number;
  canceladosHoy: number;
  atrasados: number;
  vencenHoy: number;
  solicitudesAbiertas: number;
  masAtrasados: { id: string; folio: string; producto: string; etapa: EtapaPedido; dias: number }[];
};

/**
 * Una óptica, optometrista u oftalmólogo que se registró en la web de
 * especialistas (franjalc.com) para pedir lentes. Nadie pide hasta que se
 * aprueba aquí. Lo manda la función `especialistas-madre` de Pedidos
 * (migración 0059).
 */
export type Especialista = {
  id: string;
  correo: string;
  nombre: string;
  negocio: string;
  profesion: string;
  cedula: string;
  /** Solo números (y un "+" si lo escribió). */
  telefono: string;
  ciudad: string;
  entidad: string;
  estatus: "pendiente" | "aprobado" | "rechazado" | "retirado";
  /** La nota de quien contestó. Si no se aprobó o se le quitó el acceso, la persona la ve en la web. */
  nota: string | null;
  /** "Meche (meche)" */
  revisadoPor: string | null;
  revisadoEn: string | null;
  creadoEn: string;
  /** Pedidos que ha hecho en la web (cada uno es un WEB-…). */
  pedidos: number;
  ultimoPedido: string | null;
};

export type ListaEspecialistas = {
  panel: "especialistas";
  generadoEn: string;
  porAprobar: number;
  aprobados: number;
  /** Los pendientes siempre; de los demás, los 500 más recientes. El más nuevo primero. */
  lista: Especialista[];
};

export type Lectura<T> =
  | { estado: "ok"; datos: T }
  | { estado: "sin-configurar"; falta: string }
  | { estado: "error"; mensaje: string };

export type Fuente = {
  clave: "produccion" | "rastreo" | "pedidos";
  nombre: string;
  /** A dónde lleva "Abrir". */
  abrir: string;
  /** De dónde se lee el resumen. */
  resumen: string;
  /** Nombre de la variable de Vercel con la clave. */
  variable: string;
  secreto: string;
};

const sinDiagonal = (url: string) => url.replace(/\/+$/, "");

/** La dirección de Producción (sin `/panel` ni `/api`). */
export function direccionDeProduccion(): string {
  return sinDiagonal(process.env.PRODUCCION_URL || "https://controldeproduccion.vercel.app");
}

/** La dirección de Rastreo (sin `/panel` ni `/api`). */
export function direccionDeRastreo(): string {
  return sinDiagonal(process.env.RASTREO_URL || "https://panel-de-rastreo.vercel.app");
}

export function fuentes(): Record<Fuente["clave"], Fuente> {
  const produccion = direccionDeProduccion();
  const rastreo = direccionDeRastreo();
  const pedidos = sinDiagonal(process.env.PEDIDOS_URL || "https://franjalc-pedidos.vercel.app");
  return {
    produccion: {
      clave: "produccion",
      nombre: "Producción",
      abrir: `${produccion}/panel`,
      resumen: `${produccion}/api/resumen`,
      variable: "RESUMEN_SECRETO_PRODUCCION",
      secreto: process.env.RESUMEN_SECRETO_PRODUCCION ?? "",
    },
    rastreo: {
      clave: "rastreo",
      nombre: "Rastreo",
      abrir: `${rastreo}/panel`,
      resumen: `${rastreo}/api/resumen`,
      variable: "RESUMEN_SECRETO_RASTREO",
      secreto: process.env.RESUMEN_SECRETO_RASTREO ?? "",
    },
    pedidos: {
      clave: "pedidos",
      nombre: "Pedidos",
      abrir: pedidos,
      resumen: process.env.PEDIDOS_RESUMEN_URL || "https://oarszkbfohniewmejjbn.supabase.co/functions/v1/resumen-madre",
      variable: "RESUMEN_SECRETO_PEDIDOS",
      secreto: process.env.RESUMEN_SECRETO_PEDIDOS ?? "",
    },
  };
}

/** El enlace que abre un pedido en la app de Pedidos (lo mismo que usan sus avisos). */
export function enlaceDePedido(id: string): string {
  return `${fuentes().pedidos.abrir}/?pedido=${encodeURIComponent(id)}`;
}

/** Un panel dormido (arranque en frío) tarda unos segundos; más de esto ya es que no contesta. */
const ESPERA_MS = 9_000;

/** De dónde se lee algo de un panel, con qué clave y cómo decirlo si falla. */
type Origen = Pick<Fuente, "nombre" | "resumen" | "variable" | "secreto"> & {
  /** Lo que debe decir `panel` en la respuesta. */
  clave: string;
  /** Qué se pide, para los avisos. De inicio, "su resumen". */
  que?: string;
  /** El aviso cuando allá todavía no existe (404). */
  apagado?: string;
};

async function leer<T extends { panel: string }>(fuente: Origen): Promise<Lectura<T>> {
  if (fuente.secreto.length < 16) return { estado: "sin-configurar", falta: fuente.variable };
  try {
    const respuesta = await fetch(fuente.resumen, {
      headers: { Authorization: `Bearer ${fuente.secreto}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(ESPERA_MS),
    });
    if (respuesta.status === 401) return { estado: "error", mensaje: `La clave no coincide. Revisa que ${fuente.variable} sea igual a la RESUMEN_SECRETO de ${fuente.nombre}.` };
    if (respuesta.status === 404) {
      return { estado: "error", mensaje: fuente.apagado ?? `${fuente.nombre} todavía no tiene su resumen encendido (falta su RESUMEN_SECRETO o publicar la versión nueva).` };
    }
    if (!respuesta.ok) return { estado: "error", mensaje: `${fuente.nombre} contestó con un error (${respuesta.status}).` };
    const datos = (await respuesta.json()) as T;
    if (datos?.panel !== fuente.clave) return { estado: "error", mensaje: `Lo que contestó ${fuente.nombre} no es ${fuente.que ?? "su resumen"}.` };
    return { estado: "ok", datos };
  } catch (error) {
    const seAcabo = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    if (!seAcabo) console.warn(fuente.que ? `${fuente.nombre}, ${fuente.que}:` : `Resumen de ${fuente.nombre}:`, error);
    return { estado: "error", mensaje: seAcabo ? `${fuente.nombre} no contestó a tiempo.` : `No se pudo llegar a ${fuente.nombre}.` };
  }
}

export async function leerLosTres() {
  const lista = fuentes();
  const [produccion, rastreo, pedidos] = await Promise.all([
    leer<ResumenProduccion>(lista.produccion),
    leer<ResumenRastreo>(lista.rastreo),
    leer<ResumenPedidos>(lista.pedidos),
  ]);
  return { fuentes: lista, produccion, rastreo, pedidos };
}

/* ── Especialistas de la web (Pedidos) ──────────────────────────────────── */

/** La función de Pedidos que da y contesta los especialistas. Misma clave que su resumen. */
export function direccionDeEspecialistas(): string {
  return process.env.PEDIDOS_ESPECIALISTAS_URL || "https://oarszkbfohniewmejjbn.supabase.co/functions/v1/especialistas-madre";
}

/** Quién se registró en la web de especialistas y cómo va cada uno. */
export async function leerEspecialistas(): Promise<Lectura<ListaEspecialistas>> {
  return leer<ListaEspecialistas>({
    clave: "especialistas",
    nombre: "Pedidos",
    resumen: direccionDeEspecialistas(),
    variable: "RESUMEN_SECRETO_PEDIDOS",
    secreto: process.env.RESUMEN_SECRETO_PEDIDOS ?? "",
    que: "la lista de especialistas",
    apagado: "Pedidos todavía no da la lista de especialistas (falta publicar su función especialistas-madre).",
  });
}

/** Los que esperan respuesta, el que más lleva esperando primero. */
export function especialistasPorAprobar(lectura: Lectura<ListaEspecialistas>): Especialista[] {
  if (lectura.estado !== "ok") return [];
  return lectura.datos.lista
    .filter((especialista) => especialista.estatus === "pendiente")
    .sort((a, b) => Date.parse(a.creadoEn) - Date.parse(b.creadoEn));
}

/* ── Lo que hay que ver primero ─────────────────────────────────────────── */

/** Lo atorado en un panel, con a dónde ir para resolverlo. */
export type Pendiente = { panel: Fuente["clave"]; tono: "mal" | "aviso"; texto: string; enlace: string; accion: string };

function cantidad(numero: number, singular: string, plural = `${singular}s`) {
  return `${numero} ${numero === 1 ? singular : plural}`;
}

/**
 * Lo que necesita atención en los tres paneles, lo más grave primero. Es la
 * razón de ser del panel madre: enterarse sin abrir cada uno.
 */
export function pendientes(lecturas: Awaited<ReturnType<typeof leerLosTres>>): Pendiente[] {
  const lista: Pendiente[] = [];
  const { produccion, rastreo, pedidos } = lecturas;
  const rastreoBase = direccionDeRastreo();
  const enRastreo = (texto: string, tono: Pendiente["tono"], enlace = `${rastreoBase}/panel`, accion = "Ver en Rastreo") =>
    lista.push({ panel: "rastreo", tono, texto, enlace, accion });
  const enPedidos = (texto: string, tono: Pendiente["tono"], accion = "Ver en Pedidos") =>
    lista.push({ panel: "pedidos", tono, texto, enlace: lecturas.fuentes.pedidos.abrir, accion });
  const enProduccion = (texto: string, tono: Pendiente["tono"], accion = "Ver en Producción") =>
    lista.push({ panel: "produccion", tono, texto, enlace: lecturas.fuentes.produccion.abrir, accion });

  if (rastreo.estado === "ok") {
    const r = rastreo.datos;
    const fallidas = r.incidencias.filter((i) => i.estado === "FALLIDA").length;
    const parciales = r.incidencias.filter((i) => i.estado === "PARCIAL").length;
    if (r.paradas.vencidas) enRastreo(`${cantidad(r.paradas.vencidas, "parada")} con la hora límite pasada`, "mal");
    if (fallidas) enRastreo(`${cantidad(fallidas, "entrega")} que no se pudo hacer`, "mal");
    if (r.paradas.sinAcuse) enRastreo(`${cantidad(r.paradas.sinAcuse, "urgente")} que el chofer no ha visto`, "mal");
    if (parciales) enRastreo(`${cantidad(parciales, "entrega")} a medias`, "aviso");
    if (r.rezagadas) enRastreo(`${cantidad(r.rezagadas, "parada")} de días anteriores sin volver a cargar`, "aviso", `${rastreoBase}/panel/pendientes`, "Cargarlas");
    if (r.folios.sinRuta) enRastreo(`${cantidad(r.folios.sinRuta, "folio")} de hoy sin ruta`, "aviso", `${rastreoBase}/panel/rutas`, "Asignarlos");
  }
  if (pedidos.estado === "ok") {
    const p = pedidos.datos;
    if (p.atrasados) enPedidos(`${cantidad(p.atrasados, "pedido atrasado", "pedidos atrasados")}`, "mal");
    if (p.vencenHoy) enPedidos(`${cantidad(p.vencenHoy, "pedido vence", "pedidos vencen")} hoy`, "aviso");
    if (p.solicitudesAbiertas) enPedidos(`${cantidad(p.solicitudesAbiertas, "solicitud", "solicitudes")} sin contestar`, "aviso", "Contestar");
  }
  if (produccion.estado === "ok") {
    const c = produccion.datos;
    if (c.pedidos.retomar) enProduccion(`${cantidad(c.pedidos.retomar, "pedido")} de días anteriores por retomar`, "mal", "Retomar");
    if (c.pedidos.suspendidos) enProduccion(`${cantidad(c.pedidos.suspendidos, "pedido suspendido", "pedidos suspendidos")}`, "aviso");
    if (c.equipo.suspendidas) enProduccion(`${cantidad(c.equipo.suspendidas, "persona suspendida", "personas suspendidas")} hoy`, "aviso", "Ver equipo");
    // "No hay pedido en curso" no va aquí: en la noche es lo normal y saldría
    // como pendiente hasta el día siguiente. Lo dice la tarjeta de Producción.
  }
  return lista.sort((a, b) => Number(a.tono === "aviso") - Number(b.tono === "aviso"));
}
