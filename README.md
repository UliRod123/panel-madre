# Panel Madre

Cómo va el día en **Producción**, **Rastreo** y **Pedidos**, en una sola
pantalla y sin abrir cada panel. Es para el dueño y las jefas: cada quien entra
con su usuario y su PIN, y todos ven lo mismo.

- **/panel** (Hoy): arriba, **Lo que hay que ver** — lo atorado en los tres
  paneles, lo más grave primero (entregas que no se pudieron, pedidos
  atrasados, pedidos de días anteriores por retomar…). Abajo, una tarjeta por
  panel con sus cifras de hoy y el botón **Abrir** que lleva a ese panel.
  Se actualiza sola cada minuto mientras se tenga a la vista.
- **/panel/especialistas**: las ópticas y optometristas que se registran en la
  web de especialistas para pedir lentes. Aquí se aprueban (nadie pide antes),
  se les quita el acceso o se les da una contraseña temporal.
- **/panel/cuentas** (solo el dueño): dar de alta a las jefas, cambiar PIN,
  desactivar cuentas y decir quién **autoriza cambios** (OC de Producción,
  rutas de Rastreo y especialistas de la web; de inicio, Meche; el dueño
  siempre puede).

## Lo que hay que ver: un renglón por cosa, con su botón

Arriba de las tarjetas, todo lo que pide atención en los tres paneles, lo más
grave primero, cada renglón con su botón:

- **Por autorizar** (se contesta aquí mismo): los cambios de orden de compra de
  Producción, las **rutas que mandó Samuel** en Rastreo (quién, de qué chofer,
  para qué día, cuántas paradas y folios; **Ver la ruta**, **Autorizar** —se
  publica al chofer— o **No autorizar** con una nota) y los **especialistas que
  se registraron en la web** (quién, profesión, negocio, ciudad y cédula; **Ver
  sus datos**, **Aprobar** o **No aprobar** con una nota que verá en la web).
- **Lo atorado** en cada panel, con el botón que lleva a resolverlo: *Retomar*,
  *Cargarlas*, *Asignarlos*, *Contestar*, *Ver en …*.

Las tarjetas de abajo enseñan tres cifras por panel; el detalle (equipo,
choferes, etapas) se abre al tocarlo.

## Cambios de orden de compra (Producción)

En Producción la orden de compra de un pedido no se cambia directo: Marisol la
pide («⋯ › Cambiar orden de compra») con la OC correcta y un motivo breve. Aquí
sale primero en **Lo que hay que ver** («1 por autorizar»): quién la pide, de
qué OC a cuál, el pedido y el **porqué** en una línea (y un aviso si otra orden
ya tiene esa OC).

- Quien tiene **Autoriza cambios** (Cuentas) y el dueño ven **Autorizar** y **No
  autorizar** (con una nota opcional que le llega a quien la pidió). Las demás
  cuentas la ven sin botones.
- Lo contestado se queda unos minutos con **Deshacer**, por si se tocó el botón
  equivocado.
- Es lo único que el panel madre contesta en otro panel: manda la respuesta a
  `POST /api/solicitudes/[id]` de Producción con la misma
  `RESUMEN_SECRETO_PRODUCCION`, y Producción revisa que nadie conteste la suya
  (por usuario y nombre) y cambia la OC. Aquí no se guarda nada
  (`src/lib/solicitudes.ts`).
- Prueba: `npx tsx --conditions=react-server .pruebas/cambios-de-oc.ts`.

## Especialistas de la web (Pedidos)

Ópticas, optometristas y oftalmólogos se registran en la web de especialistas
(franjalc.com) para pedir lentes con su graduación. **Nadie pide hasta que se
aprueba aquí.** Sus pedidos llegan a Pedidos en **Mostrador**, uno por producto,
con el número del carrito (WEB-1001, WEB-1002…) en la referencia.

- En **Hoy**, cada registro nuevo sale en **Lo que hay que ver** con **Aprobar**
  y **No aprobar**. En **Especialistas** está la ficha completa (profesión,
  negocio, cédula, teléfono con WhatsApp, correo, ciudad): antes de aprobar,
  revisar la cédula en el buscador de cédulas de la SEP.
- **Con acceso**: quienes ya pueden pedir, con cuántos pedidos llevan. Al
  tocarlos: **Contraseña temporal** (para quien olvidó la suya: se enseña una
  sola vez para dársela por WhatsApp; la de antes deja de servir) y **Quitar
  acceso** (con una nota que verá en la web; se le cierra la sesión).
- **Sin acceso**: los no aprobados y a quienes se les quitó, con el porqué; con
  **Dar acceso** se les vuelve a abrir.
- Contestan las mismas cuentas que autorizan cambios (Meche y el dueño). Las
  demás ven la lista sin botones.
