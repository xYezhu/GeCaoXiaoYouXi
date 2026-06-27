const GRASS_VARIANTS = [
  {
    fill: "#9bd45b",
    top: "rgba(223, 246, 127, 0.18)",
    bottom: "rgba(77, 136, 50, 0.16)",
    blade: "rgba(78, 128, 52, 0.55)",
    fleck: "rgba(236, 247, 151, 0.28)"
  },
  {
    fill: "#8dcc4f",
    top: "rgba(216, 240, 111, 0.14)",
    bottom: "rgba(57, 116, 44, 0.18)",
    blade: "rgba(60, 118, 48, 0.5)",
    fleck: "rgba(226, 239, 127, 0.24)"
  },
  {
    fill: "#a8db64",
    top: "rgba(241, 250, 160, 0.15)",
    bottom: "rgba(83, 145, 54, 0.14)",
    blade: "rgba(77, 133, 56, 0.44)",
    fleck: "rgba(250, 255, 178, 0.25)"
  },
  {
    fill: "#91c856",
    top: "rgba(215, 237, 119, 0.12)",
    bottom: "rgba(44, 101, 47, 0.18)",
    blade: "rgba(50, 108, 48, 0.48)",
    fleck: "rgba(220, 240, 133, 0.2)"
  },
  {
    fill: "#a3d35a",
    top: "rgba(235, 247, 139, 0.14)",
    bottom: "rgba(94, 132, 42, 0.15)",
    blade: "rgba(81, 124, 45, 0.48)",
    fleck: "rgba(248, 245, 158, 0.22)"
  }
];

const TERRAIN_TYPES = new Set(["grass"]);
const SOIL_DEPTH_RATIO = 0.46;

export function createSceneGrid(config) {
  const scene = {
    columns: config.columns,
    rows: config.rows,
    baseTileSize: config.tileSize,
    seed: config.seed ?? 1,
    tileSize: config.tileSize,
    bounds: {
      x: 0,
      y: 0,
      width: config.columns * config.tileSize,
      height: config.rows * config.tileSize
    },
    visualBounds: {
      x: 0,
      y: 0,
      width: config.columns * config.tileSize,
      height: config.rows * config.tileSize + config.tileSize * SOIL_DEPTH_RATIO
    },
    soilDepth: config.tileSize * SOIL_DEPTH_RATIO,
    cells: [],
    objects: new Map(),
    version: 0
  };

  for (let row = 0; row < scene.rows; row += 1) {
    for (let column = 0; column < scene.columns; column += 1) {
      scene.cells.push(createCell(scene, column, row));
    }
  }

  scene.getCell = (column, row) => {
    if (!isInsideGrid(scene, column, row)) {
      return null;
    }

    return scene.cells[toIndex(scene, column, row)];
  };

  scene.forEachCell = (callback) => {
    for (const cell of scene.cells) {
      callback(cell);
    }
  };

  scene.worldToCell = (x, y) => {
    const localX = x - scene.bounds.x;
    const localY = y - scene.bounds.y;
    const column = Math.floor(localX / scene.tileSize);
    const row = Math.floor(localY / scene.tileSize);

    return scene.getCell(column, row);
  };

  scene.cellToWorld = (column, row, anchor = "center") => {
    const cellX = scene.bounds.x + column * scene.tileSize;
    const cellY = scene.bounds.y + row * scene.tileSize;

    if (anchor === "top-left") {
      return {
        x: cellX,
        y: cellY
      };
    }

    return {
      x: cellX + scene.tileSize / 2,
      y: cellY + scene.tileSize / 2
    };
  };

  scene.setCellTerrain = (column, row, terrain) => {
    if (!TERRAIN_TYPES.has(terrain)) {
      throw new Error(`Unknown terrain type: ${terrain}`);
    }

    const cell = scene.getCell(column, row);

    if (!cell) {
      return null;
    }

    cell.terrain = terrain;
    scene.version += 1;
    return cell;
  };

  scene.canPlace = ({ column, row, width = 1, height = 1 }) => {
    for (let y = row; y < row + height; y += 1) {
      for (let x = column; x < column + width; x += 1) {
        const cell = scene.getCell(x, y);

        if (!cell || cell.blocked || cell.occupantId) {
          return false;
        }
      }
    }

    return true;
  };

  scene.placeObject = ({
    id,
    column,
    row,
    width = 1,
    height = 1,
    type = "object",
    data = {}
  }) => {
    if (!id || !scene.canPlace({ column, row, width, height })) {
      return null;
    }

    const object = {
      id,
      type,
      column,
      row,
      width,
      height,
      data
    };

    scene.objects.set(id, object);

    for (let y = row; y < row + height; y += 1) {
      for (let x = column; x < column + width; x += 1) {
        const cell = scene.getCell(x, y);
        cell.occupantId = id;
        cell.blocked = true;
      }
    }

    scene.version += 1;
    return object;
  };

  scene.removeObject = (id) => {
    const object = scene.objects.get(id);

    if (!object) {
      return false;
    }

    scene.objects.delete(id);

    for (let y = object.row; y < object.row + object.height; y += 1) {
      for (let x = object.column; x < object.column + object.width; x += 1) {
        const cell = scene.getCell(x, y);

        if (cell?.occupantId === id) {
          cell.occupantId = null;
          cell.blocked = false;
        }
      }
    }

    scene.version += 1;
    return true;
  };

  return scene;
}

