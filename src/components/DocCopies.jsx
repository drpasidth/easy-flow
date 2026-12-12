import React from 'react';

// Renders the same document twice: original sheet then copy sheet.
// Each sheet starts on a new page when printed.
export default function DocCopies({ children, accent, className = '' }) {
  const style = { '--doc-accent': accent };
  return (
    <>
      <div className={`doc-sheet doc-sheet-original print-doc ${className}`} style={style}>
        {children}
      </div>
      <div className={`doc-sheet doc-sheet-copy print-doc ${className}`} style={style}>
        {children}
      </div>
    </>
  );
}
