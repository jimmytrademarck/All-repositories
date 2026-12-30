#!/bin/bash
# Pasa todas las pruebas de Esquemas unifilares (Mac, iPad horizontal e iPad vertical) contra la app construida.
# Necesita Python con Playwright, Google Chrome y la carpeta del repositorio servida en http://localhost:8765/.
cd "$(dirname "$0")"
[ -f /tmp/vivgen.txt ] || cp vivgen.txt /tmp/vivgen.txt
curl -s -o /dev/null http://localhost:8765/unifilar/ || (cd ../.. && (setsid nohup python3 -m http.server 8765 > /tmp/srv.log 2>&1 &) && sleep 1)
F='agent-proxy\|accounts.google\|android.clients\|Allowed domains\|Use the Read\|connect_rejected\|If a host\|dbus\|gvt1\|redirector'
for t in t70_letra_desplegable t69_tema_oscuro t68_plano_tri t67_edificios t66_texto_mover t65_letra_colores t64_plano t63_marcas t62_docs t61_extra t59_calc2 t58_calc t60_fv t57_mando t56_dxf_todos t54_proyectos t55_boletin t53_bom t51_preestablecidos t48_texto t49_texto_regresion; do
  echo "== $t"; timeout 900 python3 $t.py 2>&1 | grep -v "$F" | grep -i "bien,\|comprobados\|MAL\|FALLO\|Error" | tail -4
done
echo FIN
