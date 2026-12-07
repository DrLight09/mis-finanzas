#!/usr/bin/env bash

set -e
cd "$(git rev-parse --show-toplevel)"

RAMA="main"
REMOTO="origin"

# ---------------------------------------------------------------
# Comprobaciones iniciales
# ---------------------------------------------------------------

# Solo trabajar en main.
if [ "$(git branch --show-current)" != "$RAMA" ]; then
  echo "Error: este comando solo funciona en la rama $RAMA."
  exit 1
fi

# No continuar si hay una operación Git pendiente.
git_dir=$(git rev-parse --git-dir)

if [ -d "$git_dir/rebase-merge" ] ||
   [ -d "$git_dir/rebase-apply" ] ||
   [ -f "$git_dir/MERGE_HEAD" ] ||
   [ -f "$git_dir/CHERRY_PICK_HEAD" ] ||
   [ -f "$git_dir/REVERT_HEAD" ]; then
  echo "Hay una operación Git pendiente. Resuélvela antes de continuar."
  exit 1
fi

# ---------------------------------------------------------------
# Funciones
# ---------------------------------------------------------------

# Integra los cambios remotos y sube. Reintenta si alguien subió
# algo justo en medio. Si hay conflicto, deshace el rebase y deja
# tu commit intacto en local (no se pierde nada).
subir_con_reintentos() {
  local intento
  for intento in 1 2 3; do
    echo
    echo "=== Integrando cambios recientes de GitHub (intento $intento/3) ==="

    if ! git pull --rebase "$REMOTO" "$RAMA"; then
      echo
      echo "Conflicto al integrar los cambios de GitHub con los tuyos."
      echo "Archivos en conflicto:"
      git diff --name-only --diff-filter=U | sed 's/^/  - /'
      git rebase --abort || true
      echo
      echo "Rebase cancelado. Tus archivos y tu commit siguen intactos en local."
      echo "Para resolverlo manualmente:"
      echo "  git pull --rebase $REMOTO $RAMA"
      echo "  (edita los archivos en conflicto, luego: git add . && git rebase --continue)"
      echo "  git push $REMOTO $RAMA"
      return 1
    fi

    echo
    echo "=== Subiendo cambios ==="
    if git push "$REMOTO" "$RAMA"; then
      return 0
    fi

    echo "El push fue rechazado (alguien subió cambios justo ahora). Reintentando..."
  done

  echo "No se pudo subir tras 3 intentos. Tu commit sigue guardado en local."
  echo "Vuelve a ejecutar bash subir.sh en un momento."
  return 1
}

# Sin cambios locales sin guardar: sincroniza en la dirección correcta.
sincronizar_sin_cambios() {
  git fetch --quiet "$REMOTO" "$RAMA"
  local adelante atras
  read -r adelante atras < <(git rev-list --left-right --count "HEAD...$REMOTO/$RAMA")

  if [ "$adelante" -eq 0 ] && [ "$atras" -eq 0 ]; then
    echo "Todo está al día con GitHub."
  elif [ "$adelante" -eq 0 ]; then
    echo "GitHub tiene $atras commit(s) nuevo(s). Descargando..."
    git pull --ff-only "$REMOTO" "$RAMA"
    echo "Copia local sincronizada."
  else
    echo "Tienes $adelante commit(s) local(es) sin subir."
    subir_con_reintentos
    echo "Commits locales subidos."
  fi
}

# ---------------------------------------------------------------
# Flujo principal
# ---------------------------------------------------------------

echo "=== Comprobando estado del repositorio ==="

# Si no hay cambios en archivos, solo sincronizar.
if [ -z "$(git status --porcelain)" ]; then
  echo "No hay cambios locales."
  sincronizar_sin_cambios
  exit 0
fi

# ---------------------------------------------------------------
# Verificación antes de commitear
# ---------------------------------------------------------------
# Corre sobre el árbol de trabajo (lo que se va a subir), ANTES de
# preparar nada: si algo falla no se toca el área de preparación.
# Orden: tests → smokes → mapa-codigo.md. (sw.js NO se sella aquí: el sello se escribe en el despliegue,
# en dist/, por el job «deploy» de .github/workflows/ci.yml; ver scripts/preparar-despliegue.js.)
#   · Las pruebas solo se saltan si TODO lo cambiado es documentación
#     (*.md). Para una emergencia: SALTAR_PRUEBAS=1 bash subir.sh