export function updateSceneLayout(scene, width, height) {
  const tileByWidth = width / scene.columns;
  const tileByHeight = height / (scene.rows + SOIL_DEPTH_RATIO);
  const fittedTile = Math.floor(Math.min(scene.baseTileSize, tileByWidth, tileByHeight));

  scene.tileSize = Math.max(12, fittedTile);
  scene.soilDepth = Math.round(scene.tileSize * SOIL_DEPTH_RATIO);
  scene.bounds.width = scene.tileSize * scene.columns;
  scene.bounds.height = scene.tileSize * scene.rows;
  scene.visualBounds.width = scene.bounds.width;
  scene.visualBounds.height = scene.bounds.height + scene.soilDepth;
  scene.visualBounds.x = Math.round((width - scene.visualBounds.width) / 2);
  scene.visualBounds.y = Math.round((height - scene.visualBounds.height) / 2);
  scene.bounds.x = scene.visualBounds.x;
  scene.bounds.y = scene.visualBounds.y;
}

export function drawSceneGrid(ctx, scene, canvasWidth, canvasHeight) {
  drawBackdrop(ctx, canvasWidth, canvasHeight);
  drawFieldShadow(ctx, scene);

  for (const cell of scene.cells) {
    drawGrassCell(ctx, scene, cell);
  }

  drawGridLines(ctx, scene);
  drawSeamGrass(ctx, scene);
  drawSoilLayer(ctx, scene);
  drawOuterEdge(ctx, scene);
}

export function scalePointBetweenSceneLayouts(point, previousBounds, nextBounds) {
  if (previousBounds.width <= 0 || previousBounds.height <= 0) {
    point.x = nextBounds.x + nextBounds.width / 2;
    point.y = nextBounds.y + nextBounds.height / 2;
    return;
  }

  const normalizedX = (point.x - previousBounds.x) / previousBounds.width;
  const normalizedY = (point.y - previousBounds.y) / previousBounds.height;

  point.x = nextBounds.x + normalizedX * nextBounds.width;
  point.y = nextBounds.y + normalizedY * nextBounds.height;
}

function createCell(scene, column, row) {
  const cluster = hash01(scene.seed + 71, Math.floor(column / 3), Math.floor(row / 3));
  const local = hash01(scene.seed + 193, column, row);
  const variant =
    Math.floor((cluster * 0.68 + local * 0.32) * GRASS_VARIANTS.length) % GRASS_VARIANTS.length;

  return {
    column,
    row,
    terrain: "grass",
    variant,
    blocked: false,
    occupantId: null,
    detail: createCellDetail(scene.seed, column, row)
  };
}

function createCellDetail(seed, column, row) {
  const random = mulberry32(hash(seed, column, row));
  const blades = [];
  const flecks = [];
  const bladeCount = 5 + Math.floor(random() * 6);
  const fleckCount = 3 + Math.floor(random() * 5);

  for (let index = 0; index < bladeCount; index += 1) {
    blades.push({
      x: 0.12 + random() * 0.76,
      y: 0.18 + random() * 0.68,
      length: 0.08 + random() * 0.12,
      lean: -0.06 + random() * 0.12,
      width: 0.45 + random() * 0.55
    });
  }

  for (let index = 0; index < fleckCount; index += 1) {
    flecks.push({
      x: 0.1 + random() * 0.8,
      y: 0.12 + random() * 0.76,
      width: 0.04 + random() * 0.08,
      alpha: 0.45 + random() * 0.4
    });
  }

  return {
    blades,
    flecks,
    shade: random()
  };
}

