(() => {
  "use strict";

  const HONORS = ["東", "南", "西", "北", "白", "發", "中"];
  const BACK_FILE = "p_bk_1.gif";
  const HONOR_FILES = [
    "p_ji_e_1.gif",
    "p_ji_s_1.gif",
    "p_ji_w_1.gif",
    "p_ji_n_1.gif",
    "p_no_1.gif",
    "p_ji_h_1.gif",
    "p_ji_c_1.gif"
  ];

  function fileFor(tile) {
    if (tile < 9) return `p_ms${tile + 1}_1.gif`;
    if (tile < 18) return `p_ps${tile - 8}_1.gif`;
    if (tile < 27) return `p_ss${tile - 17}_1.gif`;
    return HONOR_FILES[tile - 27];
  }

  function labelFor(tile) {
    if (tile < 9) return `${tile + 1}萬`;
    if (tile < 18) return `${tile - 8}筒`;
    if (tile < 27) return `${tile - 17}索`;
    return HONORS[tile - 27];
  }

  function create(tile, { small = false, winning = false, faceDown = false } = {}) {
    const element = document.createElement("span");
    element.className = "tile";
    if (small) element.classList.add("tile-small");
    if (winning) element.classList.add("tile-winning");
    element.setAttribute("role", "img");
    element.setAttribute("aria-label", faceDown ? `${labelFor(tile)}（伏せ牌）` : labelFor(tile));
    element.dataset.tile = String(tile);

    const image = document.createElement("img");
    image.className = "tile-image";
    image.src = `assets/tiles/${faceDown ? BACK_FILE : fileFor(tile)}`;
    image.alt = "";
    image.draggable = false;
    image.decoding = "async";
    element.append(image);
    return element;
  }

  function row(tiles, options = {}) {
    const rowElement = document.createElement("div");
    rowElement.className = "tile-row";
    const faceDown = new Set(options.faceDownIndexes || []);
    tiles.forEach((tile, index) => {
      rowElement.append(create(tile, {
        small: options.small,
        winning: index === options.winningIndex,
        faceDown: faceDown.has(index)
      }));
    });
    return rowElement;
  }

  window.MahjongTile = Object.freeze({ create, row, labelFor, fileFor });
})();