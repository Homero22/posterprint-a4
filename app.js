// ==========================================================================
// PosterPrint - Application Logic
// ==========================================================================

// Paper Definitions (dimensions in cm)
const PAPERS = {
  a4: { w: 21.0, h: 29.7, name: 'A4' },
  letter: { w: 21.59, h: 27.94, name: 'Carta' },
  legal: { w: 21.59, h: 35.56, name: 'Oficio' },
  a3: { w: 29.7, h: 42.0, name: 'A3' }
};

// Global App State
let state = {
  imageSrc: null,             // Blob URL or Data URL of the loaded image
  imageType: 'raster',        // 'svg' or 'raster'
  imageAspectRatio: 1.5,      // Width / Height ratio of the original image (default 3:2)
  posterWidth: 90.0,          // Target poster width in cm
  posterHeight: 60.0,         // Target poster height in cm
  paperSize: 'a4',            // 'a4', 'letter', 'legal', 'a3'
  paperOrientation: 'auto',   // 'auto', 'landscape', 'portrait'
  margin: 5,                  // Printer margin in mm
  overlap: 10,                // Overlap margin in mm
  fitMode: 'contain',         // 'contain', 'cover', 'fill' (stretch)
  showGuides: true,           // Draw cutting guide lines
  aspectLocked: true,         // Keep width/height proportional
  inactiveSheets: new Set(),  // Coordinates of sheets to exclude from printing ("r,c")
  activeView: 'poster',       // 'poster' or 'sheets'
  zoom: 1.0,                  // Zoom multiplier
  panX: 0,                    // Pan translation X
  panY: 0,                    // Pan translation Y
  sizeMode: 'cm',             // 'cm' or 'sheets' (dimension input mode)
  gridCols: 3,                // Grid columns for sheets sizing mode
  gridRows: 3,                // Grid rows for sheets sizing mode
  activeTool: 'pan-desk',     // 'pan-desk' (hand) or 'pan-image' (crop)
  cropZoom: 1.0,              // Image zoom multiplier for cropping (1.0 - 10.0)
  cropPanX: 0.0,              // Image pan offset X in cm
  cropPanY: 0.0               // Image pan offset Y in cm
};

// Interactive Canvas zoom/pan parameters
let isDragging = false;
let startX = 0;
let startY = 0;
let pxPerCm = 5.0;            // Conversion factor: pixels per physical cm in the preview

// DOM Elements
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const btnBrowse = document.getElementById('btn-browse');
const btnSample = document.getElementById('btn-sample');
const sizePresets = document.getElementById('size-presets');
const posterWidthInput = document.getElementById('poster-width');
const posterHeightInput = document.getElementById('poster-height');
const btnAspectLock = document.getElementById('btn-aspect-lock');
const paperSizeSelect = document.getElementById('paper-size');
const paperOrientationSelect = document.getElementById('paper-orientation');
const paperMarginInput = document.getElementById('paper-margin');
const paperOverlapInput = document.getElementById('paper-overlap');
const fitModeSelect = document.getElementById('fit-mode');
const chkGuides = document.getElementById('chk-guides');
const btnPrint = document.getElementById('btn-print');
const btnSnap = document.getElementById('btn-snap');

const tabModeCm = document.getElementById('tab-mode-cm');
const tabModeSheets = document.getElementById('tab-mode-sheets');
const sizeCmContainer = document.getElementById('size-cm-container');
const sizeSheetsContainer = document.getElementById('size-sheets-container');
const sheetColsInput = document.getElementById('sheet-cols');
const sheetRowsInput = document.getElementById('sheet-rows');
const sheetEquivVal = document.getElementById('sheet-equiv-val');

const btnToolDesk = document.getElementById('btn-tool-desk');
const btnToolImage = document.getElementById('btn-tool-image');
const cropZoomSlider = document.getElementById('crop-zoom-slider');
const cropZoomVal = document.getElementById('crop-zoom-val');
const btnCropReset = document.getElementById('btn-crop-reset');

const tabPoster = document.getElementById('tab-poster');
const tabSheets = document.getElementById('tab-sheets');
const btnZoomIn = document.getElementById('btn-zoom-in');
const btnZoomOut = document.getElementById('btn-zoom-out');
const btnZoomReset = document.getElementById('btn-zoom-reset');
const zoomValue = document.getElementById('zoom-value');

const deskViewport = document.getElementById('desk-viewport');
const deskSurface = document.getElementById('desk-surface');
const visualizerContainer = document.getElementById('visualizer-container');

const statTotalSheets = document.getElementById('stat-total-sheets');
const statGridSize = document.getElementById('stat-grid-size');
const statActiveSheets = document.getElementById('stat-active-sheets');
const statPercentActive = document.getElementById('stat-percent-active');
const statFinalSize = document.getElementById('stat-final-size');
const statWastedStrip = document.getElementById('stat-wasted-strip');

const dynamicPrintStyle = document.getElementById('dynamic-print-style');
const printArea = document.getElementById('print-area');

// ==========================================================================
// Initialization & Event Binding
// ==========================================================================

window.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  loadSampleImage(); // Load design template immediately on start
});

