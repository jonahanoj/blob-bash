# BLOB BASH

A 3D browser game about Globby Guy, a green blob in cardboard armor with a cardboard sword. Explore the pink forest, climb the mountains, fight in the wooden arena and free the caged blobs.

## Play

The game has to be opened through a web server, because browsers block its files when `index.html` is double-clicked.

- **Online:** turn on GitHub Pages in Settings > Pages (deploy from branch `main`, folder `/ (root)`).
- **On your computer:** run `python3 -m http.server` in this folder, then open http://localhost:8000

It needs an internet connection, since it loads three.js and cannon-es from a CDN.

## Controls

| Key | What it does |
| --- | --- |
| W A S D | Move, and climb ladders |
| Mouse | Look and swing |
| Shift | Sprint |
| Space | Jump |
| Q | Take armor off or put it on |
| M | Map |
| Esc | Menu |
