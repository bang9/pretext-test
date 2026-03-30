# Pretext Person Silhouette Design

**Goal:** Build a desktop-focused browser app that reads webcam input, extracts the largest human silhouette, and continuously reflows fixed short text phrases inside that silhouette using `@chenglou/pretext`.

## Scope

- Browser web app only
- Desktop Chrome/Safari first
- Fixed short phrases, rotated as one continuous text stream
- Person silhouette only, no grayscale ASCII shading
- Silhouette drives relayout; text content stays fixed

## Architecture

- Capture camera frames into a hidden `<video>`.
- Run person segmentation with MediaPipe Tasks Vision in `VIDEO` mode at a reduced processing size.
- Convert the returned category mask into a single largest connected foreground component.
- Sample that foreground mask into many horizontal rows and compute each row's left edge and usable width.
- Use `prepareWithSegments()` once per phrase stream, then call `layoutNextLine()` row-by-row with the current row widths.
- Render the resulting text rows onto a visible `<canvas>`.

## Constraints

- Favor smooth relayout over maximum silhouette detail.
- Keep the rendering path on canvas to avoid DOM text layout costs.
- Accept that segmentation cadence may be lower than display refresh rate.
- First version uses one continuous run per row, not multi-island contours.

## Success Criteria

- Camera permission succeeds in a modern desktop browser.
- A person standing in front of the camera appears as a text-filled silhouette.
- Movement changes the text flow shape in real time.
- App builds locally and core row extraction logic is covered by unit tests.