function setupEventListeners() {
  // Drag & Drop
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });
  
  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
  });
  
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFile(files[0]);
    }
  });

  btnBrowse.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleFile(e.target.files[0]);
    }
  });

  btnSample.addEventListener('click', loadSampleImage);

  // Size Inputs & Presets
  posterWidthInput.addEventListener('input', () => {
    const val = parseFloat(posterWidthInput.value);
    if (!isNaN(val) && val > 0) {
      state.posterWidth = val;
      if (state.aspectLocked) {
        state.posterHeight = parseFloat((val / state.imageAspectRatio).toFixed(1));
        posterHeightInput.value = state.posterHeight;
      }
      sizePresets.value = 'custom';
      updateAndRender();
    }
  });

  posterHeightInput.addEventListener('input', () => {
    const val = parseFloat(posterHeightInput.value);
    if (!isNaN(val) && val > 0) {
      state.posterHeight = val;
      if (state.aspectLocked) {
        state.posterWidth = parseFloat((val * state.imageAspectRatio).toFixed(1));
        posterWidthInput.value = state.posterWidth;
      }
      sizePresets.value = 'custom';
      updateAndRender();
    }
  });

  sizePresets.addEventListener('change', () => {
    const preset = sizePresets.value;
    if (preset !== 'custom') {
      const [w, h] = preset.split('x').map(parseFloat);
      state.posterWidth = w;
      state.posterHeight = h;
      posterWidthInput.value = w;
      posterHeightInput.value = h;
      
      // When applying a preset, we override aspect ratio lock matching, so disable lock
      setAspectLock(false);
      updateAndRender();
    }
  });

  btnAspectLock.addEventListener('click', () => {
    setAspectLock(!state.aspectLocked);
    if (state.aspectLocked) {
      // Re-align height based on current width and image aspect ratio
      state.posterHeight = parseFloat((state.posterWidth / state.imageAspectRatio).toFixed(1));
      posterHeightInput.value = state.posterHeight;
      updateAndRender();
    }
  });

  // Paper controls
  paperSizeSelect.addEventListener('change', () => {
    state.paperSize = paperSizeSelect.value;
    state.inactiveSheets.clear();
    updateAndRender();
  });

  paperOrientationSelect.addEventListener('change', () => {
    state.paperOrientation = paperOrientationSelect.value;
    state.inactiveSheets.clear();
    updateAndRender();
  });

  paperMarginInput.addEventListener('input', () => {
    const val = parseInt(paperMarginInput.value);
    if (!isNaN(val) && val >= 0) {
      state.margin = val;
      updateAndRender();
    }
  });

  paperOverlapInput.addEventListener('input', () => {
    const val = parseInt(paperOverlapInput.value);
    if (!isNaN(val) && val >= 0) {
      state.overlap = val;
      updateAndRender();
    }
  });

  // Fitting & Drawing checkboxes
  fitModeSelect.addEventListener('change', () => {
    state.fitMode = fitModeSelect.value;
    updateAndRender();
  });

  chkGuides.addEventListener('change', () => {
    state.showGuides = chkGuides.checked;
    updateAndRender();
  });

  // Snapping
  btnSnap.addEventListener('click', snapPosterToGrid);

  // Tabs / Views
  tabPoster.addEventListener('click', () => {
    setView('poster');
  });

  tabSheets.addEventListener('click', () => {
    setView('sheets');
  });

  // Zooming
  btnZoomIn.addEventListener('click', () => zoomBy(1.2));
  btnZoomOut.addEventListener('click', () => zoomBy(1 / 1.2));
  btnZoomReset.addEventListener('click', centerWorkspace);

  // Size Mode Tabs
  tabModeCm.addEventListener('click', () => {
    setSizeMode('cm');
  });

  tabModeSheets.addEventListener('click', () => {
    setSizeMode('sheets');
  });

  // Sheet Grid Inputs
  sheetColsInput.addEventListener('input', () => {
    const val = parseInt(sheetColsInput.value);
    if (!isNaN(val) && val > 0) {
      state.gridCols = val;
      state.inactiveSheets.clear();
      recalculateDimensionsFromSheets();
      updateAndRender();
    }
  });

  sheetRowsInput.addEventListener('input', () => {
    const val = parseInt(sheetRowsInput.value);
    if (!isNaN(val) && val > 0) {
      state.gridRows = val;
      state.inactiveSheets.clear();
      recalculateDimensionsFromSheets();
      updateAndRender();
    }
  });

  // Mouse Tools
  btnToolDesk.addEventListener('click', () => {
    setTool('pan-desk');
  });

  btnToolImage.addEventListener('click', () => {
    setTool('pan-image');
  });

  // Crop Zoom Slider
  cropZoomSlider.addEventListener('input', () => {
    const val = parseInt(cropZoomSlider.value);
    if (!isNaN(val) && val >= 100 && val <= 1000) {
      state.cropZoom = val / 100;
      cropZoomVal.textContent = `${val}%`;
      updateAndRender();
    }
  });

  // Crop Reset
  btnCropReset.addEventListener('click', resetCrop);

  // Print Action
  btnPrint.addEventListener('click', triggerPrint);

  // Mouse pan event binding
  setupPanning();
}

function setAspectLock(locked) {
  state.aspectLocked = locked;
  const lockClosedIcon = btnAspectLock.querySelector('.lock-closed');
  const lockOpenIcon = btnAspectLock.querySelector('.lock-open');
  
  if (locked) {
    btnAspectLock.classList.add('active');
    lockClosedIcon.style.display = 'block';
    lockOpenIcon.style.display = 'none';
  } else {
    btnAspectLock.classList.remove('active');
    lockClosedIcon.style.display = 'none';
    lockOpenIcon.style.display = 'block';
  }
}

function setSizeMode(mode) {
  state.sizeMode = mode;
  if (mode === 'cm') {
    tabModeCm.classList.add('active');
    tabModeSheets.classList.remove('active');
    sizeCmContainer.style.display = 'block';
    sizeSheetsContainer.style.display = 'none';
  } else {
    tabModeCm.classList.remove('active');
    tabModeSheets.classList.add('active');
    sizeCmContainer.style.display = 'none';
    sizeSheetsContainer.style.display = 'block';
    
    // Perform initial synchronization from sheets grid
    recalculateDimensionsFromSheets();
  }
  updateAndRender();
}

