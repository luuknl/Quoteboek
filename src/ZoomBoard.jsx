import React, { useEffect, useRef } from "react";
import { mountBoardZoom } from "./boardZoom.js";

export default function ZoomBoard({ children }) {
  const root = useRef(null);
  useEffect(() => mountBoardZoom(root.current), []);
  return (
    <div className="zoom-board" ref={root}>
      <div className="board-tools">
        <p>Veeg op een ingezoomd briefje om te bladeren. Tik dubbel voor het hele bord.</p>
        <div className="board-tools-actions">
          <span className="board-position" role="status" aria-atomic="true" />
          <button type="button" className="secondary-button" data-zoom="home">Hele bord</button>
        </div>
      </div>
      <div className="board-viewport" tabIndex={0} role="region" aria-label="Inzoombaar prikbord" aria-describedby="board-instructions">
        <div className="board-stage"><div className="board-frame">
          <section className="quote-grid" aria-labelledby="board-title">{children}</section>
        </div></div>
      </div>
      <p className="screen-reader-only" id="board-instructions">Gebruik de toetsen plus en min om te zoomen, nul voor het hele bord en links of rechts om door ingezoomde briefjes te bladeren.</p>
    </div>
  );
}