function drawBackdrop(ctx, width, height) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#2d685c");
  gradient.addColorStop(1, "#183f3a");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function drawFieldShadow(ctx, scene) {
  const { x, y, width, height } = scene.visualBounds;
  const shadow = Math.max(10, scene.tileSize * 0.32);

  ctx.fillStyle = "rgba(5, 17, 15, 0.28)";
  ctx.fillRect(x + shadow * 0.38, y + shadow * 0.54, width, height);
  ctx.fillStyle = "rgba(31, 80, 52, 0.32)";
  ctx.fillRect(x - 2, y - 2, width + 4, height + 4);
}

function drawGrassCell(ctx, scene, cell) {
  const tile = scene.tileSize;
  const x = scene.bounds.x + cell.column * tile;
  const y = scene.bounds.y + cell.row * tile;
  const variant = GRASS_VARIANTS[cell.variant];
  const inner = Math.max(1, tile * 0.03);
  const bottomBand = Math.max(2, tile * 0.08);

  ctx.fillStyle = variant.fill;
  ctx.fillRect(x, y, tile, tile);

  ctx.fillStyle = variant.top;
  ctx.fillRect(x + inner, y + inner, tile - inner * 2, tile * (0.42 + cell.detail.shade * 0.16));

  ctx.fillStyle = variant.bottom;
  ctx.fillRect(x, y + tile - bottomBand, tile, bottomBand);

  drawFlecks(ctx, x, y, tile, variant, cell.detail.flecks);
  drawBlades(ctx, x, y, tile, variant, cell.detail.blades);
}

function drawFlecks(ctx, x, y, tile, variant, flecks) {
  for (const fleck of flecks) {
    ctx.globalAlpha = fleck.alpha;
    ctx.fillStyle = variant.fleck;
    ctx.fillRect(x + fleck.x * tile, y + fleck.y * tile, fleck.width * tile, Math.max(1, tile * 0.018));
  }

  ctx.globalAlpha = 1;
}

function drawBlades(ctx, x, y, tile, variant, blades) {
  ctx.lineCap = "round";
  ctx.strokeStyle = variant.blade;

  for (const blade of blades) {
    const startX = x + blade.x * tile;
    const startY = y + blade.y * tile;
    const endX = startX + blade.lean * tile;
    const endY = startY - blade.length * tile;

    ctx.lineWidth = Math.max(0.7, blade.width);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo((startX + endX) / 2, startY - blade.length * tile * 0.35, endX, endY);
    ctx.stroke();
  }
}

function drawGridLines(ctx, scene) {
  const { x, y, width, height } = scene.bounds;
  const tile = scene.tileSize;
  const lineWidth = Math.max(1, Math.floor(tile * 0.03));

  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(46, 86, 39, 0.36)";

  for (let column = 1; column < scene.columns; column += 1) {
    for (let row = 0; row < scene.rows; row += 1) {
      if (hash01(scene.seed + 401, column, row) < 0.08) {
        continue;
      }

      const lineX = x + column * tile + signedNoise(scene.seed + 409, column, row) * tile * 0.035;
      const startY = y + row * tile + tile * (0.1 + hash01(scene.seed + 421, column, row) * 0.14);
      const endY = y + (row + 1) * tile - tile * (0.08 + hash01(scene.seed + 431, column, row) * 0.16);

      ctx.beginPath();
      ctx.moveTo(lineX, startY);
      ctx.quadraticCurveTo(
        lineX + signedNoise(scene.seed + 443, column, row) * tile * 0.045,
        (startY + endY) / 2,
        lineX + signedNoise(scene.seed + 457, column, row) * tile * 0.035,
        endY
      );
      ctx.stroke();
    }
  }

  for (let row = 1; row < scene.rows; row += 1) {
    for (let column = 0; column < scene.columns; column += 1) {
      if (hash01(scene.seed + 467, column, row) < 0.1) {
        continue;
      }

      const lineY = y + row * tile + signedNoise(scene.seed + 479, column, row) * tile * 0.035;
      const startX = x + column * tile + tile * (0.1 + hash01(scene.seed + 487, column, row) * 0.14);
      const endX = x + (column + 1) * tile - tile * (0.08 + hash01(scene.seed + 499, column, row) * 0.16);

      ctx.beginPath();
      ctx.moveTo(startX, lineY);
      ctx.quadraticCurveTo(
        (startX + endX) / 2,
        lineY + signedNoise(scene.seed + 503, column, row) * tile * 0.045,
        endX,
        lineY + signedNoise(scene.seed + 509, column, row) * tile * 0.035
      );
      ctx.stroke();
    }
  }

  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(219, 241, 126, 0.14)";
  ctx.beginPath();

  for (let column = 1; column < scene.columns; column += 1) {
    const lineX = Math.round(x + column * tile - lineWidth) + 0.5;
    ctx.moveTo(lineX, y + tile * 0.08);
    ctx.lineTo(lineX, y + height - tile * 0.12);
  }

  for (let row = 1; row < scene.rows; row += 1) {
    const lineY = Math.round(y + row * tile - lineWidth) + 0.5;
    ctx.moveTo(x + tile * 0.08, lineY);
    ctx.lineTo(x + width - tile * 0.08, lineY);
  }

  ctx.stroke();
  ctx.lineCap = "butt";
}

