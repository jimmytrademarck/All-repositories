# Esquemas unifilares · código fuente

Aquí está la app partida por funciones. `construir.py` junta las partes en el orden de `partes.txt` y escribe
`../unifilar/index.html`, que es lo que se publica: un solo archivo, para que funcione sin conexión y para que las
apps de escritorio ya instaladas se pongan al día descargándolo.

## Qué hay en cada sitio

| Carpeta | Qué lleva |
|---|---|
| `html/` | La cabecera, la pantalla (barras, paneles y ventanas) y el cierre del archivo. |
| `css/estilos.css` | Todos los estilos. |
| `js/` | El programa, por funciones y en orden: bibliotecas de símbolos (010–050), dibujo y PDF (080–090), abrir planos de otros programas (100–170), convertir a 2D (180–240), el editor (250–360) y los generadores (370–420). |
| `pruebas/` | Las pruebas automáticas en Mac, iPad horizontal e iPad vertical (`todas.sh`) y la de la app de escritorio. |

El guion es uno solo: las partes de `js/` no son módulos sueltos, se juntan en orden. Lo que va de la 010 a la 240
está fuera del editor; de la 250 en adelante, dentro de él (allí se ven `doc`, `Store`, `commit`…).

## Cambiar algo

1. Edita la parte que toque (o añade una nueva y ponla en `partes.txt` en su sitio).
2. `python3 construir.py` (comprueba el guion con `node --check` antes de escribir).
3. `python3 huellas_sw.py ../unifilar/sw.js ../sw.js` para que el iPad descargue la versión nueva.
4. `pruebas/todas.sh` y, para la app de escritorio, su autoprueba (ver `../escritorio/unifilar`).

`python3 construir.py --comprobar` dice si las partes dan exactamente el `index.html` publicado.