# Corre un comando guardando su salida; si pasa, muestra solo el resumen
# (últimas líneas); si falla, muestra las pruebas rotas y el final del log.
# --- Memoria de pasos aprobados + reintento automático -------------------------------------------------
# Problema: en una PC lenta las pruebas en navegador a veces fallan por lentitud (no por el código) y, al repetir subir.sh, se volvía a
# correr TODO desde cero. Ahora:
#   · Cada paso aprobado se recuerda con una «huella» de los archivos (nombres + contenido, sin mapa-codigo.md). Si repites subir.sh sin
#     haber cambiado nada, los pasos ya aprobados se saltan y solo se repite el que falló.
#   · Los pasos de navegador y los tests se reintentan solos (REINTENTOS=2 / 1) antes de darse por fallidos.
#   · VERIFICAR_DESDE_CERO=1 bash subir.sh ignora la memoria y corre todo.
VERIFICADO_DIR="node_modules/.cache/subir-verificado"
huella_arbol() {
  git ls-files -co --exclude-standard -z | grep -zv '^mapa-codigo\.md$' | xargs -0 sha1sum 2>/dev/null | sha1sum | cut -d' ' -f1
}

ejecutar_paso() {
  local titulo=$1 marca="" n intentos=$(( ${REINTENTOS:-0} + 1 ))
  if [ -n "${HUELLA_ARBOL:-}" ] && [ "${VERIFICAR_DESDE_CERO:-0}" != "1" ]; then
    marca="$VERIFICADO_DIR/$HUELLA_ARBOL/$(printf '%s' "$titulo" | sha1sum | cut -c1-16)"
    if [ -f "$marca" ]; then
      echo "— $titulo"
      echo "    ✔ ya aprobado con estos mismos archivos: se omite"
      return 0
    fi
  fi
  for n in $(seq 1 "$intentos"); do
    if _paso_una_vez "$@"; then
      if [ -n "$marca" ]; then mkdir -p "$(dirname "$marca")" && : >"$marca"; fi
      return 0
    fi
    if [ "$n" -lt "$intentos" ]; then
      echo "    ↻ Reintentando solo ($n/$((intentos - 1))): suele ser la lentitud de la PC, no el código"
    fi
  done
  return 1
}

_paso_una_vez() {
  local titulo=$1; shift
  local log; log=$(mktemp)
  local inicio=$SECONDS
  echo "— $titulo"
  # El comando corre en segundo plano; mientras tanto, si HEARTBEAT=1, se imprime una línea de progreso cada 10 s
  # (tiempo y cuántas pruebas ya terminaron), para saber que sigue vivo. TIEMPO_MAXIMO (s) corta un paso colgado.
  local limite=${TIEMPO_MAXIMO:-1200}
  local cmd=("$@")
  if command -v timeout >/dev/null 2>&1; then cmd=(timeout "$limite" "$@"); fi
  "${cmd[@]}" >"$log" 2>&1 &
  local pid=$!
  local ultimo=0
  while kill -0 "$pid" 2>/dev/null; do
    sleep 1
    if [ "${HEARTBEAT:-0}" = "1" ] && [ $((SECONDS - ultimo)) -ge 10 ]; then
      ultimo=$SECONDS
      local hechas; hechas=$(grep -cE '^\s*(ok [0-9]|not ok [0-9]|✔|✖)' "$log" 2>/dev/null || true)
      echo "    … $((SECONDS - inicio)) s · $hechas pruebas terminadas"
    fi
  done
  local codigo=0
  wait "$pid" || codigo=$?
  if [ "$codigo" -eq 0 ]; then
    # Resumen: las líneas «# tests/pass/fail» de node --test, o las últimas 2 líneas de cualquier otro comando.
    if grep -qE '^# tests ' "$log"; then
      grep -E '^# (tests|pass|fail) ' "$log" | sed 's/^/    /'
    else
      tail -n 2 "$log" | sed 's/^/    /'
    fi
    echo "    ✔ listo en $((SECONDS - inicio)) s"
    rm -f "$log"
    return 0
  fi
  if [ "$codigo" -eq 124 ]; then
    echo "    TIEMPO AGOTADO ($limite s): el paso se cortó. Si tu PC es lenta: TIEMPO_MAXIMO=3000 bash subir.sh"
  fi
  echo "    FALLÓ: $titulo"
  if grep -q 'failing tests:' "$log"; then
    # node --test: solo el bloque final con las pruebas rotas (el resto es ruido de logs esperados).
    sed -n '/failing tests:/,$p' "$log" | head -60 | sed 's/^/    /'
  else
    grep -E '^not ok|^\s+not ok|❌|Error|error:' "$log" | head -25 | sed 's/^/    /' || true
    echo "    ... (final del log)"
    tail -n 25 "$log" | sed 's/^/    /'
  fi
  rm -f "$log"
  return 1
}

