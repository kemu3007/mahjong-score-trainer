(() => {
  "use strict";

  const MAN_NUMERALS = ["一", "二", "三", "四", "五", "六", "七", "八", "九"];
  const HONORS = ["東", "南", "西", "北", "白", "發", "中"];

  function pinCircle(cx, cy, color, radius = 7) {
    return `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${color}" stroke="#f7f2df" stroke-width="1.2"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${Math.max(2, radius - 3.2)}" fill="none" stroke="#ffffff" stroke-opacity="0.45" stroke-width="1"/>`;
  }

  function pinSvg(number) {
    const blue = "#27658a";
    const green = "#24714c";
    const red = "#b6372d";
    if (number === 1) {
      return `<circle cx="30" cy="40" r="20" fill="#1f6c69" stroke="#d7d06b" stroke-width="2"/>` +
        `<circle cx="30" cy="40" r="13" fill="#e0c75c"/>` +
        `<circle cx="30" cy="40" r="7" fill="#b7382e"/>` +
        `<circle cx="30" cy="40" r="2.5" fill="#f6e8b4"/>`;
    }

    const layouts = {
      2: [[30, 23, green], [30, 57, green]],
      3: [[17, 19, blue], [30, 40, red], [43, 61, blue]],
      4: [[19, 22, blue], [41, 22, green], [19, 58, green], [41, 58, blue]],
      5: [[19, 21, blue], [41, 21, green], [30, 40, red], [19, 59, green], [41, 59, blue]],
      6: [[19, 20, green], [41, 20, green], [19, 40, green], [41, 40, green], [19, 60, green], [41, 60, green]],
      7: [[17, 23, green], [30, 23, green], [43, 23, green], [19, 52, blue], [41, 52, blue], [19, 65, blue], [41, 65, blue]],
      8: [[20, 15, blue], [40, 15, blue], [20, 32, blue], [40, 32, blue], [20, 49, blue], [40, 49, blue], [20, 66, blue], [40, 66, blue]],
      9: [
        [16, 18, green], [30, 18, green], [44, 18, green],
        [16, 40, red], [30, 40, red], [44, 40, red],
        [16, 62, blue], [30, 62, blue], [44, 62, blue]
      ]
    };
    return layouts[number].map(([x, y, color]) => pinCircle(x, y, color, number === 9 ? 6.3 : 7)).join("");
  }

  function bamboo(x, y, rotate = 0) {
    return `<g transform="translate(${x} ${y}) rotate(${rotate})">` +
      `<rect x="-3.4" y="-13" width="6.8" height="26" rx="2.6" fill="#1f6c47"/>` +
      `<path d="M-3.2 -7h6.4M-3.2 0h6.4M-3.2 7h6.4" stroke="#d7b455" stroke-width="1.1"/>` +
      `<rect x="-3.4" y="-13" width="6.8" height="4" rx="1.4" fill="#b63a2d"/>` +
      `</g>`;
  }

  function souSvg(number) {
    if (number === 1) {
      return `<g transform="translate(30 40)">` +
        `<path d="M0-24C8-21 12-13 9-5C17-1 17 9 8 13L5 24L-2 14L-13 19L-8 7C-17 2-15-11-7-15C-5-21-3-24 0-24Z" fill="#1d6d49"/>` +
        `<path d="M-5-7C1-11 8-8 9-2C3-4-1 0-6 5Z" fill="#3e8b57"/>` +
        `<circle cx="2" cy="-14" r="2.2" fill="#e1bd4d"/>` +
        `<circle cx="2.5" cy="-14" r="0.9" fill="#162b23"/>` +
        `<path d="M7-17L15-13L7-11Z" fill="#b6372d"/>` +
        `<path d="M-8 11L-13 23M2 13L6 24" stroke="#b6372d" stroke-width="2.2" stroke-linecap="round"/>` +
        `</g>`;
    }

    const layouts = {
      2: [[30, 22, 0], [30, 58, 0]],
      3: [[30, 19, 0], [19, 57, 0], [41, 57, 0]],
      4: [[20, 22, 0], [40, 22, 0], [20, 58, 0], [40, 58, 0]],
      5: [[20, 21, 0], [40, 21, 0], [30, 40, 0], [20, 59, 0], [40, 59, 0]],
      6: [[20, 19, 8], [40, 19, -8], [20, 40, -8], [40, 40, 8], [20, 61, 8], [40, 61, -8]],
      7: [[17, 22, -8], [30, 22, 0], [43, 22, 8], [20, 54, 0], [40, 54, 0], [20, 65, 0], [40, 65, 0]],
      8: [[20, 15, 7], [40, 15, -7], [20, 32, -7], [40, 32, 7], [20, 49, 7], [40, 49, -7], [20, 66, -7], [40, 66, 7]],
      9: [[17, 18, -7], [30, 18, 0], [43, 18, 7], [17, 40, 0], [30, 40, 0], [43, 40, 0], [17, 62, -7], [30, 62, 0], [43, 62, 7]]
    };
    return layouts[number].map(([x, y, rotate]) => bamboo(x, y, rotate)).join("");
  }

  function honorSvg(number) {
    if (number === 4) {
      return `<rect x="13" y="14" width="34" height="52" rx="4" fill="none" stroke="#34748b" stroke-width="3"/>` +
        `<rect x="17" y="18" width="26" height="44" rx="2" fill="none" stroke="#34748b" stroke-opacity="0.35" stroke-width="1"/>`;
    }
    const colors = {
      0: "#1f3550",
      1: "#1f3550",
      2: "#1f3550",
      3: "#1f3550",
      5: "#217049",
      6: "#b52e26"
    };
    return `<text x="30" y="54" text-anchor="middle" font-family="Yu Mincho, Hiragino Mincho ProN, Noto Serif JP, serif" font-size="40" font-weight="900" fill="${colors[number]}">${HONORS[number]}</text>`;
  }

  function tileSvg(tile) {
    if (tile < 9) {
      return `<text x="30" y="33" text-anchor="middle" font-family="Yu Mincho, Hiragino Mincho ProN, Noto Serif JP, serif" font-size="31" font-weight="900" fill="#b52c24">${MAN_NUMERALS[tile]}</text>` +
        `<text x="30" y="63" text-anchor="middle" font-family="Yu Mincho, Hiragino Mincho ProN, Noto Serif JP, serif" font-size="23" font-weight="900" fill="#b52c24">萬</text>`;
    }
    if (tile < 18) {
      return pinSvg(tile - 8);
    }
    if (tile < 27) {
      return souSvg(tile - 17);
    }
    return honorSvg(tile - 27);
  }

  function labelFor(tile) {
    if (tile < 9) return `${tile + 1}萬`;
    if (tile < 18) return `${tile - 8}筒`;
    if (tile < 27) return `${tile - 17}索`;
    return HONORS[tile - 27];
  }

  function create(tile, { small = false, winning = false } = {}) {
    const element = document.createElement("span");
    element.className = "tile";
    if (small) element.classList.add("tile-small");
    if (winning) element.classList.add("tile-winning");
    element.setAttribute("role", "img");
    element.setAttribute("aria-label", labelFor(tile));
    element.dataset.tile = String(tile);
    element.innerHTML = `<svg viewBox="0 0 60 80" aria-hidden="true" focusable="false">${tileSvg(tile)}</svg>`;
    return element;
  }

  function row(tiles, options = {}) {
    const rowElement = document.createElement("div");
    rowElement.className = "tile-row";
    tiles.forEach((tile, index) => {
      rowElement.append(create(tile, {
        small: options.small,
        winning: index === options.winningIndex
      }));
    });
    return rowElement;
  }

  window.MahjongTile = Object.freeze({ create, row, labelFor });
})();