- Todo vive en Pedidos (migración `0059_especialistas_de_la_web.sql` y la
  función `especialistas-madre`), con la misma `RESUMEN_SECRETO_PEDIDOS`. Aquí no
  se guarda nada: ni los datos, ni las respuestas, ni la contraseña temporal,
  que llega directo a la pantalla de quien la pidió y no pasa por la URL.
- Si la lista no se puede leer, en Hoy sale un renglón que lo dice; lo demás se
  ve igual.
- Prueba: `npx tsx --conditions=react-server .pruebas/especialistas.ts`.

## Cómo funciona

El panel madre **no tiene los datos** ni entra a las bases de los otros
paneles. A cada uno le pide su resumen ya contado, de solo lectura, con una
clave que comparten:

| Panel | De dónde lee | Clave aquí | Clave allá |
|---|---|---|---|
| Producción | `https://controldeproduccion.vercel.app/api/resumen` | `RESUMEN_SECRETO_PRODUCCION` | `RESUMEN_SECRETO` en Vercel de Producción |
| Rastreo | `https://panel-de-rastreo.vercel.app/api/resumen` | `RESUMEN_SECRETO_RASTREO` | `RESUMEN_SECRETO` en Vercel de Rastreo |
| Pedidos | función `resumen-madre` de Supabase | `RESUMEN_SECRETO_PEDIDOS` | secreto `RESUMEN_SECRETO` de la función en Supabase |

De Pedidos también se lee la lista de especialistas de la web, de la función
`especialistas-madre` (`PEDIDOS_ESPECIALISTAS_URL`), con la misma
`RESUMEN_SECRETO_PEDIDOS`.

Si un panel no contesta o la clave no coincide, su tarjeta lo dice y los otros
dos se siguen viendo igual. Ninguno de los tres paneles cambia su forma de
trabajar.

De Pedidos solo llegan folio, producto, etapa y días de retraso; nada del
cliente ni de su graduación. Cada pedido atrasado abre directo en la app de
Pedidos, con su sesión de siempre.

## Publicar

1. **Los tres paneles con su resumen.** Llevar a `main` las ramas que agregan
   el resumen en `panel-de-cajas` y `panel-de-rastreo`. En Pedidos, aplicar la
   migración `0058_resumen_para_el_panel_madre.sql` y desplegar la función
   `resumen-madre` con `verify_jwt: false` (ver su README). Para los
   especialistas de la web: la migración `0059_especialistas_de_la_web.sql` y la
   función `especialistas-madre`, también con `verify_jwt: false` (usa la misma
   clave que `resumen-madre`).
2. **Tres claves**, una por panel: `openssl rand -base64 32` tres veces.
   - En Vercel de Producción: `RESUMEN_SECRETO` = clave 1.
   - En Vercel de Rastreo: `RESUMEN_SECRETO` = clave 2.
   - En Supabase (Pedidos): `supabase secrets set RESUMEN_SECRETO=<clave 3>`.
   Volver a desplegar Producción y Rastreo para que tomen la variable.
3. **Este proyecto en Vercel**: importar el repositorio, crear una base Postgres
   nueva desde Storage (no la de ningún otro panel) y poner:
   - `AUTH_SECRET` (`openssl rand -base64 32`), `ZONA_HORARIA=America/Mexico_City`
   - `RESUMEN_SECRETO_PRODUCCION` = clave 1, `RESUMEN_SECRETO_RASTREO` = clave 2,
     `RESUMEN_SECRETO_PEDIDOS` = clave 3
   - Opcional: `CLAVE_INSTALACION`, que se pide en el primer arranque.
   Las direcciones de los paneles ya vienen puestas; solo se cambian
   (`PRODUCCION_URL`, `RASTREO_URL`, `PEDIDOS_URL`, `PEDIDOS_RESUMEN_URL`,
   `PEDIDOS_ESPECIALISTAS_URL`, `WEB_ESPECIALISTAS_URL`) si alguno cambia de
   dominio.
4. Desplegar: el build aplica las migraciones solo (`scripts/migrar.mjs`).
5. Abrir la dirección: sale **Primer arranque** para crear la cuenta del dueño.
   Desaparece en cuanto se guarda. Después, en **Cuentas**, dar de alta a
   Meche, Marisol y las demás.

Las claves nunca van en el código ni en el chat: solo en Vercel y en Supabase.

## Local

```bash
npm install
npx prisma migrate deploy
npm run dev
```

`.env` necesita `DATABASE_URL` hacia un Postgres local. Para ver tarjetas con
datos, apuntar `PRODUCCION_URL` / `RASTREO_URL` a los otros paneles corriendo en
local con la misma `RESUMEN_SECRETO`.

Pruebas (cuentas, freno de PIN, lectura de los tres con un panel caído; los
cambios de OC con un Producción simulado en `.pruebas/cambios-de-oc.ts`; y los
especialistas con un Pedidos simulado en `.pruebas/especialistas.ts`):

```bash
npx tsx --conditions=react-server .pruebas/cuentas-y-resumen.ts
```

Antes de entregar: `npx tsc --noEmit` y `npx next build`.
