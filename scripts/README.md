# Card tooling

Scripts para mantener `public/assets/json/cartas_<format>.json` y migrar las
imagenes a BunnyCDN. Node >= 20.19 (usa `fetch` nativo, sin dependencias).

Todos los comandos se corren desde `myl_app_web_react/`.

## 0. Setup BunnyCDN (una vez)

1. Crea una cuenta en BunnyCDN.
2. Crea un **Storage Zone** (ej. `myl-cards`).
3. Crea un **Pull Zone** conectado a ese Storage Zone. Su hostname publico es
   algo como `myl-cards.b-cdn.net`.
4. Copia `scripts/.env.example` a `scripts/.env` y completa:
   - `BUNNY_STORAGE_ZONE`, `BUNNY_STORAGE_KEY` (password del storage zone),
     `BUNNY_STORAGE_HOST` (region), `BUNNY_PULLZONE_HOST`.

`scripts/.env`, `scripts/data/` y `scripts/images/` estan en `.gitignore`.

## 1. Merge del catalogo (agrega nuevas + refresca existentes)

```bash
node scripts/merge-cards.mjs pb --dry   # genera cartas_pb.preview.json para revisar
node scripts/merge-cards.mjs pb         # sobrescribe cartas_pb.json
```

Por defecto lee el export desde `scripts/source/pb_mazos.json`.
Para otra ruta: `node scripts/merge-cards.mjs pb API_JSON="ruta/al/export.json"`.

Que hace:
- Matchea por `id`.
- Existentes: solo sincroniza `cardCategory` desde el API (null cuando no tiene).
- Preserva todo lo demas local (incl. `imageUrl` en Bunny, `product`, `interactions`,
  `moreThan3`, `isNewest`, `isRework`, `isReworked`, `unique`, edition/game curados).
- Nuevas: se construyen con el esquema local + `cardCategory`, anteponidas por id desc.
- `cardCategory.sortOrder` se conserva desde `scripts/card-category-sortorders-<format>.json`
  (el export de mazos no trae ese campo). Solo **Oros Iniciales Teams** usa `sortOrder: 0`;
  categorias nuevas reciben el siguiente entero tras el maximo existente.

Si un merge dejo todos los `sortOrder` en 0:

```bash
node scripts/restore-card-category-sortorder.mjs pb
```

## 2. Migrar imagenes a BunnyCDN

```bash
node scripts/download-images.mjs pb      # baja imagenes a scripts/images/ + manifest
node scripts/upload-bunny.mjs pb         # sube a Bunny + genera image-map-pb.json
node scripts/rewrite-image-urls.mjs pb   # reemplaza imageUrl en cartas_pb.json
```

- `download-images.mjs` y `upload-bunny.mjs` reanudan automaticamente: si vuelves
  a correrlos, saltan lo ya hecho y reintentan lo fallido (`--force` para rehacer).
- `--concurrency=N` ajusta el paralelismo (default 8).
- `rewrite-image-urls.mjs --dry` escribe `cartas_pb.preview.json`.

## 3. Verificar

```bash
node scripts/verify-cards.mjs pb
npm run dev   # revisar Collection / DeckBuilder cargando desde Bunny
```

Verifica: `total` == cantidad de cartas, sin ids duplicados, sin URLs
`cdn.mazos.cl` restantes, todas con `type`.

## 4. Consolidar las ediciones hechas en la web

Desde la web, el admin puede editar, crear y ocultar cartas (Cartas) y marcar
reworks (Reworks). Esos cambios se guardan en Supabase (`card_overrides` y
`card_rework_overrides`) y la web los aplica sobre el catálogo al cargarlo.
Este script los escribe en `cartas_<format>.json`:

```bash
node scripts/consolidate-card-edits.mjs pb --dry            # cartas_pb.preview.json para revisar
node scripts/consolidate-card-edits.mjs pb                  # actualiza cartas_pb.json
node scripts/consolidate-card-edits.mjs pb --upload --clear # además sube al bucket y vacía las ediciones
```

- Corrélo **antes** de `merge-cards.mjs` y de subir el JSON, así las ediciones de la web
  quedan en el archivo y no dependen solo de Supabase.
- `--upload` sube el JSON al bucket `card-catalogs`; `--clear` (solo junto con `--upload`)
  borra de Supabase las ediciones ya incluidas. Una edición que cambió mientras corría el
  script no se borra. Ambos necesitan `SUPABASE_SERVICE_ROLE_KEY` en `scripts/.env`.
- `--from-bucket` parte del JSON del bucket en vez del archivo local.
- Las cartas **ocultas** quedan en Supabase (se pueden volver a mostrar desde la web);
  con `--drop-hidden` se quitan del JSON y su fila se borra con `--clear`.
- **Desde la web:** en Cartas (admin), «Guardar en el catálogo» hace lo mismo que
  `--upload --clear` sobre el JSON del bucket (guarda antes una copia en `backups/`).
  Después trae ese archivo al repo con:

  ```bash
  node scripts/consolidate-card-edits.mjs pb --pull   # copia cartas_pb.json del bucket al archivo local
  ```

  Hazlo antes de `merge-cards.mjs`, o al subir tu archivo local borrarías lo guardado desde la web.
- Las cartas creadas en la web mantienen su id (900000001 en adelante): las carpetas y
  mazos de los usuarios guardan ese id, así que no se renumeran.