function drawSeamGrass(ctx, scene) {
  const { x, y } = scene.bounds;
  const tile = scene.tileSize;
  const bladeLength = tile * 0.11;

  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(66, 121, 47, 0.6)";

  for (let column = 1; column < scene.columns; column += 1) {
    for (let row = 0; row < scene.rows; row += 1) {
      const amount = 1 + Math.floor(hash01(scene.seed + 521, column, row) * 3);

      for (let index = 0; index < amount; index += 1) {
        const anchorX =
          x + column * tile + signedNoise(scene.seed + 541 + index, column, row) * tile * 0.08;
        const anchorY = y + (row + 0.18 + hash01(scene.seed + 547 + index, column, row) * 0.64) * tile;
        const lean = signedNoise(scene.seed + 557 + index, column, row) * tile * 0.08;

        ctx.lineWidth = 0.7 + hash01(scene.seed + 563 + index, column, row) * 0.8;
        ctx.beginPath();
        ctx.moveTo(anchorX - lean * 0.35, anchorY + bladeLength * 0.35);
        ctx.quadraticCurveTo(anchorX + lean, anchorY, anchorX + lean * 0.55, anchorY - bladeLength);
        ctx.stroke();
      }
    }
  }

  for (let row = 1; row < scene.rows; row += 1) {
    for (let column = 0; column < scene.columns; column += 1) {
      const amount = 1 + Math.floor(hash01(scene.seed + 571, column, row) * 3);

      for (let index = 0; index < amount; index += 1) {
        const anchorX = x + (column + 0.14 + hash01(scene.seed + 577 + index, column, row) * 0.72) * tile;
        const anchorY =
          y + row * tile + signedNoise(scene.seed + 587 + index, column, row) * tile * 0.08;
        const lean = signedNoise(scene.seed + 593 + index, column, row) * tile * 0.09;

        ctx.lineWidth = 0.7 + hash01(scene.seed + 599 + index, column, row) * 0.8;
        ctx.beginPath();
        ctx.moveTo(anchorX - lean * 0.28, anchorY + bladeLength * 0.32);
        ctx.quadraticCurveTo(anchorX + lean, anchorY, anchorX + lean * 0.45, anchorY - bladeLength);
        ctx.stroke();
      }
    }
  }

  ctx.lineCap = "butt";
}