# Tests archivo por archivo, mostrando «[n/total] archivo ✔ s». Es el modo en fila: da progreso real (node --test no imprime
# nada de un archivo hasta que ese archivo termina) y usa poca memoria. Devuelve 1 si algún archivo falla.
tests_en_fila() {
  local archivos=(tests/*.test.js) total n=0 pasan=0 fallan=0 fallidos=()
  total=${#archivos[@]}
  echo "— Tests unitarios, archivo por archivo ($total archivos)"
  local f log inicio p
  for f in "${archivos[@]}"; do
    n=$((n + 1)); inicio=$SECONDS; log=$(mktemp)
    # Memoria por archivo: si ya pasó con estos mismos archivos, se salta. Si falla, se reintenta una vez (PC lenta).
    local marca=""
    if [ -n "${HUELLA_ARBOL:-}" ] && [ "${VERIFICAR_DESDE_CERO:-0}" != "1" ]; then
      marca="$VERIFICADO_DIR/$HUELLA_ARBOL/test-$(basename "$f")"
      if [ -f "$marca" ]; then
        printf '    [%d/%d] %s ✔ ya aprobado, se omite\n' "$n" "$total" "$(basename "$f")"
        pasan=$((pasan + 1)); rm -f "$log"; continue
      fi
    fi
    if node --test "$f" >"$log" 2>&1 || { echo "    ↻ $(basename "$f") falló: reintentando una vez"; node --test "$f" >"$log" 2>&1; }; then
      p=$(grep -E '^# pass ' "$log" | awk '{print $3}'); pasan=$((pasan + ${p:-0}))
      printf '    [%d/%d] %s ✔ %d s\n' "$n" "$total" "$(basename "$f")" $((SECONDS - inicio))
      if [ -n "$marca" ]; then mkdir -p "$(dirname "$marca")" && : >"$marca"; fi
    else
      fallan=$((fallan + 1)); fallidos+=("$f")
      printf '    [%d/%d] %s ✖ FALLÓ\n' "$n" "$total" "$(basename "$f")"
      sed -n '/failing tests:/,$p' "$log" | head -40 | sed 's/^/        /'
    fi
    rm -f "$log"
  done
  echo "    # pass $pasan"
  echo "    # fail $fallan"
  [ "$fallan" -eq 0 ]
}

# Pruebas en navegador real (npm run navegador): necesitan el Chromium de Playwright. Se instala solo la primera vez (o cuando cambia la
# versión de playwright), ~150 MB. Si no se puede instalar (sin red), se avisa y se omite el paso: el CI de GitHub lo corre igual antes de desplegar.
chromium_listo() {
  node -e "process.exit(require('fs').existsSync(require('playwright').chromium.executablePath())?0:1)" >/dev/null 2>&1 && return 0
  echo "— Instalando Chromium para las pruebas en navegador real (solo la primera vez)…"
  npx --no-install playwright install chromium >/dev/null 2>&1 || npx playwright install chromium >/dev/null 2>&1
  node -e "process.exit(require('fs').existsSync(require('playwright').chromium.executablePath())?0:1)" >/dev/null 2>&1
}
paso_navegador() {
  if chromium_listo; then
    REINTENTOS=2 ejecutar_paso "Navegador real: axe, foco y rendimiento (npm run navegador)" npm run --silent navegador &&
    REINTENTOS=2 ejecutar_paso "Saldos nunca negativos (npm run saldos)" npm run --silent saldos &&
    REINTENTOS=2 ejecutar_paso "Buscador global (npm run buscador)" npm run --silent buscador &&
    REINTENTOS=2 ejecutar_paso "Archivar personas (npm run archivar)" npm run --silent archivar &&
    REINTENTOS=2 ejecutar_paso "Escenarios de Inicio en la página real (npm run escenarios)" npm run --silent escenarios
  else
    echo "    ⚠ No se pudo instalar Chromium: se omite «npm run navegador» (el CI lo corre antes de desplegar)."
  fi
}

verificar() {
  # Archivos cambiados (modificados, nuevos, borrados), uno por línea.
  local cambiados
  cambiados=$(git status --porcelain --untracked-files=all | sed -E 's/^...//; s/^.* -> //; s/^"//; s/"$//')

  # ¿Hay algo que no sea documentación?
  if ! echo "$cambiados" | grep -Evq '\.md$'; then
    echo "Solo hay cambios de documentación (.md): no hace falta correr pruebas."
    return 0
  fi

  if [ "${SALTAR_PRUEBAS:-0}" = "1" ]; then
    echo "AVISO: SALTAR_PRUEBAS=1, se omiten las verificaciones."
    return 0
  fi

  echo
  echo "=== Verificando antes de commitear ==="

  if ! command -v node >/dev/null 2>&1; then
    echo "Error: se necesita Node.js >= 20 (ver package.json -> engines)."
    return 1
  fi
  if [ ! -d node_modules/jsdom ] || [ ! -d node_modules/typescript ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
    echo "Faltan dependencias de desarrollo o cambió package-lock.json. Instalando..."
    # npm ci instala EXACTAMENTE lo del package-lock.json (npm install podía modificar el lockfile y entrarlo al commit).
    if ! npm ci --no-audit --no-fund --silent; then
      echo "Error: no se pudo hacer npm ci."
      return 1
    fi
  fi

  HUELLA_ARBOL=$(huella_arbol || true)
  export HUELLA_ARBOL
  # Memoria: solo se guardan las 5 huellas más recientes.
  if [ -d "$VERIFICADO_DIR" ]; then ls -1t "$VERIFICADO_DIR" 2>/dev/null | tail -n +6 | while read -r viejo; do rm -rf "${VERIFICADO_DIR:?}/$viejo"; done; fi

  local toca_js_o_index toca_mapa
  toca_js_o_index=$(echo "$cambiados" | grep -E '^(index\.html$|js/|css/|icons/|sw\.js$|manifest\.webmanifest$)' || true)
  toca_mapa=$(echo "$cambiados" | grep -E '^(js/|index\.html$|scripts/generar-mapa\.js$)' || true)


  # 2 y 3. Tests unitarios y pruebas de humo EN PARALELO (son independientes y solo leen el
  #    código): los humos (~12 s) corren mientras terminan los tests (~40 s), y el
  #    resultado es el mismo. Los humos solo corren si cambió código de la app.
  # En PCs lentas (menos de 4 núcleos) o con SIN_PARALELO=1 todo corre en fila: en paralelo competirían por CPU y memoria
  # y la máquina puede congelarse o reiniciarse. En PCs normales los humos corren mientras terminan los tests.
  local nucleos; nucleos=$(nproc 2>/dev/null || echo "${NUMBER_OF_PROCESSORS:-4}")
  local paralelo=1
  if [ "${SIN_PARALELO:-0}" = "1" ] || [ "$nucleos" -lt 4 ]; then paralelo=0; fi
  # Modo en fila: los archivos de prueba se ejecutan de a uno (tests_en_fila). Por defecto node lanza varios a la vez;
  # en una PC con poca memoria el sistema puede matar uno de ellos (síntoma: «Promise resolution is still pending…» tras minutos).


  local log_humo="" pid_humo=""
  local ok_tests=0 ok_humo=0
  if [ -n "$toca_js_o_index" ] && [ "$paralelo" -eq 1 ]; then
    log_humo=$(mktemp)
    (
      REINTENTOS=2 ejecutar_paso "Humo: página completa (npm run smoke)" npm run --silent smoke &&
      REINTENTOS=2 ejecutar_paso "Humo: Wrapped (npm run smoke:wrapped)" npm run --silent smoke:wrapped &&
      REINTENTOS=2 ejecutar_paso "Humo: huella y cierre (npm run smoke:cierre)" npm run --silent smoke:cierre &&
      paso_navegador
    ) >"$log_humo" 2>&1 &
    pid_humo=$!
    echo "— (las pruebas de humo corren en paralelo con los tests)"
  elif [ -z "$toca_js_o_index" ]; then
    echo "— Sin cambios en js/, css/ ni index.html: se omiten las pruebas de humo."
  else
    echo "— (PC con pocos núcleos o SIN_PARALELO=1: tests y humos corren uno tras otro)"
  fi

  if [ "$paralelo" -eq 0 ]; then
    tests_en_fila || ok_tests=1
  else
    HEARTBEAT=1 REINTENTOS=1 ejecutar_paso "Tests unitarios (npm test)" npm test --silent || ok_tests=1
  fi
  if [ "$ok_tests" -ne 0 ]; then
    echo "    Si falló con «Promise resolution is still pending» o tardó muchos minutos, no es un error del código sino de recursos:"
    echo "    cierra programas y repite con: SIN_PARALELO=1 bash subir.sh (los pasos ya aprobados se saltan solos)"
  fi

  if [ -n "$pid_humo" ]; then
    echo "— Esperando a que terminen las pruebas de humo…"
    wait "$pid_humo" || ok_humo=1
    cat "$log_humo"; rm -f "$log_humo"
  elif [ -n "$toca_js_o_index" ] && [ "$ok_tests" -eq 0 ]; then
    HEARTBEAT=1 REINTENTOS=2 ejecutar_paso "Humo: página completa (npm run smoke)" npm run --silent smoke || ok_humo=1
    [ "$ok_humo" -eq 0 ] && { HEARTBEAT=1 REINTENTOS=2 ejecutar_paso "Humo: Wrapped (npm run smoke:wrapped)" npm run --silent smoke:wrapped || ok_humo=1; }
    [ "$ok_humo" -eq 0 ] && { HEARTBEAT=1 REINTENTOS=2 ejecutar_paso "Humo: huella y cierre (npm run smoke:cierre)" npm run --silent smoke:cierre || ok_humo=1; }
    [ "$ok_humo" -eq 0 ] && { HEARTBEAT=1 paso_navegador || ok_humo=1; }
  fi
  if [ "$ok_tests" -ne 0 ] || [ "$ok_humo" -ne 0 ]; then
    return 1
  fi

  # 3b. Análisis estático y tipos (los mismos pasos que corre el CI): nombres que no existen, y tipos de los módulos puros.
  if [ -n "$toca_js_o_index" ]; then
    ejecutar_paso "Análisis estático (npm run lint)" npm run --silent lint || return 1
    ejecutar_paso "Tipos (npm run tipos)" npm run --silent tipos || return 1
  fi

  # 4. mapa-codigo.md: se regenera aquí mismo y entra en el commit
  #    (así no hay que esperar a GitHub Actions ni queda desactualizado).
  if [ -n "$toca_mapa" ]; then
    ejecutar_paso "Regenerando mapa-codigo.md" node scripts/generar-mapa.js || return 1
  fi

  echo "=== Verificación OK ==="
}

# Sin .gitignore (o sin la línea de node_modules) `git add -A` prepararía miles de archivos de dependencias: se corta ANTES de verificar.
if [ ! -f .gitignore ] || ! grep -qE '^/?node_modules/?$' .gitignore; then
  echo "ATENCIÓN: falta .gitignore en esta carpeta (o no ignora node_modules)."
  echo "Sin él se subirían miles de archivos de dependencias. Restáuralo (git restore .gitignore) o créalo con"
  echo "al menos la línea  /node_modules/  y vuelve a ejecutar bash subir.sh. No se hizo nada."
  exit 1
fi

if ! verificar; then
  echo
  echo "No se subió nada: corrige lo anterior y vuelve a ejecutar bash subir.sh."
  echo "(Tus archivos no se tocaron, salvo sw.js/mapa-codigo.md si se regeneraron.)"
  exit 1
fi

# Guardar el estado actual del área de preparación (lo que ya
# tenías preparado antes de ejecutar el script), para restaurarlo
# exactamente si cancelas.
if git diff --cached --quiet; then
  ya_preparado=0
else
  ya_preparado=1
fi
arbol_previo=$(git write-tree)

# Si el script termina antes de hacer el commit (Ctrl+C, cerrar la
# terminal, un error o cancelar), se restaura el área de preparación
# a como estaba. Así nunca quedan cambios "a medias" preparados.
restaurar=0
restaurar_indice() {
  if [ "$restaurar" -eq 1 ]; then
    git read-tree "$arbol_previo" 2>/dev/null || true
  fi
}
trap restaurar_indice EXIT
trap 'echo; echo "Interrumpido."; exit 130' INT TERM HUP

if [ "$ya_preparado" -eq 1 ]; then
  echo "Aviso: ya había cambios preparados. Se incluirán junto con el resto."
fi

# Preparar todos los cambios respetando .gitignore.
restaurar=1
git add -A

if git diff --cached --quiet; then
  echo "No hay cambios nuevos que guardar."
  sincronizar_sin_cambios
  exit 0
fi

# Segunda red de seguridad: aunque .gitignore exista, nunca se suben dependencias ni carpetas generadas, ni una cantidad absurda de archivos
# (un commit normal toca decenas). SUBIR_FORZAR=1 salta solo el límite de cantidad, nunca las carpetas.
peligrosos=$(git diff --cached --name-only --diff-filter=A | grep -E '^(node_modules|dist|\.lint)/' || true)
total_preparados=$(git diff --cached --name-only | wc -l | tr -d ' ')
if [ -n "$peligrosos" ] || { [ "$total_preparados" -gt 500 ] && [ "${SUBIR_FORZAR:-0}" != "1" ]; }; then
  echo
  echo "ATENCIÓN: esto no parece un commit normal ($total_preparados archivos preparados)."
  [ -n "$peligrosos" ] && { echo "Incluye carpetas que nunca se suben (dependencias o generadas):"; echo "$peligrosos" | head -5 | sed 's/^/  - /'; }
  echo "Revisa que .gitignore sea el correcto. No se subió nada: el área de preparación se restaura al salir."
  exit 1
fi

echo
echo "=== Archivos preparados ==="
git status --short

# Avisar si se van a subir archivos que suelen ser secretos.
sospechosos=$(git diff --cached --name-only --diff-filter=AM |
  grep -Ei '(^|/)(\.env[^/]*|[^/]*serviceAccount[^/]*\.json|[^/]*\.pem|[^/]*\.key|id_rsa[^/]*)$' || true)

if [ -n "$sospechosos" ]; then
  echo
  echo "ATENCIÓN: se van a subir archivos que podrían contener claves o secretos:"
  echo "$sospechosos" | sed 's/^/  - /'
fi

echo
echo "=== Resumen de cambios ==="
git --no-pager diff --cached --stat

while true; do
  echo
  read -r -p "¿Confirmar estos cambios? (s = sí, n = no, d = ver detalle): " respuesta
  case "$respuesta" in
    d|D)
      git --no-pager diff --cached
      ;;
    s|S|si|SI|Si|sí|Sí)
      break
      ;;
    *)
      # Restaurar el área de preparación tal como estaba antes.
      git read-tree "$arbol_previo"
      echo "Cancelado. Tus archivos locales no se han tocado"
      if [ "$ya_preparado" -eq 1 ]; then
        echo "y lo que ya tenías preparado sigue preparado."
      else
        echo "y nada quedó preparado."
      fi
      exit 0
      ;;
  esac
done

read -r -p "Mensaje del commit (Enter para usar el predeterminado): " mensaje
mensaje=${mensaje:-"Update project files ($(date '+%Y-%m-%d %H:%M'))"}

# Desde aquí el commit se encarga de limpiar el área de preparación.
restaurar=0
git commit -m "$mensaje"
commit=$(git rev-parse HEAD)

if ! subir_con_reintentos; then
  exit 1
fi

# El mapa ya se regeneró y viajó en este commit, así que el workflow no
# tiene nada que regenerar y no hace falta esperarlo. Se hace un pull
# rápido por si GitHub añadió algo más (sin fallar si no hay nada).
git pull --ff-only "$REMOTO" "$RAMA" || true

echo
echo "=== Proceso finalizado ==="
echo "Tu copia local está sincronizada con los cambios disponibles en GitHub."
