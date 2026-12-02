import assert from "node:assert";
import {it} from "vitest";
import {stack, stackOffsetWiggle} from "d3-shape";

// The banner: four columns, three layers stacked bottom-to-top as 甲, 乙, 丙.
// Wiggle is what pushes the columns off the zero line; only column 1 keeps
// its 甲 bottom at 0.
const data = [
  {jia: 2, yi: 1, bing: 4},
  {jia: 3, yi: 5, bing: 1},
  {jia: 2, yi: 2, bing: 3},
  {jia: 6, yi: 1, bing: 1}
];

const thickness = {
  jia: [2, 3, 2, 6],
  yi: [1, 5, 2, 1],
  bing: [4, 1, 3, 1]
};

const bottoms = [0, -2.2222, -0.0794, -2.2669];
const tops = [7, 6.7778, 6.9206, 5.7331];

const round4 = v => +v.toFixed(4);

function banner() {
  return stack()
    .keys(["jia", "yi", "bing"])
    .value((d, key) => d[key])
    .offset(stackOffsetWiggle)(data);
}

it("banner is three layers over four columns, in the written order", () => {
  const s = banner();
  assert.deepStrictEqual(s.map(({key}) => key), ["jia", "yi", "bing"]);
  assert.deepStrictEqual(s.map(({length}) => length), [4, 4, 4]);
});

it("banner keeps every written thickness", () => {
  for (const d of banner()) {
    d.forEach(([y0, y1], j) => assert.strictEqual(round4(y1 - y0), thickness[d.key][j]));
  }
});

it("banner layers sit flush on the layer below", () => {
  const s = banner();
  for (let j = 0; j < 4; ++j) {
    assert.strictEqual(s[1][j][0], s[0][j][1]);
    assert.strictEqual(s[2][j][0], s[1][j][1]);
  }
});

it("banner bottoms leave the zero line except the first column", () => {
  const s = banner();
  assert.deepStrictEqual(s[0].map(([y0]) => round4(y0)), bottoms);
  assert.strictEqual(s[0][0][0], 0);
  assert.deepStrictEqual(s[2].map(([, y1]) => round4(y1)), tops);
});

it("banner column heights are still the sums of the thicknesses", () => {
  const s = banner();
  for (let j = 0; j < 4; ++j) {
    const sum = thickness.jia[j] + thickness.yi[j] + thickness.bing[j];
    assert.strictEqual(round4(s[2][j][1] - s[0][j][0]), sum);
    assert.strictEqual(round4(s[2][j][1]), tops[j]);
    assert.strictEqual(round4(s[0][j][0]), bottoms[j]);
  }
});

it("banner column 2's 甲 straddles the zero line", () => {
  const [y0, y1] = banner()[0][1];
  assert.strictEqual(round4(y0), -2.2222);
  assert.strictEqual(round4(y1), 0.7778);
  assert.strictEqual(round4(y1 - y0), 3);
});

it("banner lowers column 4 below column 2 but both tops stay ordered", () => {
  const s = banner();
  const [jiaBottom, jiaTop] = s[0][3];
  assert.strictEqual(round4(jiaBottom), -2.2669);
  assert.strictEqual(round4(jiaTop), 3.7331);
  assert.ok(jiaBottom < s[0][1][0]);
  const columnTops = s[2].map(([, y1]) => round4(y1));
  assert.deepStrictEqual(columnTops, tops);
  assert.strictEqual(Math.max(...columnTops), 7);
  assert.strictEqual(Math.min(...columnTops), 5.7331);
  assert.strictEqual(columnTops.indexOf(Math.min(...columnTops)), 3);
});
