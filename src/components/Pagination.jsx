import React, { useState } from 'react';

export const PAGE_SIZE = 10;

// Paginates a list: render pg.pageItems in the table, then <Pagination pg={pg} /> under it.
export function usePagination(items, pageSize = PAGE_SIZE) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(page, pageCount); // keeps the page valid when a filter shrinks the list
  const start = (current - 1) * pageSize;
  return {
    page: current,
    setPage,
    pageCount,
    pageSize,
    total: items.length,
    pageItems: items.slice(start, start + pageSize),
  };
}

export default function Pagination({ pg }) {
  if (!pg || pg.total <= pg.pageSize) return null;
  const from = (pg.page - 1) * pg.pageSize + 1;
  const to = Math.min(pg.total, pg.page * pg.pageSize);
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
      <span className="text-muted" style={{ fontSize: '0.9em' }}>แสดง {from}–{to} จาก {pg.total} รายการ</span>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <button className="btn btn-outline btn-sm" disabled={pg.page <= 1} onClick={() => pg.setPage(pg.page - 1)}>‹ ก่อนหน้า</button>
        <span style={{ margin: '0 8px' }}>หน้า {pg.page} / {pg.pageCount}</span>
        <button className="btn btn-outline btn-sm" disabled={pg.page >= pg.pageCount} onClick={() => pg.setPage(pg.page + 1)}>ถัดไป ›</button>
      </div>
    </div>
  );
}
