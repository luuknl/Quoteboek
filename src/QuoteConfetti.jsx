import React from "react";

const colors = ["#fec84b", "#f97066", "#53b1fd", "#32d583", "#b692f6", "#f670c7"];
const pieces = Array.from({ length: 42 }, (_, index) => {
  // Stagger the spacing so the pieces fall in a scatter, not a row.
  const x = ((index * 61) % 101) + 0.5;
  return {
    "--x": `${x}%`,
    "--drift": `${((index * 41) % 141) - 70}px`,
    "--spin": `${(index % 2 ? 1 : -1) * (270 + (index * 71) % 360)}deg`,
    "--size": `${5 + index % 6}px`,
    "--delay": `${(index * 43) % 260}ms`,
    "--duration": `${1000 + (index * 59) % 420}ms`,
    "--color": colors[index % colors.length],
  };
});

export default function QuoteConfetti() {
  return (
    <div className="quote-confetti" aria-hidden="true">
      {pieces.map((style, index) => (
        <span key={index} className="quote-confetti-piece" style={style} />
      ))}
    </div>
  );
}
