# Supervivencia y Alianza

MVP jugable top-down pixel art hecho con Phaser 3 + TypeScript + Vite.

## Instalar

```bash
npm install
```

## Ejecutar

```bash
npm run dev
```

## Controles

* **WASD / Flechas:** Moverse  
* **Espacio:** Golpe (ataca al bot enemigo más cercano en rango)  
* **E:** Habilidad (activa una habilidad aleatoria: *Sprint*, *Escudo*, o *Empujón*)  
* **Q:** Ayudante (invoca al perro Firulais para rastrear y morder enemigos por 12s)  
* **F:** Alianza (propone alianza temporal de 18s al bot más cercano)  

*Nota: Los botones inferiores derechos en la pantalla también son interactivos para soportar clics y toques táctiles.*

## Objetivo

Sobrevive, recoge recursos, forma alianzas temporales y elimina a todos los bots para quedar como el último en pie.

## Estado del Proyecto

MVP local de un solo jugador contra bots. No incluye multijugador real todavía.
Todo el arte y tilesets están generados por código utilizando la API de Canvas 2D en tiempo de carga, lo que permite jugar inmediatamente sin dependencias de carga de red, pero la arquitectura está preparada para reemplazar los placeholders por spritesheets reales y mapas de Tiled.
