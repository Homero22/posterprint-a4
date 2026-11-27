# PosterPrint - Escala e Imprime en A4 por Partes

Este proyecto es una aplicación web interactiva diseñada para ayudarte a imprimir imágenes grandes (como afiches, pósters, planos o gigantografías) en múltiples hojas de tamaño estándar (A4, Carta, Oficio, A3) utilizando una impresora convencional.

Al imprimir, podrás recortar y pegar las hojas siguiendo las líneas guía de traslape para cubrir el tamaño final del pliego (por ejemplo, una cartulina de 90cm x 60cm utilizando exactamente 9 hojas A4).

## Características Principales

1. **Escalado por Medida o por Cantidad de Hojas**:
   - **Por Medida (cm)**: Ingresa el ancho y alto deseados en centímetros (o elige un tamaño recomendado) y la aplicación calculará la cantidad exacta de hojas y su disposición.
   - **Por Hojas**: Define directamente el número de columnas y filas de hojas (por ejemplo, `3 x 3 = 9 hojas`) y la aplicación calculará automáticamente las dimensiones proporcionales en centímetros.
2. **Máxima Calidad de Imagen Garantizada**:
   - **Formato SVG (Vectorial)**: La aplicación utiliza el archivo SVG original en el documento de impresión, manteniendo una resolución vectorial infinita (cero pixelación, líneas nítidas).
   - **Formato Raster (PNG, JPG, WEBP)**: Escala la imagen original de alta resolución directamente a través del motor de impresión del navegador, evitando pérdidas de calidad o compresión intermedia.
3. **Zoom y Recorte Interactivo**:
   - Cambia entre las herramientas **Lienzo** (para mover y hacer zoom en el espacio de trabajo) y **Recorte** (para desplazar y ampliar la imagen hasta un 1000% dentro de los límites del póster e imprimir solo la sección deseada).
4. **Márgenes, Traslape y Guías de Corte**:
   - Ajusta el **margen físico** de tu impresora (por defecto 5mm) para evitar cortes inesperados.
   - Define el **solapamiento (traslape)** deseado (por defecto 10mm) para pegar las hojas cómodamente entre sí.
   - Dibuja líneas de corte discontinuas (`✂ Cortar y solapar`) opcionales para facilitar el ensamblado, manteniendo la impresión limpia sin marcas ni etiquetas de texto sobre la imagen.
5. **Ajuste Inteligente (Snap to Grid)**: El botón **"Ajustar Póster a Hojas"** recalcula las dimensiones del póster para que encaje exactamente con la cuadrícula de hojas sin dejar franjas en blanco ni desperdiciar hojas adicionales por excedentes mínimos.
6. **Selector de Páginas Activas**: Haz clic en cualquier hoja en la previsualización (usando la herramienta **Lienzo**) para desactivarla o activarla. Si una hoja se arruina al cortar, puedes reimprimir únicamente esa página.
7. **Control del Espacio de Trabajo**:
   - **Vista de Póster**: Muestra el diseño completo con la rejilla y las zonas de solapamiento semitransparentes.
   - **Vista de Hojas**: Despliega las hojas por separado, simulando cómo saldrán físicamente de la impresora.
   - Soporta arrastre y zoom fluido con la rueda del ratón.

## Cómo Usarlo

1. **Abrir la Aplicación**: Clona o descarga el repositorio y abre `index.html` en cualquier navegador web moderno (Chrome, Edge, Safari o Firefox). No requiere servidor ni instalación de dependencias.
2. **Cargar tu Imagen**: Arrastra tu archivo SVG, PNG, JPG o WEBP a la zona punteada o haz clic en **"Cargar Imagen de Ejemplo"** para probar la herramienta.
3. **Establecer el Tamaño Final**: Elige **"Por Medida (cm)"** para ingresar el tamaño de tu pliego/cartulina, o **"Por Hojas"** para ajustar la imagen a una cuadrícula exacta de páginas.
4. **Configurar el Papel**: Selecciona el tamaño de hoja física (A4 por defecto), orientación (la detección automática elige la que usa menos hojas), márgenes y traslape.
5. **Recortar o Ampliar (Opcional)**: Selecciona la herramienta **Recorte** en la barra superior o usa el deslizador de zoom para encuadrar una zona específica de la imagen.
6. **Imprimir**: Haz clic en **"Imprimir Hojas"**.
   - *Nota de Impresión*: En el cuadro de diálogo de impresión de tu navegador, configura los **márgenes en "Ninguno"** (None), la **escala al 100%** (o "Predeterminado") y verifica que el tamaño de papel coincida con el seleccionado en la aplicación (ej. A4).

## Estructura del Código

- [index.html](./index.html): Define la estructura semántica de la barra lateral, los controles interactivos, las vistas del lienzo y el contenedor de impresión.
- [styles.css](./styles.css): Contiene los estilos en modo oscuro para la interfaz y las reglas de impresión física en milímetros (`@media print`).
- [app.js](./app.js): Implementa el motor matemático de escalado, el cálculo de cuadrícula por medida o por hojas, el recorte/zoom interactivo y la generación de páginas para impresión.
