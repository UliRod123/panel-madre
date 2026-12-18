/**
 * Los especialistas de la web: leer la lista, aprobar o no, quitar el acceso y
 * dar una contraseña temporal, contra una función `especialistas-madre`
 * simulada (no se llama a Pedidos de verdad). No usa la base.
 * Ejecutar desde la raíz: npx tsx --conditions=react-server .pruebas/especialistas.ts
 */
import "dotenv/config";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { ErrorDeCaptura } from "@/lib/formulario";
import { especialistasPorAprobar, leerEspecialistas, type Especialista } from "@/lib/paneles";
import { contestarEspecialista, darClaveTemporal, type DecisionEspecialista } from "@/lib/solicitudes";

const CLAVE = "clave-de-prueba-larga-123456";
const ANA = "6f1c2b3a-1111-4a2b-9c3d-0123456789ab";
const LUIS = "7e2d3c4b-2222-4b3c-8d4e-123456789abc";
const BETY = "8a3e4d5c-3333-4c4d-9e5f-23456789abcd";
let casos = 0;

async function caso(nombre: string, comprobar: () => void | Promise<void>) {
  await comprobar();
  casos += 1;
  console.log(`✓ ${nombre}`);
}

async function falla(promesa: Promise<unknown>, texto: RegExp) {
  await assert.rejects(promesa, (error) => error instanceof ErrorDeCaptura && texto.test(error.message));
}

function especialista(id: string, nombre: string, estatus: Especialista["estatus"], creadoEn: string): Especialista {
  return {
    id, nombre, estatus, creadoEn,
    correo: `${nombre.split(" ")[0].toLowerCase()}@ejemplo.mx`, negocio: `Óptica ${nombre}`, profesion: "Optometrista",
    cedula: "1234567", telefono: "8112345678", ciudad: "Monterrey", entidad: "Nuevo León",
    nota: null, revisadoPor: null, revisadoEn: null, pedidos: 0, ultimoPedido: null,
  };
}

/** Como la manda Pedidos: el registro más nuevo primero. */
const lista = {
  panel: "especialistas",
  generadoEn: new Date().toISOString(),
  porAprobar: 2,
  aprobados: 1,
  lista: [
    especialista(LUIS, "Luis Pérez", "pendiente", "2026-12-18T15:00:00.000000+00:00"),
    especialista(BETY, "Bety Ruiz", "aprobado", "2026-12-17T09:00:00.000000+00:00"),
    especialista(ANA, "Ana López", "pendiente", "2026-12-16T18:30:00.000000+00:00"),
  ],
};

const recibido: { metodo?: string; url?: string; cuerpo?: Record<string, unknown> | null; clave?: string }[] = [];

/** Hace de la función `especialistas-madre` de Pedidos (y de una mal puesta). */
function pedidos() {
  return new Promise<{ url: string; cerrar: () => void }>((listo) => {
    const s = http.createServer((req, res) => {
      let texto = "";
      req.on("data", (pedazo) => (texto += pedazo));
      req.on("end", () => {
        const cuerpo = texto ? (JSON.parse(texto) as Record<string, unknown>) : null;
        recibido.push({ metodo: req.method, url: req.url, cuerpo, clave: req.headers.authorization });
        if (req.url === "/apagada") {
          res.writeHead(404);
          return void res.end("No encontrado");
        }
        res.setHeader("content-type", "application/json");
        if (req.headers.authorization !== `Bearer ${CLAVE}`) {
          res.writeHead(401);
          return void res.end(JSON.stringify({ error: "Clave incorrecta" }));
        }
        if (req.url === "/resumen-madre") return void res.end(JSON.stringify({ panel: "pedidos" }));
        if (req.method === "GET") return void res.end(JSON.stringify(lista));
        const base = { panel: "especialistas", generadoEn: new Date().toISOString() };
        if (cuerpo?.accion === "contestar") {
          if (cuerpo.decision === "retirar" && cuerpo.id === LUIS) {
            res.writeHead(400);
            return void res.end(JSON.stringify({ error: "Solo se le quita el acceso a quien está aprobado." }));
          }
          return void res.end(JSON.stringify({ ...base, mensaje: "Ana López ya puede pedir en la web." }));
        }
        if (cuerpo?.accion === "clave-temporal") {
          // A Ana le "falla": Pedidos contesta sin la contraseña.
          if (cuerpo.id === ANA) return void res.end(JSON.stringify({ ...base, mensaje: "Contraseña temporal para Ana López." }));
          return void res.end(JSON.stringify({ ...base, mensaje: "Contraseña temporal para Luis Pérez.", clave: "Ab3dEf7hJk" }));
        }
        res.writeHead(400);
        res.end(JSON.stringify({ error: "No se entendió lo que se pidió" }));
      });
    });
    s.listen(0, () => listo({ url: `http://127.0.0.1:${(s.address() as AddressInfo).port}`, cerrar: () => { s.closeAllConnections(); s.close(); } }));
  });
}

