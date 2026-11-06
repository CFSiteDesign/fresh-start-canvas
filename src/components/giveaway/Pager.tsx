import { Btn } from "@/components/desk/kit";

/** "101–200 of 312" with Previous and Next, for the desk's giveaway lists (100 a page). */
export function Pager({ list, onPage }: { list: { page: number; pageSize: number; total: number; rows: unknown[] }; onPage: (page: number) => void }) {
  if (list.total <= list.pageSize && list.page === 0) return null;
  const from = list.page * list.pageSize + 1;
  return (
    <div className="flex items-center justify-between px-4 h-11 text-[12.5px] text-muted">
      <span className="tabular-nums">{from}–{from + list.rows.length - 1} of {list.total}</span>
      <span className="flex gap-2">
        <Btn size="sm" variant="ghost" disabled={list.page === 0} onClick={() => onPage(list.page - 1)}>Previous</Btn>
        <Btn size="sm" variant="ghost" disabled={(list.page + 1) * list.pageSize >= list.total} onClick={() => onPage(list.page + 1)}>Next</Btn>
      </span>
    </div>
  );
}