function recalculateDimensionsFromSheets() {
  const paper = PAPERS[state.paperSize];
  const marginCm = state.margin / 10;
  const overlapCm = state.overlap / 10;
  
  let wPaper = paper.w;
  let hPaper = paper.h;
  
  // Handle orientation
  if (state.paperOrientation === 'auto') {
    const optimal = getOptimalOrientation(state.posterWidth, state.posterHeight, paper.w, paper.h, marginCm, overlapCm);
    if (optimal === 'landscape') {
      wPaper = Math.max(paper.w, paper.h);
      hPaper = Math.min(paper.w, paper.h);
    } else {
      wPaper = Math.min(paper.w, paper.h);
      hPaper = Math.max(paper.w, paper.h);
    }
  } else if (state.paperOrientation === 'landscape') {
    wPaper = Math.max(paper.w, paper.h);
    hPaper = Math.min(paper.w, paper.h);
  } else {
    wPaper = Math.min(paper.w, paper.h);
    hPaper = Math.max(paper.w, paper.h);
  }

  // Calculate printable dimensions
  const wPrintable = wPaper - 2 * marginCm;
  const hPrintable = hPaper - 2 * marginCm;
  
  // Steps between centers
  const sW = Math.max(0.1, wPrintable - overlapCm);
  const sH = Math.max(0.1, hPrintable - overlapCm);

  // Maximum unique boundaries for state.gridCols and state.gridRows
  const maxW = (state.gridCols - 1) * sW + wPrintable;
  const maxH = (state.gridRows - 1) * sH + hPrintable;

  let wPoster = maxW;
  let hPoster = maxH;
  const rImg = state.imageAspectRatio;

  if (state.fitMode === 'contain') {
    if (rImg > maxW / maxH) {
      wPoster = maxW;
      hPoster = maxW / rImg;
    } else {
      hPoster = maxH;
      wPoster = maxH * rImg;
    }
  } else if (state.fitMode === 'cover') {
    if (rImg > maxW / maxH) {
      hPoster = maxH;
      wPoster = maxH * rImg;
    } else {
      wPoster = maxW;
      hPoster = maxW / rImg;
    }
  } else {
    // stretch
    wPoster = maxW;
    hPoster = maxH;
  }

  state.posterWidth = parseFloat(wPoster.toFixed(1));
  state.posterHeight = parseFloat(hPoster.toFixed(1));

  // Sync to inputs
  posterWidthInput.value = state.posterWidth;
  posterHeightInput.value = state.posterHeight;
  
  // Sync equivalent text label
  sheetEquivVal.textContent = `${state.posterWidth} × ${state.posterHeight} cm`;
}

function setTool(tool) {
  state.activeTool = tool;
  if (tool === 'pan-desk') {
    btnToolDesk.classList.add('active');
    btnToolImage.classList.remove('active');
    deskViewport.style.cursor = 'grab';
  } else {
    btnToolDesk.classList.remove('active');
    btnToolImage.classList.add('active');
    deskViewport.style.cursor = 'move';
  }
}

function resetCrop() {
  state.cropZoom = 1.0;
  state.cropPanX = 0.0;
  state.cropPanY = 0.0;
  
  cropZoomSlider.value = 100;
  cropZoomVal.textContent = '100%';
  
  updateAndRender();
}

// ==========================================================================
// Image Loading & Files
// ==========================================================================

function handleFile(file) {
  if (!file) return;

  const objectURL = URL.createObjectURL(file);
  state.imageSrc = objectURL;
  state.inactiveSheets.clear();
  
  state.cropZoom = 1.0;
  state.cropPanX = 0.0;
  state.cropPanY = 0.0;
  cropZoomSlider.value = 100;
  cropZoomVal.textContent = '100%';
  state.activeTool = 'pan-desk';
  btnToolDesk.classList.add('active');
  btnToolImage.classList.remove('active');

  if (file.type === 'image/svg+xml') {
    state.imageType = 'svg';
    
    // Read text to extract aspect ratio
    const reader = new FileReader();
    reader.onload = (e) => {
      const svgText = e.target.result;
      const parser = new DOMParser();
      const svgDoc = parser.parseFromString(svgText, "image/svg+xml");
      const svgElement = svgDoc.querySelector('svg');
      
      let aspect = 1.0;
      if (svgElement) {
        const viewBox = svgElement.getAttribute('viewBox');
        const widthAttr = svgElement.getAttribute('width');
        const heightAttr = svgElement.getAttribute('height');
        
        if (viewBox) {
          const parts = viewBox.trim().split(/\s+/).map(Number);
          if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
            aspect = parts[2] / parts[3];
          }
        } else if (widthAttr && heightAttr) {
          const w = parseFloat(widthAttr);
          const h = parseFloat(heightAttr);
          if (!isNaN(w) && !isNaN(h) && w > 0 && h > 0) {
            aspect = w / h;
          }
        }
      }
      
      applyNewImageAspect(aspect);
    };
    reader.readAsText(file);
  } else {
    state.imageType = 'raster';
    const img = new Image();
    img.src = objectURL;
    img.onload = () => {
      const aspect = img.naturalWidth / img.naturalHeight;
      applyNewImageAspect(aspect);
    };
  }
}

function applyNewImageAspect(aspect) {
  state.imageAspectRatio = aspect;
  document.getElementById('img-aspect-val').textContent = aspect.toFixed(2);
  
  if (state.aspectLocked) {
    // Re-scale height to match width
    state.posterHeight = parseFloat((state.posterWidth / aspect).toFixed(1));
    posterHeightInput.value = state.posterHeight;
  }
  
  centerWorkspace();
}

