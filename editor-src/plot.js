// Bounded, offline scalar expression evaluator and raster plot renderer.
// A document stores only the expression and numerical chart limits.
const MAX_EXPR_LENGTH = 256;
const MAX_TOKENS = 192;
const MAX_NODES = 160;
const MAX_DEPTH = 32;
const MAX_ABS_RANGE = 1e9;
const MIN_RANGE = 1e-8;

const FUNCTIONS = Object.freeze({
  sin: Math.sin, cos: Math.cos, tan: Math.tan,
  asin: Math.asin, acos: Math.acos, atan: Math.atan,
  exp: Math.exp, ln: Math.log, log: Math.log10,
  sqrt: Math.sqrt, abs: Math.abs
});

const CONSTANTS = Object.freeze({ pi: Math.PI, e: Math.E });
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

function invalid(reason) {
  return new Error("Invalid graph expression: " + reason);
}

function tokenize(source) {
  // Permit the ordinary mathematical glyphs users might paste, not JS syntax.
  const text = source.replace(/[−–]/g, "-").replace(/×/g, "*").replace(/÷/g, "/").replace(/π/g, "pi");
  const tokens = [];
  let i = 0;
  while (i < text.length) {
    if (/\s/.test(text[i])) { i++; continue; }
    if (tokens.length >= MAX_TOKENS) throw invalid("too many tokens");
    const rest = text.slice(i);
    const number = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(rest);
    if (number) {
      const value = Number(number[0]);
      if (!Number.isFinite(value)) throw invalid("number is not finite");
      tokens.push({ type: "number", value });
      i += number[0].length;
      continue;
    }
    const name = /^[A-Za-z]+/.exec(rest);
    if (name) {
      tokens.push({ type: "name", value: name[0].toLowerCase() });
      i += name[0].length;
      continue;
    }
    if ("+-*/^()".includes(text[i])) {
      tokens.push({ type: text[i] });
      i++;
      continue;
    }
    throw invalid("unexpected character at position " + (i + 1));
  }
  tokens.push({ type: "end" });
  return tokens;
}

/**
 * Compile a restricted scalar expression to a pure function of x.
 *
 * Operators: + - * / ^; standard precedence, right-associative exponentiation.
 * Constants: pi (or π), e. Functions: sin, cos, tan, asin, acos, atan,
 * exp, ln, log (base 10), sqrt, abs. Trigonometry is in radians.
 * Multiplication must be explicit, e.g. 2*x (not 2x).
 * Grammar is bounded by token, expression, node and nesting limits.
 * Evaluation has no eval/Function, assignment, properties or external services.
 * Returns NaN/Infinity for undefined mathematical values; sampling skips them.
 */
export function compileExpression(expr) {
  if (typeof expr !== "string" || !expr.trim() || expr.length > MAX_EXPR_LENGTH) {
    throw invalid("use a non-empty expression of at most " + MAX_EXPR_LENGTH + " characters");
  }
  const tokens = tokenize(expr);
  let index = 0;
  let nodes = 0;
  const peek = () => tokens[index];
  const next = () => tokens[index++];
  const take = type => peek().type === type ? (next(), true) : false;
  function expect(type) {
    if (!take(type)) throw invalid("expected " + type);
  }
  function depth(d) {
    if (d > MAX_DEPTH) throw invalid("nesting limit exceeded");
  }
  function node(kind, value, left, right) {
    if (++nodes > MAX_NODES) throw invalid("expression is too complex");
    return { kind, value, left, right };
  }

  function sum(d) {
    depth(d);
    let result = product(d);
    while (peek().type === "+" || peek().type === "-") {
      result = node("binary", next().type, result, product(d));
    }
    return result;
  }
  function product(d) {
    let result = unary(d);
    while (peek().type === "*" || peek().type === "/") {
      result = node("binary", next().type, result, unary(d));
    }
    return result;
  }
  function unary(d) {
    depth(d);
    if (take("+")) return unary(d + 1);
    if (take("-")) return node("negate", null, unary(d + 1));
    return power(d);
  }
  function power(d) {
    let result = primary(d);
    if (take("^")) result = node("binary", "^", result, unary(d + 1));
    return result;
  }
  function primary(d) {
    depth(d);
    if (take("(")) {
      const value = sum(d + 1);
      expect(")");
      return value;
    }
    const token = next();
    if (token.type === "number") return node("number", token.value);
    if (token.type !== "name") throw invalid("expected number, x, function or parentheses");
    if (token.value === "x") return node("variable");
    if (own(CONSTANTS, token.value)) return node("number", CONSTANTS[token.value]);
    if (own(FUNCTIONS, token.value)) {
      expect("(");
      const arg = sum(d + 1);
      expect(")");
      return node("function", token.value, arg);
    }
    throw invalid("unknown symbol '" + token.value + "'");
  }

  const root = sum(0);
  if (peek().type !== "end") throw invalid("unexpected token; use explicit multiplication");

  function evaluate(ast, x) {
    switch (ast.kind) {
      case "number": return ast.value;
      case "variable": return x;
      case "negate": return -evaluate(ast.left, x);
      case "function": return FUNCTIONS[ast.value](evaluate(ast.left, x));
      case "binary": {
        const a = evaluate(ast.left, x), b = evaluate(ast.right, x);
        switch (ast.value) {
          case "+": return a + b;
          case "-": return a - b;
          case "*": return a * b;
          case "/": return a / b;
          case "^": return Math.pow(a, b);
          default: return NaN;
        }
      }
      default: return NaN;
    }
  }
  return x => typeof x === "number" && Number.isFinite(x) ? evaluate(root, x) : NaN;
}

