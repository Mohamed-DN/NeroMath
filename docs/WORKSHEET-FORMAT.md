# Worksheet format (.nmath)

NeroMath shares the same worksheet model across host applications. The file is UTF-8 JSON, without remote resources or embedded executable code.

## Version 2

    {
      "version": 2,
      "doc": {
        "type": "doc",
        "content": [
          {"type": "heading", "attrs": {"level": 1}, "content": [{"type":"text","text":"Exercise 1"}]},
          {"type": "paragraph", "content": [
            {"type":"text","text":"Before "},
            {"type":"math_inline","attrs":{"id":"example-1","latex":"x^2+1"}},
            {"type":"text","text":" after."}
          ]},
          {"type": "math_block", "attrs": {"id":"example-2","latex":"\\frac{1}{2}"}}
        ]
      }
    }

The document uses the ProseMirror basic schema with list nodes, no image or link nodes, and NeroMath's inline and block math atoms. Text supports strong, emphasis, underline and code marks. Formulas use MathLive LaTeX internally; users edit them visually. The id identifies the formula instance, not a document or external resource. Repeated IDs on import are assigned unique replacements.

Version 1 row-based worksheets (text, section, mixed text/math, math) are migrated on open. The original source file is not modified until the user explicitly saves.

## Version 3: rich worksheets

Documents containing table, table_row, table_cell, table_header, image or graph are saved as v3 so older readers cannot silently discard newer content. Plain text/math-only worksheets remain v2. Both versions use the same common editing engine.

- Tables: bounded to 40 rows × 12 columns per table; editable cells, paragraphs and centered math; nested tables are rejected.
- Images: embedded raster data URI (src), alternative text (alt) and integer pixel width/height. PNG/JPEG/WebP only, resampled from local files, max 1600px side and 2 MiB per stored raster, max 5 images. No remote URL or SVG payload.
- Function graphs: editable expression and numerical range (expr, xMin, xMax, yMin, yMax). Expressions are parsed by a bounded arithmetic parser, never evaluated as JavaScript. At most 12 graphs; graph data remains editable and is rasterized for printing. See FUNCTION-PLOT.md.

## Validation

The shared decoder rejects unsupported versions, malformed node structures and attributes, invalid math objects, more than 50,000 nodes, nesting deeper than 64, formulas over 16,000 UTF-16 code units, and worksheet payloads beyond the native host's 16 MiB limit (with space for the transport prefix). Validation occurs before changing the current document. Unknown node types/marks and remote links/images cannot be imported. Graph expressions, table layouts and embedded rasters are validated before the active sheet changes. A malformed document does not clear a valid recovery draft.

The .nmath file is portable between editions; recovery stores are host-specific. Markdown and PDF are export formats, not lossless import formats. Do not send customer or personal worksheets in issue reports; use synthetic reproductions.

The browser QA in qa/worksheet-validation.cjs includes 19 malformed cases, legacy migration, Unicode text, 160 paragraphs with 40 equations and auto-save/reopen, and explicit new-document discard confirmation.