function loadSampleImage() {
  const svgContent = `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600" width="900" height="600">
    <defs>
      <!-- Background Gradients -->
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:#0f172a" />
        <stop offset="50%" style="stop-color:#1e1b4b" />
        <stop offset="100%" style="stop-color:#311042" />
      </linearGradient>
      
      <!-- Graphic Elements Gradients -->
      <linearGradient id="neonGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" style="stop-color:#3b82f6" />
        <stop offset="50%" style="stop-color:#8b5cf6" />
        <stop offset="100%" style="stop-color:#ec4899" />
      </linearGradient>
      
      <linearGradient id="circleGrad" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" style="stop-color:#10b981;stop-opacity:0.8" />
        <stop offset="100%" style="stop-color:#06b6d4;stop-opacity:0.2" />
      </linearGradient>

      <!-- Glow filter -->
      <filter id="neonGlow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="12" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
    
    <!-- Background -->
    <rect width="900" height="600" fill="url(#bgGrad)"/>
    
    <!-- Grid decorative lines -->
    <path d="M 0,100 L 900,100 M 0,200 L 900,200 M 0,300 L 900,300 M 0,400 L 900,400 M 0,500 L 900,500" stroke="rgba(255,255,255,0.03)" stroke-width="1"/>
    <path d="M 150,0 L 150,600 M 300,0 L 300,600 M 450,0 L 450,600 M 600,0 L 600,600 M 750,0 L 750,600" stroke="rgba(255,255,255,0.03)" stroke-width="1"/>

    <!-- Glowing Vector Art Shapes -->
    <circle cx="450" cy="300" r="160" fill="none" stroke="url(#neonGrad)" stroke-width="6" filter="url(#neonGlow)"/>
    <circle cx="250" cy="220" r="120" fill="url(#circleGrad)" />
    
    <rect x="330" y="180" width="240" height="240" rx="40" fill="none" stroke="#00f2fe" stroke-width="3" opacity="0.5" transform="rotate(45 450 300)"/>
    
    <!-- Abstract landscape waves -->
    <path d="M 0,450 Q 225,350 450,480 T 900,430 L 900,600 L 0,600 Z" fill="#6366f1" opacity="0.15"/>
    <path d="M 0,500 Q 225,430 450,530 T 900,470 L 900,600 L 0,600 Z" fill="#8b5cf6" opacity="0.2"/>

    <!-- Alignment Target Crosshairs (Helps matching sheets) -->
    <g stroke="rgba(255, 255, 255, 0.4)" stroke-width="1.5">
      <!-- Center -->
      <circle cx="450" cy="300" r="12" fill="none"/>
      <line x1="450" y1="280" x2="450" y2="320"/>
      <line x1="430" y1="300" x2="470" y2="300"/>
      
      <!-- Corners -->
      <circle cx="50" cy="50" r="10" fill="none"/>
      <line x1="50" y1="35" x2="50" y2="65"/><line x1="35" y1="50" x2="65" y2="50"/>

      <circle cx="850" cy="50" r="10" fill="none"/>
      <line x1="850" y1="35" x2="850" y2="65"/><line x1="835" y1="50" x2="865" y2="50"/>

      <circle cx="50" cy="550" r="10" fill="none"/>
      <line x1="50" y1="535" x2="50" y2="565"/><line x1="35" y1="550" x2="65" y2="550"/>

      <circle cx="850" cy="550" r="10" fill="none"/>
      <line x1="850" y1="535" x2="850" y2="565"/><line x1="835" y1="550" x2="865" y2="550"/>
    </g>

    <!-- Typography -->
    <text x="450" y="290" font-family="'Outfit', sans-serif" font-size="36" font-weight="800" fill="#ffffff" text-anchor="middle" letter-spacing="3" filter="url(#neonGlow)">PÓSTER DE PRUEBA</text>
    <text x="450" y="330" font-family="'Inter', sans-serif" font-size="14" font-weight="600" fill="#94a3b8" text-anchor="middle" letter-spacing="1">ESCALADO VECTORIAL INFINITO</text>
    
    <!-- Coordinate info -->
    <text x="50" y="80" font-family="monospace" font-size="10" fill="rgba(255,255,255,0.4)">X: 5.0cm / Y: 5.0cm</text>
    <text x="850" y="80" font-family="monospace" font-size="10" fill="rgba(255,255,255,0.4)" text-anchor="end">X: 85.0cm / Y: 5.0cm</text>
    <text x="50" y="530" font-family="monospace" font-size="10" fill="rgba(255,255,255,0.4)">X: 5.0cm / Y: 55.0cm</text>
    <text x="850" y="530" font-family="monospace" font-size="10" fill="rgba(255,255,255,0.4)" text-anchor="end">X: 85.0cm / Y: 55.0cm</text>
    
    <!-- Neon border -->
    <rect x="15" y="15" width="870" height="570" fill="none" stroke="url(#neonGrad)" stroke-width="4" rx="8" filter="url(#neonGlow)"/>
  </svg>
  `;

  const blob = new Blob([svgContent], { type: 'image/svg+xml' });
  const objectURL = URL.createObjectURL(blob);
  
  state.imageSrc = objectURL;
  state.imageType = 'svg';
  state.imageAspectRatio = 1.5;
  state.inactiveSheets.clear();
  
  state.cropZoom = 1.0;
  state.cropPanX = 0.0;
  state.cropPanY = 0.0;
  cropZoomSlider.value = 100;
  cropZoomVal.textContent = '100%';
  state.activeTool = 'pan-desk';
  btnToolDesk.classList.add('active');
  btnToolImage.classList.remove('active');
  
  // Set sizes to default 90x60
  state.posterWidth = 90.0;
  state.posterHeight = 60.0;
  posterWidthInput.value = 90.0;
  posterHeightInput.value = 60.0;
  sizePresets.value = 'custom';
  
  setAspectLock(true);
  document.getElementById('img-aspect-val').textContent = "1.50";
  
  centerWorkspace();
}

// ==========================================================================
// Panning and Workspace Zooming
// ==========================================================================

function setupPanning() {
  deskViewport.addEventListener('mousedown', (e) => {
    if (state.activeTool === 'pan-image') {
      const targetBox = e.target.closest('.poster-preview-box') || e.target.closest('.sheet-paper-card');
      if (!targetBox) return;
      
      let isCropDragging = true;
      const initialCropX = state.cropPanX;
      const initialCropY = state.cropPanY;
      const mStartX = e.clientX;
      const mStartY = e.clientY;
      
      const scale = pxPerCm * state.zoom;
      
      const onMouseMove = (moveEvent) => {
        if (!isCropDragging) return;
        const dx = moveEvent.clientX - mStartX;
        const dy = moveEvent.clientY - mStartY;
        state.cropPanX = initialCropX + dx / scale;
        state.cropPanY = initialCropY + dy / scale;
        updateAndRender();
      };
      
      const onMouseUp = () => {
        isCropDragging = false;
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
      };
      
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
      e.preventDefault();
      return;
    }

    if (e.target.closest('.sheet-paper-card') || e.target.closest('.grid-overlay-cell')) {
      return; // Do not drag general desk when clicking sheets/cells
    }
    isDragging = true;
    startX = e.clientX - state.panX;
    startY = e.clientY - state.panY;
    deskViewport.style.cursor = 'grabbing';
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    state.panX = e.clientX - startX;
    state.panY = e.clientY - startY;
    updateTransform();
  });

  window.addEventListener('mouseup', () => {
    if (isDragging) {
      isDragging = false;
      deskViewport.style.cursor = state.activeTool === 'pan-desk' ? 'grab' : 'move';
    }
  });

  deskViewport.addEventListener('wheel', (e) => {
    e.preventDefault();
    
    if (state.activeTool === 'pan-image') {
      const zoomFactor = 1.03;
      let newZoom = state.cropZoom;
      if (e.deltaY < 0) {
        newZoom = Math.min(state.cropZoom * zoomFactor, 10.0);
      } else {
        newZoom = Math.max(state.cropZoom / zoomFactor, 1.0);
      }
      
      state.cropZoom = newZoom;
      cropZoomSlider.value = Math.round(newZoom * 100);
      cropZoomVal.textContent = `${Math.round(newZoom * 100)}%`;
      
      updateAndRender();
      return;
    }

    const zoomFactor = 1.15;
    
    // Zoom centered on cursor position
    const rect = deskViewport.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    // Virtual coordinates before zoom
    const virtX = (mouseX - state.panX) / state.zoom;
    const virtY = (mouseY - state.panY) / state.zoom;
    
    if (e.deltaY < 0) {
      state.zoom = Math.min(state.zoom * zoomFactor, 8.0);
    } else {
      state.zoom = Math.max(state.zoom / zoomFactor, 0.1);
    }
    
    // Recalculate pan to keep cursor point fixed
    state.panX = mouseX - virtX * state.zoom;
    state.panY = mouseY - virtY * state.zoom;
    
    updateTransform();
  }, { passive: false });
}

