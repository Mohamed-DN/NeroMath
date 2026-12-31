import { test } from "node:test";
import assert from "node:assert/strict";
import { compileExpression, validatePlot, samplePlot, renderPlotDataUrl } from "../editor-src/plot.js";

const plot = (expr, overrides = {}) => ({ expr, xMin: -3, xMax: 3, yMin: -5, yMax: 5, ...overrides });
const approx = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, String(actual));

test("arithmetic, constants, precedence and safe functions", () => {
  for (const [expr, x, expected] of [
    ["2+x*3",2,8], ["-2^2",0,-4], ["2^-3",0,0.125], ["2^3^2",0,512],
    ["(-2)^2",0,4], ["sin(pi/2)+cos(0)+tan(0)",0,2],
    ["ln(e)+log(100)+exp(0)",0,4], ["sqrt(4)+abs(-5)",0,7],
    ["asin(1)+acos(1)+atan(0)",0,Math.PI/2], ["2e-2+.03",0,0.05],
    ["2\u00d7x\u22121\u00f72",2,3.5], ["cos(\u03c0)",0,-1]
  ]) approx(compileExpression(expr)(x), expected);
  assert.ok(Number.isNaN(compileExpression("sqrt(x)")(-1)));
  assert.equal(compileExpression("1/x")(0), Infinity);
  assert.ok(Number.isNaN(compileExpression("x")("1")));
});

test("restricted syntax and bounded grammar", () => {
  for (const expr of ["", "Math.sin(x)", "constructor(x)", "sin(x);1", "x[0]",
    "fetch(x)", "2x", "x=1", "2**3", "1e999", "sin()", "x/)", "x+y",
    "(".repeat(40)+"x"+")".repeat(40), "x+".repeat(200)+"x", " ".repeat(257),
    "-".repeat(40)+"x", "2^".repeat(40)+"x", "x+".repeat(85)+"x"]) {
    assert.throws(() => compileExpression(expr), /Invalid graph expression/, expr);
  }
  assert.throws(() => compileExpression({}), /Invalid graph expression/);
});

test("strict configuration and limits", () => {
  const clean = validatePlot({...plot(" x "), extra: 1});
  assert.deepEqual(clean, plot("x"));
  for (const bad of [null, [], {}, plot("x", {xMin:"-3"}), plot("x",{xMax:NaN}),
    plot("x",{xMin:3}), plot("x",{xMin:0,xMax:1e-10}), plot("x",{yMax:1e10}),
    plot("x",{yMax:Infinity}), plot("x",{yMax:-6})]) assert.throws(() => validatePlot(bad));
  for (const samples of [1,1601,12.5]) assert.throws(() => samplePlot(plot("x"),{samples}));
  assert.throws(() => renderPlotDataUrl(plot("x"),{width:1601}));
  assert.throws(() => renderPlotDataUrl(plot("x")), /browser canvas/);
});

function checkSegments(result) {
  let total = 0;
  for (const segment of result.segments) for (const {x,y} of segment) {
    total++;
    assert.ok(Number.isFinite(x) && Number.isFinite(y));
    assert.ok(x >= result.config.xMin-1e-10 && x <= result.config.xMax+1e-10);
    assert.ok(y >= result.config.yMin-1e-10 && y <= result.config.yMax+1e-10);
  }
  assert.ok(total <= 1600*8*2+2);
}

test("sampling is clipped and avoids visible poles and undefined domains", () => {
  const straight = samplePlot(plot("10000*x"),{samples:64});
  checkSegments(straight);
  assert.equal(straight.segments.length,1);
  approx(straight.segments[0][0].y,-5);
  approx(straight.segments[0].at(-1).y,5);
  for (const [expr, poles] of [["1/x",[0]],["1/(x-0.12345)",[0.12345]], ["tan(x)",[-Math.PI/2,Math.PI/2]]]) {
    const result = samplePlot(plot(expr),{samples:800});
    checkSegments(result);
    assert.ok(result.segments.length >= poles.length+1, expr);
    for (const segment of result.segments) for (const pole of poles) {
      assert.ok(segment.every(p=>p.x<pole) || segment.every(p=>p.x>pole),expr);
    }
  }
  const sq = samplePlot(plot("sqrt(x)"));
  checkSegments(sq);
  assert.ok(sq.segments.length>0);
  assert.ok(sq.segments.flat().every(p=>p.x>=0));
  assert.equal(samplePlot(plot("sqrt(-1)")).segments.length,0);
  checkSegments(samplePlot(plot("sin(99999*x)"),{samples:1600}));
});