function checkRange(min, max, label) {
  if (typeof min !== "number" || typeof max !== "number" ||
      !Number.isFinite(min) || !Number.isFinite(max) ||
      Math.abs(min) > MAX_ABS_RANGE || Math.abs(max) > MAX_ABS_RANGE ||
      max <= min || max - min < MIN_RANGE) {
    throw new Error("Invalid " + label + " range: finite increasing limits, magnitude at most 1e9, span at least 1e-8 required");
  }
}

/**
 * Validate and return a fresh document-safe plot configuration.
 * Throws on invalid input. No coercion of strings to numbers.
 */
export function validatePlot(config) {
  if (config === null || typeof config !== "object" || Array.isArray(config)) {
    throw new Error("Invalid graph configuration");
  }
  const { expr, xMin, xMax, yMin, yMax } = config;
  compileExpression(expr);
  checkRange(xMin, xMax, "x");
  checkRange(yMin, yMax, "y");
  return { expr: expr.trim(), xMin, xMax, yMin, yMax };
}

const MAX_NORMALIZED = 1e6;
const MAX_SPLIT_DEPTH = 3;

function boundedNormalized(y, min, span) {
  if (!Number.isFinite(y)) return null;
  const normalized = (y - min) / span;
  return Math.max(-MAX_NORMALIZED, Math.min(MAX_NORMALIZED, normalized));
}

function clip(x0, u0, x1, u1, config) {
  // Clip finite segments to the y viewport before drawing. The normalized
  // coordinates are capped, so neither the interpolation nor canvas overflows.
  if ((u0 < 0 && u1 < 0) || (u0 > 1 && u1 > 1)) return null;
  const dy = u1 - u0;
  let t0 = 0, t1 = 1;
  if (dy !== 0) {
    const a = (0 - u0) / dy;
    const b = (1 - u0) / dy;
    t0 = Math.max(0, Math.min(a, b));
    t1 = Math.min(1, Math.max(a, b));
  }
  if (t0 > t1) return null;
  const point = t => ({
    x: x0 + (x1 - x0) * t,
    y: config.yMin + Math.max(0, Math.min(1, u0 + dy * t)) * (config.yMax - config.yMin)
  });
  return [point(t0), point(t1)];
}

/**
 * Sample a graph into separate, clipped polylines. Midpoint evaluation with
 * bounded adaptive subdivisions detects nonfinite values and most visible
 * asymptotes. This is plotting, not symbolic domain proof: arbitrarily narrow
 * features or isolated removable holes can still be missed between samples.
 */
export function samplePlot(config, { samples = 800 } = {}) {
  const clean = validatePlot(config);
  if (!Number.isInteger(samples) || samples < 64 || samples > 1600) {
    throw new Error("Graph sample count must be an integer from 64 to 1600");
  }
  const fn = compileExpression(clean.expr);
  const xSpan = clean.xMax - clean.xMin;
  const ySpan = clean.yMax - clean.yMin;
  const value = x => boundedNormalized(fn(x), clean.yMin, ySpan);
  const segments = [];
  let active = null;
  function gap() { active = null; }
  function line(a, b) {
    const same = active && Math.abs(active[active.length - 1].x - a.x) <= xSpan * 1e-10 &&
      Math.abs(active[active.length - 1].y - a.y) <= ySpan * 1e-10;
    if (!same) {
      active = [a, b];
      segments.push(active);
    } else active.push(b);
  }

  function walk(x0, a, x1, b, d) {
    const midX = x0 + (x1 - x0) / 2;
    const m = value(midX);
    if (a === null || b === null || m === null) {
      if (d < MAX_SPLIT_DEPTH && (a !== null || b !== null || m !== null)) {
        walk(x0, a, midX, m, d + 1);
        walk(midX, m, x1, b, d + 1);
      } else gap();
      return;
    }
    // A wholly off-screen interval with an off-screen midpoint contributes
    // nothing to the viewport.
    if ((a < 0 && b < 0 && m < 0) || (a > 1 && b > 1 && m > 1)) { gap(); return; }
    const jump = Math.abs(b - a);
    const curvature = Math.abs(m - (a + b) / 2);
    if (d < MAX_SPLIT_DEPTH && (curvature > 0.015 || jump > 0.75)) {
      walk(x0, a, midX, m, d + 1);
      walk(midX, m, x1, b, d + 1);
      return;
    }
    // At the subdivision limit, a large nonlinear jump is likely a pole
    // rather than a visible line. A steep straight line remains drawable.
    if ((jump > 0.75 && curvature > Math.max(0.20, jump * 0.12)) ||
        (curvature > 1 && (m < 0 || m > 1))) { gap(); return; }
    const pair = clip(x0, a, x1, b, clean);
    if (pair) line(pair[0], pair[1]); else gap();
  }

  let x0 = clean.xMin;
  let a = value(x0);
  for (let i = 1; i <= samples; i++) {
    const x1 = i === samples ? clean.xMax : clean.xMin + xSpan * i / samples;
    const b = value(x1);
    walk(x0, a, x1, b, 0);
    x0 = x1;
    a = b;
  }
  return { config: clean, segments };
}