function zoomBy(factor) {
  const vpWidth = deskViewport.clientWidth;
  const vpHeight = deskViewport.clientHeight;
  
  const centerX = vpWidth / 2;
  const centerY = vpHeight / 2;
  
  const virtX = (centerX - state.panX) / state.zoom;
  const virtY = (centerY - state.panY) / state.zoom;
  
  state.zoom = Math.max(0.1, Math.min(state.zoom * factor, 8.0));
  
  state.panX = centerX - virtX * state.zoom;
  state.panY = centerY - virtY * state.zoom;
  
  updateTransform();
}

function updateTransform() {
  deskSurface.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
  zoomValue.textContent = `${Math.round(state.zoom * 100)}%`;
}

function centerWorkspace() {
  if (!state.imageSrc) return;
  
  const gridParams = getGridParams();
  
  const vpWidth = deskViewport.clientWidth;
  const vpHeight = deskViewport.clientHeight;
  
  // Total grid boundaries including outer margins
  const totalW_cm = gridParams.gridW + 2 * (state.margin / 10);
  const totalH_cm = gridParams.gridH + 2 * (state.margin / 10);
  
  // Choose scale so that at zoom=1.0, it covers about 75% of the viewport
  const maxTargetPx = Math.min(vpWidth * 0.75, vpHeight * 0.75);
  pxPerCm = maxTargetPx / Math.max(totalW_cm, totalH_cm);
  
  // Center
  state.zoom = 1.0;
  
  const surfaceW = totalW_cm * pxPerCm;
  const surfaceH = totalH_cm * pxPerCm;
  
  // Center the surface inside the 3000px coordinate box
  // The desk-surface is 3000x3000px, centering the visualizer inside it.
  state.panX = (vpWidth - 3000) / 2;
  state.panY = (vpHeight - 3000) / 2;
  
  updateTransform();
  renderPreview();
}

// ==========================================================================
// Mathematics and Grid Slicing
// ==========================================================================

function getGridParams() {
  const paper = PAPERS[state.paperSize];
  const marginCm = state.margin / 10;
  const overlapCm = state.overlap / 10;
  
  let wPaper = paper.w;
  let hPaper = paper.h;
  
  // Handle orientation
  if (state.paperOrientation === 'auto') {
    const optimal = getOptimalOrientation(state.posterWidth, state.posterHeight, paper.w, paper.h, marginCm, overlapCm);
    if (optimal === 'landscape') {
      wPaper = Math.max(paper.w, paper.h);
      hPaper = Math.min(paper.w, paper.h);
    } else {
      wPaper = Math.min(paper.w, paper.h);
      hPaper = Math.max(paper.w, paper.h);
    }
  } else if (state.paperOrientation === 'landscape') {
    wPaper = Math.max(paper.w, paper.h);
    hPaper = Math.min(paper.w, paper.h);
  } else {
    wPaper = Math.min(paper.w, paper.h);
    hPaper = Math.max(paper.w, paper.h);
  }

  // Calculate printable dimensions
  const wPrintable = wPaper - 2 * marginCm;
  const hPrintable = hPaper - 2 * marginCm;
  
  // Steps between centers
  const sW = Math.max(0.1, wPrintable - overlapCm);
  const sH = Math.max(0.1, hPrintable - overlapCm);
  
  // Calculate columns
  let cols = 1;
  if (state.posterWidth > wPrintable) {
    cols = Math.max(1, Math.ceil(1 + (state.posterWidth - wPrintable) / sW));
  }
  
  // Calculate rows
  let rows = 1;
  if (state.posterHeight > hPrintable) {
    rows = Math.max(1, Math.ceil(1 + (state.posterHeight - hPrintable) / sH));
  }
  
  // Grid size covered by paper printouts
  const gridW = (cols - 1) * sW + wPrintable;
  const gridH = (rows - 1) * sH + hPrintable;
  
  // Waste (blank margins on edges)
  const wasteW = gridW - state.posterWidth;
  const wasteH = gridH - state.posterHeight;

  // Fit image coordinates within the poster box W x H
  // Calculate render dimensions and offsets based on FitMode
  let wRender = state.posterWidth;
  let hRender = state.posterHeight;
  let xOffset = 0;
  let yOffset = 0;
  const rImg = state.imageAspectRatio;
  const rPost = state.posterWidth / state.posterHeight;

  if (state.fitMode === 'contain') {
    if (rImg > rPost) {
      wRender = state.posterWidth;
      hRender = state.posterWidth / rImg;
      yOffset = (state.posterHeight - hRender) / 2;
    } else {
      hRender = state.posterHeight;
      wRender = state.posterHeight * rImg;
      xOffset = (state.posterWidth - wRender) / 2;
    }
  } else if (state.fitMode === 'cover') {
    if (rImg > rPost) {
      hRender = state.posterHeight;
      wRender = state.posterHeight * rImg;
      xOffset = (state.posterWidth - wRender) / 2; // negative offset
    } else {
      wRender = state.posterWidth;
      hRender = state.posterWidth / rImg;
      yOffset = (state.posterHeight - hRender) / 2; // negative offset
    }
  }

  // Calculate Zoomed dimensions for cropping
  const wZoomed = wRender * state.cropZoom;
  const hZoomed = hRender * state.cropZoom;
  
  // Center shift due to zoom
  const xCenter = xOffset - (wZoomed - wRender) / 2;
  const yCenter = yOffset - (hZoomed - hRender) / 2;
  
  // Final image position relative to poster box origin
  const xFinal = xCenter + state.cropPanX;
  const yFinal = yCenter + state.cropPanY;

  return {
    cols,
    rows,
    gridW,
    gridH,
    wPrintable,
    hPrintable,
    sW,
    sH,
    wPaper,
    hPaper,
    wasteW,
    wasteH,
    wRender,
    hRender,
    xOffset,
    yOffset,
    marginCm,
    overlapCm,
    wZoomed,
    hZoomed,
    xFinal,
    yFinal
  };
}

