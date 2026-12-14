// Fetch all rows in pages so PostgREST's default 1000-row cap never silently truncates admin lists.
export async function fetchAllPaged<T>(makeQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>, pageSize = 1000): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await makeQuery(from, from + pageSize - 1);
    if (error) {
      const message = error instanceof Error ? error.message : (error as { message?: string })?.message;
      throw new Error(message || "تعذر تحميل البيانات");
    }
    if (!data || data.length === 0) break;
    all.push(...data);
    if (data.length < pageSize) break;
  }
  return all;
}
