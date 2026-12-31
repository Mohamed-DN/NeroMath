# Function plots

Plot documents contain only an expression and numeric chart limits:
`{expr: "sin(x)", xMin: -6, xMax: 6, yMin: -2, yMax: 2}`.
Treat this data as a bounded scalar expression, never as JavaScript or markup.

## API

- `validatePlot(config)`: returns a new normalized object containing the five fields above, or throws an Error. Limits must be finite numbers (not strings), increasing, no larger than 1e9 in magnitude and at least 1e-8 apart. Expressions are limited to 256 characters, 192 tokens, 160 AST nodes and 32 nested grammar levels.
- `compileExpression(expr)`: returns a pure evaluator accepting a finite numeric x; undefined real-domain values yield NaN or Infinity. No arbitrary identifiers, functions or properties.
- `samplePlot(config,{samples:800})`: returns `{config,segments}`, where each segment is a sequence of x/y points clipped to the chart range. Accepts 64-1600 base samples. Midpoint sampling and at most three subdivisions per base interval reduce false lines at discontinuities.
- `renderPlotDataUrl(config,{width:800,height:480})`: renders a PNG data URL in a browser canvas, dimensions 280-1600 by 200-1000 integer pixels. The plot is offline, with a white background, axes, ticks and labels; suitable for worksheets and print. The pixel output is repeatable within the same runtime and font environment.

## Expression syntax

Operators + - * / ^, parentheses, variable x, constants pi and e.
Functions sin, cos, tan, asin, acos, atan, exp, ln (natural log), log (base 10), sqrt and abs. Trigonometry uses radians. Scientific notation is supported. Exponentiation is right-associative and has higher precedence than unary minus: -2^2 is -4. Multiplication must be explicit, e.g. 2*x.

The parser also accepts pasted mathematical minus, multiplication, division and pi glyphs. It rejects properties, assignments, arrays, statements and unknown symbols. All plot content is rendered as pixels and must not be interpreted as HTML or SVG.

## Numerical limitations

Sampling is not a symbolic domain or discontinuity proof. Very narrow features, rapid oscillations and isolated undefined points can be missed; steep curves may need a narrower range or more samples. Hosts should bound the number of plots per document and cache repeated PNG generation by validated config and dimensions.

## Independent QA

From repository root:

    node --test qa/plot-parser.test.mjs
    npm ci --prefix qa --ignore-scripts
    node qa/plot-render.cjs

The second executable uses Playwright Core and a locally installed Microsoft Edge. It checks real PNG dimensions, repeatability, visible curve, grid, axes, background pixels and no external network requests. It writes ignored evidence at qa/plot-render.png.