function getOptimalOrientation(wPost, hPost, wBase, hBase, marginCm, overlapCm) {
  const wPort = Math.min(wBase, hBase);
  const hPort = Math.max(wBase, hBase);
  const gridPort = calculateGridForSize(wPost, hPost, wPort, hPort, marginCm, overlapCm);
  
  const wLand = Math.max(wBase, hBase);
  const hLand = Math.min(wBase, hBase);
  const gridLand = calculateGridForSize(wPost, hPost, wLand, hLand, marginCm, overlapCm);
  
  const sheetsPort = gridPort.cols * gridPort.rows;
  const sheetsLand = gridLand.cols * gridLand.rows;
  
  if (sheetsPort < sheetsLand) return 'portrait';
  if (sheetsLand < sheetsPort) return 'landscape';
  
  // Tie breaker: less total paper grid area (tighter fit)
  return (gridPort.gridW * gridPort.gridH) <= (gridLand.gridW * gridLand.gridH) ? 'portrait' : 'landscape';
}

function calculateGridForSize(wPost, hPost, wPaper, hPaper, marginCm, overlapCm) {
  const wPrintable = wPaper - 2 * marginCm;
  const hPrintable = hPaper - 2 * marginCm;
  
  const sW = Math.max(0.1, wPrintable - overlapCm);
  const sH = Math.max(0.1, hPrintable - overlapCm);
  
  let cols = 1;
  if (wPost > wPrintable) {
    cols = Math.max(1, Math.ceil(1 + (wPost - wPrintable) / sW));
  }
  
  let rows = 1;
  if (hPost > hPrintable) {
    rows = Math.max(1, Math.ceil(1 + (hPost - hPrintable) / sH));
  }
  
  return {
    cols,
    rows,
    gridW: (cols - 1) * sW + wPrintable,
    gridH: (rows - 1) * sH + hPrintable
  };
}

function snapPosterToGrid() {
  if (!state.imageSrc) return;
  
  const params = getGridParams();
  state.posterWidth = parseFloat(params.gridW.toFixed(1));
  state.posterHeight = parseFloat(params.gridH.toFixed(1));
  
  posterWidthInput.value = state.posterWidth;
  posterHeightInput.value = state.posterHeight;
  
  sizePresets.value = 'custom';
  setAspectLock(false); // Snap breaks initial aspect ratio lock
  
  updateAndRender();
}

// ==========================================================================
// Rendering Preview
// ==========================================================================

function updateAndRender() {
  if (!state.imageSrc) return;
  if (state.sizeMode === 'sheets') {
    recalculateDimensionsFromSheets();
  }
  renderPreview();
}

function setView(view) {
  state.activeView = view;
  if (view === 'poster') {
    tabPoster.classList.add('active');
    tabSheets.classList.remove('active');
  } else {
    tabPoster.classList.remove('active');
    tabSheets.classList.add('active');
  }
  renderPreview();
}

function renderPreview() {
  if (!state.imageSrc) {
    visualizerContainer.innerHTML = `
      <div class="empty-state" id="empty-state">
        <svg class="cloud-icon" width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4C9.11 4 6.6 5.64 5.35 8.04C2.34 8.36 0 10.91 0 14C0 17.31 2.69 20 6 20H19C21.76 20 24 17.76 24 15C24 12.36 21.95 10.22 19.35 10.04ZM19 18H6C3.79 18 2 16.21 2 14C2 11.95 3.53 10.24 5.56 10.03L6.63 9.92L7.13 8.97C8.08 7.14 9.94 6 12 6C14.89 6 17.4 8.01 17.85 10.82L18.11 12.43L19.74 12.55C21.03 12.65 22 13.7 22 15C22 16.65 20.65 18 19 18Z" fill="currentColor"/>
        </svg>
        <h3>Empieza Cargando un Diseño</h3>
        <p>Arrastra tu imagen SVG, PNG o JPG a la barra lateral o usa la <strong>Imagen de Ejemplo</strong> para ver cómo funciona.</p>
      </div>`;
    return;
  }

  const p = getGridParams();

  // Synchronize inputs based on active mode
  if (state.sizeMode === 'cm') {
    state.gridCols = p.cols;
    state.gridRows = p.rows;
    sheetColsInput.value = p.cols;
    sheetRowsInput.value = p.rows;
  } else {
    sheetEquivVal.textContent = `${state.posterWidth} × ${state.posterHeight} cm`;
  }

  // Update Footer Stats
  const totalSheets = p.cols * p.rows;
  statTotalSheets.textContent = totalSheets;
  statGridSize.textContent = `(${p.cols} col × ${p.rows} fil)`;
  
  const activeCount = totalSheets - state.inactiveSheets.size;
  statActiveSheets.textContent = activeCount;
  
  const pct = totalSheets > 0 ? Math.round((activeCount / totalSheets) * 100) : 0;
  statPercentActive.textContent = `(${pct}%)`;
  
  statFinalSize.textContent = `${state.posterWidth} × ${state.posterHeight} cm`;
  
  const wasteStr = [];
  if (p.wasteW > 0.05) wasteStr.push(`Ancho: ${p.wasteW.toFixed(1)}cm`);
  if (p.wasteH > 0.05) wasteStr.push(`Alto: ${p.wasteH.toFixed(1)}cm`);
  statWastedStrip.textContent = wasteStr.length > 0 ? `Sobrante: ${wasteStr.join(' / ')}` : 'Sobrante: Ninguno';

  // Render View Modes
  if (state.activeView === 'poster') {
    renderPosterCenteredView(p);
  } else {
    renderSheetsSeparatedView(p);
  }
}

