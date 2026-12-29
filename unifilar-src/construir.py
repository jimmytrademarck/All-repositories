#!/usr/bin/env python3
"""Construye unifilar/index.html juntando las partes de esta carpeta en el orden de partes.txt.

  python3 construir.py              junta las partes, comprueba el guion con node y escribe ../unifilar/index.html
  python3 construir.py --comprobar  solo dice si las partes dan el mismo index.html que el publicado

La app se publica como un solo archivo a propósito: así funciona sin conexión con su service worker y las apps de
escritorio ya instaladas se ponen al día descargando ese archivo. Después de construir, actualiza las huellas del
service worker (ver README.md) para que el iPad descargue la versión nueva.
"""
import os, subprocess, sys, tempfile
AQUI = os.path.dirname(os.path.abspath(__file__))
DESTINO = os.path.join(AQUI, '..', 'unifilar', 'index.html')

def partes():
    lista = []
    for linea in open(os.path.join(AQUI, 'partes.txt'), encoding='utf-8'):
        linea = linea.strip()
        if linea and not linea.startswith('#'):
            lista.append(linea)
    return lista

def juntar():
    trozos = []
    for p in partes():
        ruta = os.path.join(AQUI, p)
        if not os.path.isfile(ruta):
            sys.exit(f'Falta la parte {p}')
        trozos.append(open(ruta, encoding='utf-8', newline='').read())
    return ''.join(trozos)

def comprobar_guion(html):
    """Saca el guion principal y lo pasa por node --check: un error de sintaxis no llega a publicarse."""
    i = html.index('<script>\n"use strict";') + len('<script>\n')
    j = html.rindex('</script>')
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as f:
        f.write(html[i:j])
        ruta = f.name
    try:
        r = subprocess.run(['node', '--check', ruta], capture_output=True, text=True)
    except FileNotFoundError:
        print('Aviso: no hay node para comprobar el guion.')
        return
    finally:
        pass
    os.unlink(ruta)
    if r.returncode:
        sys.exit('El guion tiene un error:\n' + r.stderr[-2000:])

def main():
    html = juntar()
    if '--comprobar' in sys.argv:
        actual = open(DESTINO, encoding='utf-8', newline='').read() if os.path.isfile(DESTINO) else ''
        print('Igual que el publicado.' if actual == html else 'Distinto del publicado.')
        sys.exit(0 if actual == html else 1)
    comprobar_guion(html)
    open(DESTINO, 'w', encoding='utf-8', newline='').write(html)
    print(f'Construido {os.path.relpath(DESTINO, AQUI)}: {len(html):,} caracteres de {len(partes())} partes.'.replace(',', '.'))

if __name__ == '__main__':
    main()
