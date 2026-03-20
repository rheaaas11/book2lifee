import React, { useState, useEffect } from 'react';

const passages = [
  "Call me Ishmael. Some years ago — never mind how long precisely — having little money in my purse, and nothing particular to interest me on shore, I thought I would sail about a little and see the watery part of the world.",
  "It was the best of times, it was the worst of times, it was the age of wisdom, it was the age of foolishness, it was the epoch of belief, it was the epoch of incredulity.",
  "It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife. However little known the feelings or views of such a man may be on his first entering a neighbourhood."
];

export const AnimatedBook = () => {
  const [passageIndex, setPassageIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setPassageIndex((prev) => (prev + 1) % passages.length);
    }, 14000); // 12s animation + 2s wait
    return () => clearInterval(timer);
  }, []);

  const text = passages[passageIndex];

  return (
    <div className="book-container">
      <div className="book-glow"></div>
      <div className="book-spine"></div>
      <div className="book-pages-stack">
        <div className="page-edge"></div>
        <div className="page-edge"></div>
        <div className="page-edge"></div>
      </div>
      <div className="book-inner">
        <div className="book-page-text">
          <p className="passage">{text}</p>
        </div>
      </div>
      <div className="book-cover">
        <div className="ornament"></div>
      </div>
    </div>
  );
};
