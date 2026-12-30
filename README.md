# ⚡ Inazuma Eleven Football Manager + Editor Total

Aplicación de escritorio (Electron + React + TypeScript) que combina la gestión táctica de **Football Manager** con las **Supertécnicas (Hissatsu)**, afinidades elementales y equipos icónicos de **Inazuma Eleven** (nombres en español/europeo).

## Características Principales

### 1. Modo Manager Completo
- **Panel Principal**: Resumen de liga, valoración del once (ATQ/MED/DEF), forma física, moral, presupuesto y buzón de noticias.
- **Plantilla y Táctica**: Pizarra táctica interactiva para intercambiar titulares, suplentes y reservas, elegir formación, mentalidad, ritmo de pase, presión y política de uso de PT.
- **Simulador de Partido 2D en Vivo**:
  - Campo 2D animado estilo chapas FM con los 22 jugadores, barras de **PE** y **PT**, balón con estela energética y narración en directo.
  - Activación de **Supertécnicas (Tiro, Regate, Bloqueo y Parada)** con banners animados, duelos con afinidad elemental (`Fuego > Bosque > Aire > Montaña > Fuego`) y botón táctico **"¡Activar Supertécnica!"**.
  - Cambios tácticos y sustituciones en tiempo real, controles de velocidad (`1x`, `2x`, `4x`) y estadísticas en vivo.
- **Entrenamiento Semanal**: 7 programas (Tiro, Regate, Defensa, Portería, Físico, Supertécnicas y Descanso) con 3 niveles de intensidad.
- **Mercado de Fichajes**: Fichar agentes libres (Hector Helio, Paolo Bianchi, Arion Sherwind, Victor Blade...) o estrellas de clubes rivales, vender jugadores y consultar historial.
- **Clasificación y Calendario**: Tabla completa con racha de forma, pichichi, máximos asistentes, reyes de supertécnicas y avance multi-temporada.

### 2. Editor Total (Modifica TODO en tiempo real)
- **Equipos**: Nombre, siglas, ciudad, estadio, entrenador, presupuesto, reputación, colores, iconos de escudo o **subida de imagen de escudo personalizada**, clonación y generador automático de 14 jugadores.
- **Jugadores**: Equipo/Agente Libre, posición, afinidad elemental, dorsal, edad, los 8 atributos (1-99), potencial, PE/PT, forma, moral, valor, colores de pelo/piel o **foto personalizada**, y asignación de hasta 6 Supertécnicas.
- **Supertécnicas (Hissatsu)**: Crea, edita o clona cualquier técnica con categoría, afinidad, potencia, coste de PT, color del destello y modo combinado.
- **Formaciones**: Editor visual interactivo en campo 2D (clic para mover cada una de las 11 posiciones, cambiar rol y etiqueta).
- **Competiciones**: Crea o edita ligas, puntos por victoria/empate/derrota, vueltas, premio económico, equipos participantes y regeneración de calendario.
- **Reglas Globales**: Duración de partidos (30–90 min), cambios máximos, multiplicador elemental, regeneración de PT en descanso, desgaste de PE, velocidad de entrenamiento, frecuencia de Supertécnicas, moneda y modo sandbox sin límite de presupuesto.
- **Importar / Exportar JSON**: Exporta e importa bases de datos completas o partidas guardadas mediante diálogos nativos de Windows.

## Comandos

```powershell
# Ejecutar aplicación de escritorio Electron (compila y abre ventana nativa)
npm run electron:start

# Modo desarrollo con recarga en vivo (Vite + Electron)
npm run electron:dev

# Solo versión web en navegador (http://localhost:5173)
npm run dev

# Empaquetar ejecutable portátil e instalador de Windows (.exe en carpeta /release)
npm run build:win
```
