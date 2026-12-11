import React, { useEffect, useRef } from "react";
import { Minus, Plus } from "lucide-react";
import { mountBoardZoom } from "./boardZoom.js";

export default function ZoomBoard({ children }) {
  const root = useRef(null);
  useEffect(() => mountBoardZoom(root.current), []);
  return (
    <div className="zoom-board" ref={root}>
      <div className="board-tools">
        <p>Tik op een briefje om in te zoomen. Veeg naar links of rechts om te bladeren. Tik twee keer voor het hele bord.</p>
        <div className="board-zoom-controls" role="group" aria-label="Zoomen op het prikbord">
          <button type="button" className="secondary-button" data-zoom="out" aria-label="Uitzoomen"><Minus size={16} aria-hidden="true" /></button>
          <span className="board-zoom-level" aria-label="Zoomniveau">100%</span>
          <button type="button" className="secondary-button" data-zoom="in" aria-label="Inzoomen"><Plus size={16} aria-hidden="true" /></button>
          <button type="button" className="secondary-button" data-zoom="home">Hele bord</button>
        </div>
      </div>
      <div className="board-viewport" tabIndex={0} role="region" aria-label="Inzoombaar prikbord" aria-describedby="board-instructions">
        <div className="board-stage"><div className="board-frame">
          <section className="quote-grid" aria-labelledby="board-title">{children}</section>
        </div></div>
      </div>
      <p className="screen-reader-only" id="board-instructions">Gebruik plus en min om te zoomen, nul voor het hele bord en links of rechts om door ingezoomde briefjes te bladeren.</p>
    </div>
  );
}