// Render mode: Poster Centered + Rejilla overlay
function renderPosterCenteredView(p) {
  // Container representing the full outer bounding box (grid + margins)
  const totalW = p.gridW + 2 * p.marginCm;
  const totalH = p.gridH + 2 * p.marginCm;

  visualizerContainer.innerHTML = '';
  
  const wrapper = document.createElement('div');
  wrapper.className = 'workspace-wrapper';
  wrapper.style.position = 'relative';
  wrapper.style.width = `${totalW * pxPerCm}px`;
  wrapper.style.height = `${totalH * pxPerCm}px`;

  // 1. Render the Poster box itself
  const posterBox = document.createElement('div');
  posterBox.className = 'poster-preview-box';
  posterBox.style.left = `${p.marginCm * pxPerCm}px`;
  posterBox.style.top = `${p.marginCm * pxPerCm}px`;
  posterBox.style.width = `${state.posterWidth * pxPerCm}px`;
  posterBox.style.height = `${state.posterHeight * pxPerCm}px`;

  // Inside poster, place scaled image
  const img = document.createElement('img');
  img.className = 'poster-preview-image';
  img.src = state.imageSrc;
  
  // Apply absolute positioning and crop zoom sizing
  img.style.position = 'absolute';
  img.style.left = `${p.xFinal * pxPerCm}px`;
  img.style.top = `${p.yFinal * pxPerCm}px`;
  img.style.width = `${p.wZoomed * pxPerCm}px`;
  img.style.height = `${p.hZoomed * pxPerCm}px`;

  posterBox.appendChild(img);
  wrapper.appendChild(posterBox);

  // 2. Render Overlay Grid cells
  const gridOverlay = document.createElement('div');
  gridOverlay.className = 'poster-grid-overlay';
  gridOverlay.style.width = '100%';
  gridOverlay.style.height = '100%';
  gridOverlay.style.position = 'absolute';
  gridOverlay.style.left = '0';
  gridOverlay.style.top = '0';
  gridOverlay.style.display = 'block'; // Manual absolute positioning for accuracy
  
  for (let r = 0; r < p.rows; r++) {
    for (let c = 0; c < p.cols; c++) {
      const coordStr = `${r},${c}`;
      const cell = document.createElement('div');
      cell.className = 'grid-overlay-cell';
      if (state.inactiveSheets.has(coordStr)) {
        cell.classList.add('inactive');
      }
      
      // Position is relative to wrapper (so shift by margin is avoided since sheet coordinates start at c*sW)
      cell.style.position = 'absolute';
      cell.style.left = `${(c * p.sW) * pxPerCm}px`;
      cell.style.top = `${(r * p.sH) * pxPerCm}px`;
      cell.style.width = `${p.wPaper * pxPerCm}px`;
      cell.style.height = `${p.hPaper * pxPerCm}px`;
      
      // Set CSS variables for margin boundaries inside cell
      cell.style.setProperty('--margin-left', `${p.marginCm * pxPerCm}px`);
      cell.style.setProperty('--margin-top', `${p.marginCm * pxPerCm}px`);
      cell.style.setProperty('--margin-right', `${p.marginCm * pxPerCm}px`);
      cell.style.setProperty('--margin-bottom', `${p.marginCm * pxPerCm}px`);
      
      // Set CSS variables for overlap highlight band (right and bottom edges)
      // We only show overlap highlight on sheets that actually overlap neighbors
      const overlapW = (c < p.cols - 1) ? p.overlapCm * pxPerCm : 0;
      const overlapH = (r < p.rows - 1) ? p.overlapCm * pxPerCm : 0;
      cell.style.setProperty('--overlap-w', `${overlapW}px`);
      cell.style.setProperty('--overlap-h', `${overlapH}px`);

      // Cell Page Info label
      const label = document.createElement('div');
      label.className = 'grid-overlay-cell-label';
      label.textContent = `H: ${r + 1}-${c + 1}`;
      cell.appendChild(label);

      // Click to toggle active state
      cell.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleSheet(r, c);
      });

      gridOverlay.appendChild(cell);
    }
  }

  wrapper.appendChild(gridOverlay);
  visualizerContainer.appendChild(wrapper);
}