function drawSoilLayer(ctx, scene) {
  const { x, y, width, height } = scene.bounds;
  const tile = scene.tileSize;
  const soilY = y + height;
  const soilDepth = scene.soilDepth;
  const lip = Math.max(3, tile * 0.11);
  const grassDrop = Math.max(2, tile * 0.06);
  const gradient = ctx.createLinearGradient(0, soilY, 0, soilY + soilDepth);

  gradient.addColorStop(0, "#b8893d");
  gradient.addColorStop(0.46, "#9a6b32");
  gradient.addColorStop(1, "#6f4c27");

  ctx.fillStyle = gradient;
  ctx.fillRect(x, soilY, width, soilDepth);

  ctx.fillStyle = "rgba(230, 188, 84, 0.3)";
  ctx.fillRect(x, soilY, width, lip * 0.34);
  ctx.fillStyle = "rgba(67, 42, 23, 0.24)";
  ctx.fillRect(x, soilY + soilDepth - lip * 0.42, width, lip * 0.42);

  ctx.lineWidth = Math.max(1, tile * 0.018);
  ctx.strokeStyle = "rgba(90, 55, 29, 0.4)";
  ctx.beginPath();
  ctx.moveTo(x, soilY + soilDepth * 0.48);
  ctx.lineTo(x + width, soilY + soilDepth * 0.48);
  ctx.stroke();

  for (let column = 0; column < scene.columns; column += 1) {
    const cellX = x + column * tile;
    const shade = hash01(scene.seed + 613, column, scene.rows);

    ctx.fillStyle = `rgba(85, 50, 24, ${0.1 + shade * 0.12})`;
    ctx.fillRect(cellX + tile * 0.03, soilY + lip * 0.15, tile * 0.04, soilDepth - lip * 0.2);

    drawSoilPebbles(ctx, scene, cellX, soilY, tile, soilDepth, column);
  }

  ctx.fillStyle = "rgba(116, 157, 54, 0.9)";
  ctx.fillRect(x, soilY - grassDrop, width, grassDrop + 1);

  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(80, 132, 48, 0.72)";

  for (let column = 0; column < scene.columns; column += 1) {
    const amount = 2 + Math.floor(hash01(scene.seed + 641, column, scene.rows) * 4);

    for (let index = 0; index < amount; index += 1) {
      const anchorX = x + (column + hash01(scene.seed + 647 + index, column, scene.rows)) * tile;
      const anchorY = soilY - grassDrop * 0.2;
      const length = tile * (0.08 + hash01(scene.seed + 653 + index, column, scene.rows) * 0.12);
      const lean = signedNoise(scene.seed + 659 + index, column, scene.rows) * tile * 0.08;

      ctx.lineWidth = 0.8 + hash01(scene.seed + 661 + index, column, scene.rows) * 0.7;
      ctx.beginPath();
      ctx.moveTo(anchorX, anchorY + grassDrop * 0.6);
      ctx.quadraticCurveTo(anchorX + lean, anchorY - length * 0.2, anchorX + lean * 0.4, anchorY - length);
      ctx.stroke();
    }
  }

  ctx.lineCap = "butt";
}

function drawSoilPebbles(ctx, scene, cellX, soilY, tile, soilDepth, column) {
  const amount = 2 + Math.floor(hash01(scene.seed + 617, column, scene.rows) * 4);

  for (let index = 0; index < amount; index += 1) {
    const pebbleX = cellX + tile * (0.16 + hash01(scene.seed + 619 + index, column, scene.rows) * 0.68);
    const pebbleY = soilY + soilDepth * (0.26 + hash01(scene.seed + 631 + index, column, scene.rows) * 0.5);
    const pebbleWidth = Math.max(1.2, tile * (0.025 + hash01(scene.seed + 633 + index, column, scene.rows) * 0.035));
    const pebbleHeight = Math.max(1, pebbleWidth * 0.55);

    ctx.fillStyle =
      hash01(scene.seed + 637 + index, column, scene.rows) > 0.45
        ? "rgba(67, 43, 25, 0.32)"
        : "rgba(221, 173, 83, 0.28)";
    ctx.beginPath();
    ctx.ellipse(pebbleX, pebbleY, pebbleWidth, pebbleHeight, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawOuterEdge(ctx, scene) {
  const { x, y, width, height } = scene.visualBounds;
  const edge = Math.max(2, scene.tileSize * 0.08);

  ctx.lineWidth = Math.max(2, scene.tileSize * 0.035);
  ctx.strokeStyle = "rgba(31, 73, 35, 0.78)";
  ctx.strokeRect(x, y, width, height);

  ctx.fillStyle = "rgba(228, 242, 143, 0.18)";
  ctx.fillRect(x, y, width, Math.max(1, edge * 0.35));
}

function isInsideGrid(scene, column, row) {
  return column >= 0 && column < scene.columns && row >= 0 && row < scene.rows;
}

function toIndex(scene, column, row) {
  return row * scene.columns + column;
}

function hash(seed, x, y) {
  let value = seed ^ (x * 374761393) ^ (y * 668265263);
  value = (value ^ (value >>> 13)) * 1274126177;
  return (value ^ (value >>> 16)) >>> 0;
}

function hash01(seed, x, y) {
  return hash(seed, x, y) / 4294967295;
}

function signedNoise(seed, x, y) {
  return hash01(seed, x, y) * 2 - 1;
}

function mulberry32(seed) {
  return function next() {
    let value = (seed += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
