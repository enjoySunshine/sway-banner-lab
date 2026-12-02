// Renders the three-layer, four-column banner using the library's own
// stack + wiggle offset, so the geometry comes straight from the data.
//
//   node scripts/render-banner.mjs   # writes img/sway-banner.svg + .png

import {writeFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import stack from "../src/stack.js";
import stackOffsetWiggle from "../src/offset/wiggle.js";

// Layers bottom-to-top: 甲, 乙, 丙. Thicknesses per column, left to right.
const layers = [
  {key: "jia",  name: "甲", color: "#453a72", ink: "#ffffff"},
  {key: "yi",   name: "乙", color: "#8a83b6", ink: "#ffffff"},
  {key: "bing", name: "丙", color: "#d6d1e8", ink: "#3a3360"}
];

const thickness = {
  jia:  [2, 3, 2, 6],
  yi:   [1, 5, 2, 1],
  bing: [4, 1, 3, 1]
};

const columns = thickness.jia.length;
const data = Array.from({length: columns}, (_, j) =>
  Object.fromEntries(layers.map(({key}) => [key, thickness[key][j]]))
);

const series = stack()
  .keys(layers.map(({key}) => key))
  .value((d, key) => d[key])
  .offset(stackOffsetWiggle)(data);

const values = series.flatMap(s => s.flatMap(([low, high]) => [low, high]));
const yMin = Math.min(0, ...values);
const yMax = Math.max(0, ...values);

// Layout, in pixels. The paddings are set so no edge label can collide with
// the title block above or the column captions below.
const margin = {top: 96, right: 56, bottom: 120, left: 96};
const scale = 62;                        // pixels per unit of thickness
const padTop = 1.3 * scale;              // room above the highest top edge
const padBottom = 1.3 * scale;           // room below the lowest bottom edge
const barWidth = 96;
const barGap = 36;
const plotWidth = columns * barWidth + (columns - 1) * barGap;
const plotHeight = (yMax - yMin) * scale + padTop + padBottom;
const width = margin.left + plotWidth + margin.right;
const height = margin.top + plotHeight + margin.bottom;

const y = v => margin.top + padTop + (yMax - v) * scale;
const zeroY = y(0);
const columnX = j => margin.left + j * (barWidth + barGap);

const fmt = v => Math.abs(v) < 0.00005 ? "0.0000" : v.toFixed(4);

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function text(x, yy, s, {anchor = "start", size = 15, fill = "#3a3a3a", weight = 400, family = "DejaVu Sans"} = {}) {
  return `<text x="${x.toFixed(2)}" y="${yy.toFixed(2)}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(s)}</text>`;
}

// Edge labels are pinned to the bars (not just near them) with a small
// connector, so a reader can trace each number to the edge it belongs to.
function leader(x0, y0, x1, y1) {
  return `<path d="M${x0.toFixed(2)},${y0.toFixed(2)}L${x1.toFixed(2)},${y1.toFixed(2)}" stroke="#b9b3cf" stroke-width="1" fill="none"/>`;
}

const out = [];
out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`);
out.push(`<rect width="${width}" height="${height}" fill="#ffffff"/>`);
out.push(`<rect x="${margin.left - 18}" y="${margin.top - 22}" width="${plotWidth + 36}" height="${plotHeight + 44}" fill="#fbfbfd" rx="8"/>`);

// Stacked bars, bottom layer first.
series.forEach((s, li) => {
  const {name, color, ink} = layers[li];
  s.forEach(([a, b], j) => {
    const top = Math.max(a, b), bottom = Math.min(a, b);
    const x = columnX(j);
    const rectY = y(top);
    const rectH = (top - bottom) * scale;
    out.push(`<rect x="${x}" y="${rectY.toFixed(2)}" width="${barWidth}" height="${rectH.toFixed(2)}" fill="${color}"/>`);
    if (rectH > 22) {
      out.push(text(x + barWidth / 2, y((top + bottom) / 2) + 6, name, {anchor: "middle", size: 17, fill: ink, weight: 500, family: "Noto Sans SC"}));
    }
  });
});

// The zero line, drawn over the bars so column 2's 甲 visibly crosses it.
out.push(`<line x1="${margin.left - 18}" y1="${zeroY.toFixed(2)}" x2="${margin.left + plotWidth + 18}" y2="${zeroY.toFixed(2)}" stroke="#1f1f1f" stroke-width="1.6"/>`);
out.push(text(margin.left - 28, zeroY + 5, "0", {anchor: "end", size: 14, fill: "#1f1f1f"}));
out.push(text(margin.left - 28, zeroY - 15, "零线", {anchor: "end", size: 14, fill: "#1f1f1f", family: "Noto Sans SC"}));

// Upper edge (top of 丙) above every column.
series[series.length - 1].forEach(([a, b], j) => {
  const top = Math.max(a, b);
  const cx = columnX(j) + barWidth / 2;
  const edge = y(top);
  out.push(leader(cx, edge - 2, cx, edge - 14));
  out.push(text(cx, edge - 20, fmt(top), {anchor: "middle", size: 14, fill: "#2b2b2b"}));
});

// Lower edge (bottom of 甲) beneath every column; red where it dips below zero.
series[0].forEach(([a, b], j) => {
  const bottom = Math.min(a, b);
  const cx = columnX(j) + barWidth / 2;
  const edge = y(bottom);
  out.push(leader(cx, edge + 2, cx, edge + 14));
  out.push(text(cx, edge + 28, fmt(bottom), {
    anchor: "middle", size: 14, fill: bottom < 0 ? "#a33636" : "#2b2b2b", weight: bottom < 0 ? 600 : 400
  }));
});

// Column captions.
const ordinals = ["一", "二", "三", "四"];
for (let j = 0; j < columns; ++j) {
  out.push(text(columnX(j) + barWidth / 2, height - 74, `第${ordinals[j]}列`, {anchor: "middle", size: 14, fill: "#5a5a5a", family: "Noto Sans SC"}));
}

// Legend, top layer first: 丙, 乙, 甲.
const legendY = height - 30;
let lx = margin.left - 18;
for (const {key, name, color} of layers.slice().reverse()) {
  out.push(`<rect x="${lx.toFixed(1)}" y="${legendY - 12}" width="15" height="15" fill="${color}" rx="2"/>`);
  out.push(text(lx + 21, legendY + 1, name, {size: 15, fill: "#2b2b2b", family: "Noto Sans SC"}));
  out.push(text(lx + 40, legendY + 1, thickness[key].join(" "), {size: 14, fill: "#6a6a6a"}));
  lx += 176;
}

// Title and method note.
out.push(text(margin.left - 18, 36, "三层横幅 · 底边离开零线", {size: 19, weight: 600, fill: "#222", family: "Noto Sans SC"}));
out.push(text(width - margin.right, 36, "stack · stackOffsetWiggle", {anchor: "end", size: 13, fill: "#8a8a8a"}));
out.push(text(margin.left - 18, 58, "四列厚度 甲 2 3 2 6 · 乙 1 5 2 1 · 丙 4 1 3 1（自下而上）", {size: 12.5, fill: "#6a6a6a", family: "Noto Sans SC"}));

out.push(`</svg>`);

const svg = out.join("\n") + "\n";
const svgUrl = new URL("../img/sway-banner.svg", import.meta.url);
writeFileSync(svgUrl, svg);
execFileSync("convert", ["-density", "144", svgUrl.pathname, new URL("../img/sway-banner.png", import.meta.url).pathname]);

console.log(`wrote ${svgUrl.pathname} (${width}×${height})`);