// Render mode: Paper sheet cards laid out side by side
function renderSheetsSeparatedView(p) {
  visualizerContainer.innerHTML = '';
  
  const gridContainer = document.createElement('div');
  gridContainer.className = 'sheets-preview-grid';
  gridContainer.style.gridTemplateColumns = `repeat(${p.cols}, auto)`;
  
  // Use a constant sheet display scale (so sheets are around 200px wide)
  const sheetScale = 220 / p.wPaper; 

  for (let r = 0; r < p.rows; r++) {
    for (let c = 0; c < p.cols; c++) {
      const coordStr = `${r},${c}`;
      const isInactive = state.inactiveSheets.has(coordStr);
      
      const card = document.createElement('div');
      card.className = 'sheet-paper-card';
      if (isInactive) card.classList.add('inactive');
      
      card.style.width = `${p.wPaper * sheetScale}px`;
      card.style.height = `${p.hPaper * sheetScale}px`;

      // Printable area boundary box
      const printBox = document.createElement('div');
      printBox.className = 'sheet-printable-area';
      printBox.style.setProperty('--margin-left', `${p.marginCm * sheetScale}px`);
      printBox.style.setProperty('--margin-top', `${p.marginCm * sheetScale}px`);
      printBox.style.setProperty('--margin-right', `${p.marginCm * sheetScale}px`);
      printBox.style.setProperty('--margin-bottom', `${p.marginCm * sheetScale}px`);

      // Sliced Image
      const img = document.createElement('img');
      img.className = 'sheet-image-render';
      img.src = state.imageSrc;
      
      img.style.position = 'absolute';
      img.style.width = `${p.wZoomed * sheetScale}px`;
      img.style.height = `${p.hZoomed * sheetScale}px`;
      
      const imgX = p.xFinal - (c * p.sW);
      const imgY = p.yFinal - (r * p.sH);
      img.style.left = `${imgX * sheetScale}px`;
      img.style.top = `${imgY * sheetScale}px`;

      printBox.appendChild(img);
      
      // Draw overlap guides in sheets view
      if (state.showGuides) {
        if (c < p.cols - 1) {
          const guide = document.createElement('div');
          guide.className = 'sheet-overlap-marker';
          guide.style.right = '0';
          guide.style.top = '0';
          guide.style.width = `${p.overlapCm * sheetScale}px`;
          guide.style.height = '100%';
          guide.style.borderLeftWidth = '1px';
          printBox.appendChild(guide);
        }
        if (r < p.rows - 1) {
          const guide = document.createElement('div');
          guide.className = 'sheet-overlap-marker';
          guide.style.left = '0';
          guide.style.bottom = '0';
          guide.style.width = '100%';
          guide.style.height = `${p.overlapCm * sheetScale}px`;
          guide.style.borderTopWidth = '1px';
          printBox.appendChild(guide);
        }
      }

      card.appendChild(printBox);

      // Label Tag
      const tag = document.createElement('div');
      tag.className = 'sheet-info-tag';
      tag.textContent = `${r + 1},${c + 1}`;
      card.appendChild(tag);

      // Click to toggle
      card.addEventListener('click', () => {
        toggleSheet(r, c);
      });

      gridContainer.appendChild(card);
    }
  }

  visualizerContainer.appendChild(gridContainer);
}

function toggleSheet(r, c) {
  const coordStr = `${r},${c}`;
  if (state.inactiveSheets.has(coordStr)) {
    state.inactiveSheets.delete(coordStr);
  } else {
    state.inactiveSheets.add(coordStr);
  }
  renderPreview();
}

// ==========================================================================
// Print Sheet Generation & Dialogue launch
// ==========================================================================

function triggerPrint() {
  if (!state.imageSrc) return;
  
  const p = getGridParams();
  const totalSheets = p.cols * p.rows;
  
  // If all sheets are disabled, alert
  if (state.inactiveSheets.size === totalSheets) {
    alert("Por favor, activa al menos una hoja de papel para imprimir.");
    return;
  }

  // 1. Configure browser page settings in CSS
  const orientation = p.wPaper > p.hPaper ? 'landscape' : 'portrait';
  
  // Set size dynamically in A4, Letter, legal, A3 or custom mm size
  let sizeStr = 'A4';
  if (state.paperSize === 'letter') sizeStr = 'letter';
  else if (state.paperSize === 'legal') sizeStr = '355.6mm 215.9mm'; // custom size for Legal
  else if (state.paperSize === 'a3') sizeStr = 'A3';
  else sizeStr = `${p.wPaper * 10}mm ${p.hPaper * 10}mm`; // fallback precise mm
  
  dynamicPrintStyle.textContent = `@page { size: ${sizeStr} ${orientation}; margin: 0; }`;

  // 2. Build Print DOM
  printArea.innerHTML = '';
  
  for (let r = 0; r < p.rows; r++) {
    for (let c = 0; c < p.cols; c++) {
      const coordStr = `${r},${c}`;
      if (state.inactiveSheets.has(coordStr)) {
        continue; // Skip printing this sheet
      }
      
      const page = document.createElement('div');
      page.className = `print-page ${orientation}`;
      page.style.width = `${p.wPaper * 10}mm`;
      page.style.height = `${p.hPaper * 10}mm`;

      const content = document.createElement('div');
      content.className = 'print-printable-content';
      content.style.left = `${p.marginCm * 10}mm`;
      content.style.top = `${p.marginCm * 10}mm`;
      content.style.width = `${p.wPrintable * 10}mm`;
      content.style.height = `${p.hPrintable * 10}mm`;

      // High-res Image scaled and offset mathematically
      const img = document.createElement('img');
      img.className = 'print-image-render';
      img.src = state.imageSrc;
      img.style.width = `${p.wZoomed * 10}mm`;
      img.style.height = `${p.hZoomed * 10}mm`;
      
      const imgX = p.xFinal - (c * p.sW);
      const imgY = p.yFinal - (r * p.sH);
      img.style.left = `${imgX * 10}mm`;
      img.style.top = `${imgY * 10}mm`;

      content.appendChild(img);

      // Draw alignment overlap lines and labels
      if (state.showGuides) {
        // Vertical cutting line (Right overlapping edge)
        if (c < p.cols - 1) {
          const cutLine = document.createElement('div');
          cutLine.className = 'print-cut-line vertical';
          cutLine.style.left = `${p.sW * 10}mm`;
          content.appendChild(cutLine);

          const cutLabel = document.createElement('div');
          cutLabel.className = 'print-cut-label';
          cutLabel.style.left = `${p.sW * 10}mm`;
          cutLabel.style.top = '5mm';
          cutLabel.innerHTML = '✂ Cortar y solapar';
          content.appendChild(cutLabel);
        }
        
        // Horizontal cutting line (Bottom overlapping edge)
        if (r < p.rows - 1) {
          const cutLine = document.createElement('div');
          cutLine.className = 'print-cut-line horizontal';
          cutLine.style.top = `${p.sH * 10}mm`;
          content.appendChild(cutLine);

          const cutLabel = document.createElement('div');
          cutLabel.className = 'print-cut-label';
          cutLabel.style.top = `${p.sH * 10}mm`;
          cutLabel.style.left = '5mm';
          cutLabel.innerHTML = '✂ Cortar y solapar';
          content.appendChild(cutLabel);
        }
      }

      page.appendChild(content);
      printArea.appendChild(page);
    }
  }

  // 3. Trigger printer window
  window.print();
}