async function principal() {
  const servidor = await pedidos();
  const funcion = `${servidor.url}/especialistas-madre`;
  process.env.PEDIDOS_ESPECIALISTAS_URL = funcion;
  process.env.RESUMEN_SECRETO_PEDIDOS = CLAVE;
  const meche = { nombre: "Meche", usuario: "meche", autorizaCambiosOC: true, esDueno: false };
  const ultimo = () => recibido[recibido.length - 1];

  try {
    await caso("lee la lista con la misma clave del resumen de Pedidos", async () => {
      const lectura = await leerEspecialistas();
      assert.equal(lectura.estado, "ok");
      assert.equal(lectura.estado === "ok" ? lectura.datos.lista.length : 0, 3);
      assert.equal(ultimo().metodo, "GET");
      assert.equal(ultimo().clave, `Bearer ${CLAVE}`);
    });
    await caso("por aprobar: solo los pendientes, el que más lleva esperando primero", async () => {
      const por = especialistasPorAprobar(await leerEspecialistas());
      assert.deepEqual(por.map((e) => e.nombre), ["Ana López", "Luis Pérez"]);
      assert.deepEqual(especialistasPorAprobar({ estado: "error", mensaje: "x" }), []);
    });
    await caso("sin clave no se pide nada y dice qué variable falta", async () => {
      const antes = recibido.length;
      process.env.RESUMEN_SECRETO_PEDIDOS = "";
      assert.deepEqual(await leerEspecialistas(), { estado: "sin-configurar", falta: "RESUMEN_SECRETO_PEDIDOS" });
      assert.equal(recibido.length, antes);
    });
    await caso("clave equivocada: lo dice con el nombre de la variable", async () => {
      process.env.RESUMEN_SECRETO_PEDIDOS = "otra-clave-que-no-coincide";
      const lectura = await leerEspecialistas();
      assert.match(lectura.estado === "error" ? lectura.mensaje : "", /RESUMEN_SECRETO_PEDIDOS/);
      process.env.RESUMEN_SECRETO_PEDIDOS = CLAVE;
    });
    await caso("si la función no está publicada, lo dice", async () => {
      process.env.PEDIDOS_ESPECIALISTAS_URL = `${servidor.url}/apagada`;
      const lectura = await leerEspecialistas();
      assert.match(lectura.estado === "error" ? lectura.mensaje : "", /especialistas-madre/);
    });
    await caso("si contesta otra cosa (el resumen), no se toma por la lista", async () => {
      process.env.PEDIDOS_ESPECIALISTAS_URL = `${servidor.url}/resumen-madre`;
      const lectura = await leerEspecialistas();
      assert.match(lectura.estado === "error" ? lectura.mensaje : "", /no es la lista de especialistas/);
      process.env.PEDIDOS_ESPECIALISTAS_URL = funcion;
    });

    await caso("sin «Autoriza cambios» no se manda nada (el dueño sí puede)", async () => {
      const antes = recibido.length;
      await falla(contestarEspecialista({ id: ANA, decision: "aprobar", cuenta: { ...meche, autorizaCambiosOC: false } }), /no autoriza/);
      await falla(darClaveTemporal({ id: LUIS, cuenta: { ...meche, autorizaCambiosOC: false } }), /no autoriza/);
      assert.equal(recibido.length, antes);
      await contestarEspecialista({ id: ANA, decision: "aprobar", cuenta: { ...meche, autorizaCambiosOC: false, esDueno: true } });
      assert.equal(recibido.length, antes + 1);
    });
    await caso("un id que no es de un registro ni una respuesta rara llegan a Pedidos", async () => {
      const antes = recibido.length;
      await falla(contestarEspecialista({ id: "../../otra", decision: "aprobar", cuenta: meche }), /No se encontró ese registro/);
      await falla(darClaveTemporal({ id: "cmx4abcdef0000aaaa1111bbbb", cuenta: meche }), /No se encontró ese registro/);
      await falla(contestarEspecialista({ id: ANA, decision: "borrar" as DecisionEspecialista, cuenta: meche }), /No se entendió/);
      assert.equal(recibido.length, antes);
    });
    await caso("aprobar manda quién contesta y ninguna nota", async () => {
      const mensaje = await contestarEspecialista({ id: ANA, decision: "aprobar", nota: "nota interna", cuenta: meche });
      assert.match(mensaje, /ya puede pedir/);
      assert.equal(ultimo().metodo, "POST");
      assert.equal(ultimo().url, "/especialistas-madre");
      assert.equal(ultimo().clave, `Bearer ${CLAVE}`);
      assert.deepEqual(ultimo().cuerpo, { accion: "contestar", id: ANA, decision: "aprobar", nota: null, quien: { nombre: "Meche", usuario: "meche" } });
    });
    await caso("no aprobar manda la nota limpia (la persona la ve en la web)", async () => {
      await contestarEspecialista({ id: LUIS, decision: "rechazar", nota: "  Falta   la\ncédula  ", cuenta: meche });
      assert.equal(ultimo().cuerpo?.nota, "Falta la cédula");
      await contestarEspecialista({ id: LUIS, decision: "rechazar", nota: "x".repeat(500), cuenta: meche });
      assert.equal(String(ultimo().cuerpo?.nota).length, 200);
      await contestarEspecialista({ id: LUIS, decision: "rechazar", nota: "   ", cuenta: meche });
      assert.equal(ultimo().cuerpo?.nota, null);
    });
    await caso("lo que contesta Pedidos se enseña tal cual", async () => {
      await falla(contestarEspecialista({ id: LUIS, decision: "retirar", cuenta: meche }), /Solo se le quita el acceso a quien está aprobado/);
    });
    await caso("contraseña temporal: regresa la que inventó Pedidos", async () => {
      const { mensaje, clave } = await darClaveTemporal({ id: LUIS, cuenta: meche });
      assert.equal(clave, "Ab3dEf7hJk");
      assert.match(mensaje, /Luis/);
      assert.deepEqual(ultimo().cuerpo, { accion: "clave-temporal", id: LUIS, quien: { nombre: "Meche", usuario: "meche" } });
    });
    await caso("si Pedidos no regresa la contraseña, lo dice", async () => {
      await falla(darClaveTemporal({ id: ANA, cuenta: meche }), /no regresó la contraseña/);
    });
    await caso("clave equivocada, sin clave o Pedidos sin contestar: avisos claros", async () => {
      process.env.RESUMEN_SECRETO_PEDIDOS = "otra-clave-larga-de-prueba-99";
      await falla(contestarEspecialista({ id: ANA, decision: "aprobar", cuenta: meche }), /no coincide \(RESUMEN_SECRETO_PEDIDOS\)/);
      process.env.RESUMEN_SECRETO_PEDIDOS = "";
      await falla(darClaveTemporal({ id: LUIS, cuenta: meche }), /Falta conectar Pedidos/);
      process.env.RESUMEN_SECRETO_PEDIDOS = CLAVE;
      process.env.PEDIDOS_ESPECIALISTAS_URL = `${servidor.url}/apagada`;
      await falla(contestarEspecialista({ id: ANA, decision: "aprobar", cuenta: meche }), /todavía no tiene esta función/);
      process.env.PEDIDOS_ESPECIALISTAS_URL = "http://127.0.0.1:9";
      await falla(contestarEspecialista({ id: ANA, decision: "aprobar", cuenta: meche }), /No se pudo llegar|no contestó/);
      const lectura = await leerEspecialistas();
      assert.equal(lectura.estado, "error", "si Pedidos no contesta, la lectura dice qué pasó (no truena)");
    });
  } finally {
    servidor.cerrar();
  }
  console.log(`\n${casos} casos bien.`);
}

principal().catch((error) => {
  console.error(error);
  process.exit(1);
});