function ticks(min, max, target) {
  const raw = (max - min) / target;
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  const normalized = raw / power;
  const step = (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) * power;
  const from = Math.ceil(min / step - 1e-9);
  const to = Math.floor(max / step + 1e-9);
  const result = [];
  // Tick indices can exceed safe integers for a narrow range far from zero.
  // Bound iterations independently of floating-point index increments.
  for (let offset = 0; offset < 16; offset++) {
    const i = from + offset;
    if (i > to) break;
    const n = i * step;
    if (n >= min && n <= max && !result.includes(n)) {
      result.push(Math.abs(n) < step * 1e-10 ? 0 : n);
    }
  }
  return result;
}

function tickLabel(value) {
  if (value === 0) return "0";
  const abs = Math.abs(value);
  if (abs < 1e-4 || abs >= 1e5) return value.toExponential(2).replace("e+", "e");
  return Number(value.toPrecision(6)).toString();
}

/**
 * Create a PNG data URL using a real browser canvas. No user-authored SVG,
 * HTML, external fonts, remote images or network calls. Pixel output is
 * deterministic for the same runtime/fonts; document data remains editable.
 */
export function renderPlotDataUrl(config, { width = 800, height = 480 } = {}) {
  if (!Number.isInteger(width) || !Number.isInteger(height) ||
      width < 280 || width > 1600 || height < 200 || height > 1000) {
    throw new Error("Graph dimensions must be integers: 280–1600 × 200–1000 pixels");
  }
  if (typeof document === "undefined") throw new Error("Graph rendering requires a browser canvas");
  const { config: clean, segments } = samplePlot(config, { samples: Math.min(1600, Math.max(320, width)) });
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is unavailable");
  const left = 64, right = width - 18, top = 36, bottom = height - 38;
  const px = x => left + (x - clean.xMin) / (clean.xMax - clean.xMin) * (right - left);
  const py = y => bottom - (y - clean.yMin) / (clean.yMax - clean.yMin) * (bottom - top);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#172033";
  ctx.font = "600 14px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  // A canvas text call cannot interpret the expression as markup.
  ctx.fillText("f(x) = " + clean.expr, left, 17, right - left);

  ctx.font = "12px sans-serif";
  const xTicks = ticks(clean.xMin, clean.xMax, Math.max(2, Math.floor((right - left) / 95)));
  const yTicks = ticks(clean.yMin, clean.yMax, Math.max(2, Math.floor((bottom - top) / 55)));
  ctx.strokeStyle = "#dce3eb";
  ctx.lineWidth = 1;
  for (const x of xTicks) {
    const p = px(x);
    ctx.beginPath(); ctx.moveTo(p, top); ctx.lineTo(p, bottom); ctx.stroke();
    ctx.fillStyle = "#526174"; ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.fillText(tickLabel(x), p, bottom + 7);
  }
  for (const y of yTicks) {
    const p = py(y);
    ctx.beginPath(); ctx.moveTo(left, p); ctx.lineTo(right, p); ctx.stroke();
    ctx.fillStyle = "#526174"; ctx.textAlign = "right"; ctx.textBaseline = "middle";
    ctx.fillText(tickLabel(y), left - 7, p, left - 11);
  }
  ctx.strokeStyle = "#728196";
  ctx.lineWidth = 1.2;
  if (clean.xMin <= 0 && clean.xMax >= 0) {
    ctx.beginPath(); ctx.moveTo(px(0), top); ctx.lineTo(px(0), bottom); ctx.stroke();
  }
  if (clean.yMin <= 0 && clean.yMax >= 0) {
    ctx.beginPath(); ctx.moveTo(left, py(0)); ctx.lineTo(right, py(0)); ctx.stroke();
  }
  ctx.strokeRect(left, top, right - left, bottom - top);
  ctx.fillStyle = "#172033"; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
  ctx.fillText("x", (left + right) / 2, height - 2);
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText("y", 8, top - 8);

  ctx.save();
  ctx.beginPath(); ctx.rect(left, top, right - left, bottom - top); ctx.clip();
  ctx.strokeStyle = "#1760ae";
  ctx.lineWidth = 2.2;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const segment of segments) {
    ctx.beginPath();
    for (let i = 0; i < segment.length; i++) {
      const p = segment[i];
      if (i === 0) ctx.moveTo(px(p.x), py(p.y));
      else ctx.lineTo(px(p.x), py(p.y));
    }
    ctx.stroke();
  }
  ctx.restore();
  return canvas.toDataURL("image/png");
}
