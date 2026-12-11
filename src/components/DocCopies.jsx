import React from 'react';

// Renders the same document twice: original sheet then copy sheet.
// Each sheet starts on a new page when printed.
export default function DocCopies({ children, accent }) {
  // Clone children to ensure proper rendering on both sheets
  return (
    <>
      <div className="doc-sheet doc-sheet-original print-doc" style={{ '--doc-accent': accent }}>
        {React.Children.map(children, child => React.cloneElement(child))}
      </div>
      <div className="doc-sheet doc-sheet-copy print-doc" style={{ '--doc-accent': accent }}>
        {React.Children.map(children, child => React.cloneElement(child))}
      </div>
    </>
  );
}
